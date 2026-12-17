import {
  Actor,
  ContactStatus,
  type ContactRole,
  type Prisma,
} from "../generated/prisma/client";
import type { TenantDb, Tx } from "../tenant";
import { contactDisplayName } from "./contacts";
import { EVENT_TYPES, logEvent } from "./events";
import { isPlaceholderName, motsDuNom, nomProlonge } from "./fiche-sujet";
import { cleNumero } from "./telephone";

// ─────────────────────────────────────────────────────────────
// FONDRE LES FICHES EN DOUBLE.
//
// Une même personne a pu recevoir deux fiches : son numéro écrit de deux
// façons (PITFALLS #89), ou une fiche née d'un message alors qu'une autre
// portait déjà son adresse. Ses messages, ses conversations et ses sujets se
// partageaient entre les deux.
//
// DEUX FICHES SONT LA MÊME PERSONNE quand elles partagent un numéro ou une
// adresse ET que leurs noms ne se contredisent pas : le même nom, l'un qui
// reprend tous les mots de l'autre (« Karim » et « Karim Benali »), ou un nom
// provisoire — l'adresse ou le numéro qui en tenait lieu. Un numéro partagé
// SEUL ne suffit jamais : deux collègues signent avec le même standard, deux
// personnes écrivent de la même boîte. Ce qui partage sans s'accorder reste
// deux fiches, et se compte (`ecartees`).
//
// La fiche GARDÉE est celle que le dirigeant a vérifiée, sinon la plus
// ancienne. Elle reprend les numéros et les adresses des autres, et ce qui lui
// manquait ; son nom ne change que s'il était provisoire, ou — sur une fiche
// que personne n'a vérifiée — pour un nom qui le prolonge. Tout ce qui
// désignait les autres la désigne ; elles disparaissent, et le journal garde
// leur ligne entière.
//
// Passage unique : `contacts:fondre` simule d'abord (`--simuler`).
// ─────────────────────────────────────────────────────────────

type Nom = { firstName: string | null; lastName: string };

type Fiche = Nom & {
  id: string;
  email: string | null;
  phone: string | null;
  additionalEmails: string[];
  additionalPhones: string[];
  company: string | null;
  jobTitle: string | null;
  defaultFolderId: string | null;
  notes: string | null;
  role: ContactRole | null;
  relvoNote: string | null;
  status: ContactStatus;
  createdAt: Date;
};

export type FichesFondues = {
  gardeeId: string;
  fonduesIds: string[];
  /** Le nom que la fiche gardée porte après la fusion. */
  nom: string;
  nomsFondus: string[];
  /** Ce que les fiches partageaient. */
  par: ("numero" | "adresse")[];
  /** Les messages que signaient les fiches fondues. */
  messages: number;
};

export type DoublonsDuCompte = {
  groupes: FichesFondues[];
  /** Les paires qui partagent un numéro ou une adresse et restent deux fiches. */
  ecartees: number;
};

const adresse = (e: string | null | undefined) =>
  e?.trim().toLowerCase() || null;

/** Les repères d'une fiche : `t:<chiffres>` pour un numéro, `e:<adresse>`. */
function reperes(f: Fiche): Set<string> {
  const out = new Set<string>();
  for (const n of [f.phone, ...f.additionalPhones]) {
    const cle = cleNumero(n);
    if (cle) out.add(`t:${cle}`);
  }
  for (const e of [f.email, ...f.additionalEmails]) {
    const a = adresse(e);
    if (a) out.add(`e:${a}`);
  }
  return out;
}

/** Deux noms qui ne se contredisent pas : le même, ou l'un contient l'autre. */
function nomsAccordes(a: Nom, b: Nom): boolean {
  const ma = new Set(motsDuNom(a.firstName, a.lastName));
  const mb = new Set(motsDuNom(b.firstName, b.lastName));
  const [petit, grand] = ma.size <= mb.size ? [ma, mb] : [mb, ma];
  return petit.size > 0 && [...petit].every((m) => grand.has(m));
}

/**
 * Un nom PROVISOIRE ne contredit rien quand il n'est que le repère partagé :
 * les fiches partagent une adresse, ou ce « nom » est le numéro partagé. Une
 * fiche nommée par son adresse qui ne partage qu'un standard reste à part.
 */
function provisoireAccorde(f: Nom, partages: readonly string[]): boolean {
  if (!isPlaceholderName(f)) return false;
  if (partages.some((p) => p.startsWith("e:"))) return true;
  const cle = cleNumero(f.lastName);
  return cle !== null && partages.includes(`t:${cle}`);
}

/**
 * LA MÊME PERSONNE ? Deux fiches qui partagent au moins un repère, et dont
 * les noms s'accordent. Pure — c'est la règle, tenue par ses tests.
 */
export function memePersonne(
  a: Nom,
  b: Nom,
  partages: readonly string[],
): boolean {
  if (partages.length === 0) return false;
  return (
    provisoireAccorde(a, partages) ||
    provisoireAccorde(b, partages) ||
    (!isPlaceholderName(a) && !isPlaceholderName(b) && nomsAccordes(a, b))
  );
}

/** Vérifiée d'abord, puis la plus ancienne. */
function ordreDeGarde(a: Fiche, b: Fiche): number {
  const va = a.status === ContactStatus.complete ? 0 : 1;
  const vb = b.status === ContactStatus.complete ? 0 : 1;
  return (
    va - vb ||
    a.createdAt.getTime() - b.createdAt.getTime() ||
    a.id.localeCompare(b.id)
  );
}

/** Ce que la fiche gardée devient : ses repères réunis, ses vides remplis. */
function fondue(
  gardee: Fiche,
  autres: readonly Fiche[],
): Prisma.ContactUncheckedUpdateManyInput & Nom {
  const toutes = [gardee, ...autres];

  const numeros = toutes.flatMap((f) => [f.phone, ...f.additionalPhones]);
  const phone = numeros.find((n) => n?.trim()) ?? null;
  const vusNumeros = new Set(phone ? [cleNumero(phone) ?? phone.trim()] : []);
  const additionalPhones: string[] = [];
  for (const n of numeros) {
    const brut = n?.trim();
    if (!brut) continue;
    const cle = cleNumero(brut) ?? brut;
    if (vusNumeros.has(cle)) continue;
    vusNumeros.add(cle);
    additionalPhones.push(brut);
  }

  const adresses = toutes.flatMap((f) => [f.email, ...f.additionalEmails]);
  const email = adresses.find((e) => e?.trim())?.trim() ?? null;
  const vuesAdresses = new Set(email ? [email.toLowerCase()] : []);
  const additionalEmails: string[] = [];
  for (const e of adresses) {
    const a = adresse(e);
    if (!a || vuesAdresses.has(a)) continue;
    vuesAdresses.add(a);
    additionalEmails.push(a);
  }

  // Le nom : celui de la fiche gardée. Provisoire, il cède au premier vrai
  // nom ; sur une fiche que personne n'a vérifiée, à celui qui le prolonge.
  let nom: Nom = { firstName: gardee.firstName, lastName: gardee.lastName };
  const vrais = autres.filter((f) => !isPlaceholderName(f));
  if (isPlaceholderName(gardee)) {
    if (vrais[0]) {
      nom = { firstName: vrais[0].firstName, lastName: vrais[0].lastName };
    }
  } else if (gardee.status === ContactStatus.auto) {
    const plusLong = vrais
      .filter((f) => nomProlonge(gardee, f))
      .sort(
        (x, y) =>
          motsDuNom(y.firstName, y.lastName).length -
          motsDuNom(x.firstName, x.lastName).length,
      )[0];
    if (plusLong) {
      nom = { firstName: plusLong.firstName, lastName: plusLong.lastName };
    }
  }

  const premier = <K extends keyof Fiche>(champ: K): Fiche[K] | null => {
    for (const f of toutes) {
      const v = f[champ];
      if (typeof v === "string" ? v.trim() : v) return v;
    }
    return null;
  };
  // Les notes sont au dirigeant : aucune ne se perd.
  const notes = [
    ...new Set(toutes.map((f) => f.notes?.trim()).filter(Boolean)),
  ].join("\n\n");

  return {
    ...nom,
    phone,
    additionalPhones,
    email,
    additionalEmails,
    company: premier("company"),
    jobTitle: premier("jobTitle"),
    defaultFolderId: premier("defaultFolderId"),
    role: premier("role"),
    relvoNote: premier("relvoNote"),
    notes: notes || null,
  };
}

type Groupe = {
  gardee: Fiche;
  autres: Fiche[];
  par: ("numero" | "adresse")[];
};

async function grouper(db: TenantDb): Promise<{
  groupes: Groupe[];
  ecartees: number;
  messages: Map<string, number>;
}> {
  const lignes = await db.contact.findMany({
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      additionalEmails: true,
      additionalPhones: true,
      company: true,
      jobTitle: true,
      defaultFolderId: true,
      notes: true,
      role: true,
      relvoNote: true,
      status: true,
      createdAt: true,
      _count: { select: { sentMessages: true } },
    },
  });
  const fiches = new Map<string, Fiche>(lignes.map((f) => [f.id, f]));
  const messages = new Map(lignes.map((f) => [f.id, f._count.sentMessages]));

  // Qui porte quoi, puis ce que chaque PAIRE partage.
  const porteurs = new Map<string, string[]>();
  for (const f of fiches.values()) {
    for (const r of reperes(f)) {
      const l = porteurs.get(r);
      if (l) l.push(f.id);
      else porteurs.set(r, [f.id]);
    }
  }
  const paires = new Map<string, string[]>();
  for (const [repere, ids] of porteurs) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const cle = [ids[i]!, ids[j]!].sort().join("|");
        const l = paires.get(cle);
        if (l) l.push(repere);
        else paires.set(cle, [repere]);
      }
    }
  }

  // Les paires qui s'accordent se réunissent.
  const pere = new Map<string, string>();
  const racine = (x: string): string => {
    const p = pere.get(x);
    if (!p || p === x) return x;
    const r = racine(p);
    pere.set(x, r);
    return r;
  };
  for (const [cle, partages] of paires) {
    const [a, b] = cle.split("|") as [string, string];
    if (memePersonne(fiches.get(a)!, fiches.get(b)!, partages)) {
      pere.set(racine(a), racine(b));
    }
  }
  const reunies = new Map<string, Fiche[]>();
  for (const cle of paires.keys()) {
    for (const id of cle.split("|")) {
      const r = racine(id);
      const l = reunies.get(r) ?? [];
      if (!l.some((f) => f.id === id)) l.push(fiches.get(id)!);
      reunies.set(r, l);
    }
  }

  // Un groupe ne se fond que si TOUS ses noms s'accordent deux à deux : « Dupont »
  // ne réunit pas « Marie Dupont » et « Jean Dupont » sous le même numéro.
  const groupes: Groupe[] = [];
  const fondus = new Set<string>();
  for (const membres of reunies.values()) {
    if (membres.length < 2) continue;
    const vrais = membres.filter((f) => !isPlaceholderName(f));
    const accordes = vrais.every((a, i) =>
      vrais.slice(i + 1).every((b) => nomsAccordes(a, b)),
    );
    if (!accordes) continue;
    const [gardee, ...autres] = [...membres].sort(ordreDeGarde) as [
      Fiche,
      ...Fiche[],
    ];
    const ids = new Set(membres.map((f) => f.id));
    const par = new Set<"numero" | "adresse">();
    for (const [cle, partages] of paires) {
      const [a, b] = cle.split("|") as [string, string];
      if (!ids.has(a) || !ids.has(b)) continue;
      for (const p of partages)
        par.add(p.startsWith("t:") ? "numero" : "adresse");
    }
    for (const id of ids) fondus.add(racine(id));
    groupes.push({ gardee, autres, par: [...par].sort() });
  }

  let ecartees = 0;
  for (const cle of paires.keys()) {
    const [a, b] = cle.split("|") as [string, string];
    if (racine(a) !== racine(b) || !fondus.has(racine(a))) ecartees++;
  }
  return { groupes, ecartees, messages };
}

function rendu(g: Groupe, messages: Map<string, number>): FichesFondues {
  return {
    gardeeId: g.gardee.id,
    fonduesIds: g.autres.map((f) => f.id),
    nom: contactDisplayName(fondue(g.gardee, g.autres)),
    nomsFondus: g.autres.map((f) => contactDisplayName(f)),
    par: g.par,
    messages: g.autres.reduce((n, f) => n + (messages.get(f.id) ?? 0), 0),
  };
}

/** Les fiches en double du compte — ce que `fondreLesFichesEnDouble` fondrait. */
export async function listerFichesEnDouble(
  db: TenantDb,
): Promise<DoublonsDuCompte> {
  const { groupes, ecartees, messages } = await grouper(db);
  return { groupes: groupes.map((g) => rendu(g, messages)), ecartees };
}

const sans = (ids: readonly string[], fondues: Set<string>, gardee: string) => [
  ...new Set(ids.map((id) => (fondues.has(id) ? gardee : id))),
];

/** Fond chaque groupe de fiches en double dans sa fiche gardée, et l'écrit au journal. */
export async function fondreLesFichesEnDouble(
  db: TenantDb,
): Promise<DoublonsDuCompte> {
  const { groupes, ecartees, messages } = await grouper(db);
  const faits: FichesFondues[] = [];
  for (const g of groupes) {
    const fonduesIds = g.autres.map((f) => f.id);
    const fondues = new Set(fonduesIds);
    const deEux = { in: fonduesIds };
    const patch = fondue(g.gardee, g.autres);
    const fait = await db.$transaction(
      async (tx) => {
        // Les fiches telles qu'elles sont, entières : c'est la trace.
        const lignes = await tx.contact.findMany({
          where: { id: { in: [g.gardee.id, ...fonduesIds] } },
        });
        if (lignes.length !== fonduesIds.length + 1) return false;

        const messagesDEux = await tx.message.findMany({
          where: {
            OR: [{ senderContactId: deEux }, { recipientContactId: deEux }],
          },
          select: { id: true, senderContactId: true, recipientContactId: true },
        });
        await tx.message.updateMany({
          where: { senderContactId: deEux },
          data: { senderContactId: g.gardee.id },
        });
        await tx.message.updateMany({
          where: { recipientContactId: deEux },
          data: { recipientContactId: g.gardee.id },
        });
        const conversations = await tx.conversation.findMany({
          where: {
            OR: [{ contactId: deEux }, { contactIds: { hasSome: fonduesIds } }],
          },
          select: { id: true, contactId: true, contactIds: true },
        });
        await tx.conversation.updateMany({
          where: { contactId: deEux },
          data: { contactId: g.gardee.id },
        });
        for (const c of conversations) {
          if (!c.contactIds.some((id) => fondues.has(id))) continue;
          await tx.conversation.updateMany({
            where: { id: c.id },
            data: { contactIds: sans(c.contactIds, fondues, g.gardee.id) },
          });
        }
        const sujets = await tx.subject.findMany({
          where: { contactIds: { hasSome: fonduesIds } },
          select: { id: true, contactIds: true },
        });
        for (const s of sujets) {
          await tx.subject.updateMany({
            where: { id: s.id },
            data: { contactIds: sans(s.contactIds, fondues, g.gardee.id) },
          });
        }
        await tx.relvoQuestion.updateMany({
          where: { contactId: deEux },
          data: { contactId: g.gardee.id },
        });
        await tx.eventLog.updateMany({
          where: { contactId: deEux },
          data: { contactId: g.gardee.id },
        });

        // Leurs activités (M36.7) : la fiche gardée les reprend, et la
        // correction du dirigeant sur l'une d'elles vaut pour la fiche gardée.
        const [activites, corrigee] = await Promise.all([
          tx.contactActivity.findMany({
            where: { contactId: { in: [g.gardee.id, ...fonduesIds] } },
            orderBy: { createdAt: "asc" },
            select: { contactId: true, activityId: true, source: true },
          }),
          tx.contact.findFirst({
            where: {
              id: { in: [g.gardee.id, ...fonduesIds] },
              activitiesCorrectedAt: { not: null },
            },
            orderBy: { activitiesCorrectedAt: "desc" },
            select: { activitiesCorrectedAt: true },
          }),
        ]);
        const dejaSiennes = new Set(
          activites
            .filter((a) => a.contactId === g.gardee.id)
            .map((a) => a.activityId),
        );
        const reprises = activites.filter(
          (a) =>
            a.contactId !== g.gardee.id &&
            !dejaSiennes.has(a.activityId) &&
            dejaSiennes.add(a.activityId),
        );
        if (reprises.length) {
          await tx.contactActivity.createMany({
            data: reprises.map((a) => ({
              contactId: g.gardee.id,
              activityId: a.activityId,
              source: a.source,
            })) as never,
          });
        }

        await tx.contact.updateMany({
          where: { id: g.gardee.id },
          data: {
            ...patch,
            ...(corrigee
              ? { activitiesCorrectedAt: corrigee.activitiesCorrectedAt }
              : {}),
          },
        });
        await tx.contact.deleteMany({ where: { id: deEux } });

        await logEvent(tx as Tx, {
          entityType: "system",
          entityId: g.gardee.id,
          eventType: EVENT_TYPES.contactsMerged,
          title: `Fiches fondues — « ${contactDisplayName(patch)} » n'a plus qu'une fiche`,
          actor: Actor.system,
          metadata: {
            raison: "fiches_en_double",
            par: g.par,
            // De quoi relire, et défaire à la main : les lignes entières
            // d'avant, et ce qui désignait les fiches fondues.
            gardee: JSON.parse(
              JSON.stringify(lignes.find((l) => l.id === g.gardee.id)),
            ),
            fondues: JSON.parse(
              JSON.stringify(lignes.filter((l) => fondues.has(l.id))),
            ),
            conversations: conversations.map((c) => ({
              id: c.id,
              contactId: c.contactId,
              contactIds: c.contactIds,
            })),
            sujets: sujets.map((s) => ({
              id: s.id,
              contactIds: s.contactIds,
            })),
            messages: fonduesIds.map((id) => ({
              contactId: id,
              signes: messagesDEux
                .filter((m) => m.senderContactId === id)
                .map((m) => m.id),
              recus: messagesDEux
                .filter((m) => m.recipientContactId === id)
                .map((m) => m.id),
            })),
          },
        });
        return true;
      },
      { timeout: 120_000, maxWait: 15_000 },
    );
    if (fait) faits.push(rendu(g, messages));
  }
  return { groupes: faits, ecartees };
}
