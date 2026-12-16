import { Actor, ContactStatus, type Prisma } from "../generated/prisma/client";
import type { TenantDb, Tx } from "../tenant";
import { contactDisplayName } from "./contacts";
import { EVENT_TYPES, logEvent } from "./events";
import { isPlaceholderName } from "./fiche-sujet";

// ─────────────────────────────────────────────────────────────
// RENDRE LEUR NOM aux fiches que Relvo a rebaptisées.
//
// Avant le correctif de `completeContactByRelvo`, chaque lecture écrivait sur
// une fiche automatique le nom que le modèle lisait dans le message — celui
// d'un tiers quand le message transférait ou citait quelqu'un. La fiche de
// l'expéditeur prenait le nom d'un autre, et tous ses messages avec.
//
// Chaque écriture a laissé une ligne au journal (`contact_updated`, acteur
// `ai`, le nom d'avant et le nom d'après). On relit ce journal : le nom que la
// fiche portait AVANT le premier remplacement est celui qu'on lui rend. Un
// remplacement, ici, c'est un nom SANS AUCUN MOT COMMUN avec le précédent.
// Une fiche que le dirigeant a vérifiée ou modifiée depuis n'est pas touchée
// — sa main l'emporte.
//
// ⚠️ Rendre un nom, c'est aussi défaire un surnom de messagerie que Relvo
// avait remplacé par un vrai nom : la fiche redit ce que le canal dit. Le
// script simule d'abord (`contacts:rendre-noms --simuler`).
// ─────────────────────────────────────────────────────────────

export type FicheRebaptisee = {
  contactId: string;
  /** Le nom que la fiche porte aujourd'hui, écrit par Relvo. */
  nomActuel: string;
  /** Le nom qu'elle portait avant que Relvo ne le remplace. */
  nomRendu: string;
  rendu: { firstName: string | null; lastName: string };
  /** L'entreprise remise avec le nom — `undefined` : elle n'a pas bougé. */
  entrepriseRendue?: string | null;
  /** Les messages reçus que la fiche signe. */
  messages: number;
};

type Nom = { firstName: string | null; lastName: string };

/**
 * Deux noms SANS AUCUN MOT COMMUN : deux personnes. C'est le seul cas qu'on
 * défait — « K. Benali » devenu « Karim Benali » est le même homme, mieux écrit.
 */
function aucunMotCommun(a: Nom, b: Nom): boolean {
  const de = new Set(mots(b));
  return !mots(a).some((m) => de.has(m));
}

function mots(n: Nom): string[] {
  return [n.firstName, n.lastName]
    .filter(Boolean)
    .join(" ")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .sort();
}

function nomDe(v: unknown, repli?: Nom): Nom | null {
  const o = (v ?? {}) as { firstName?: unknown; lastName?: unknown };
  const lastName =
    typeof o.lastName === "string" ? o.lastName : (repli?.lastName ?? null);
  if (!lastName) return null;
  const firstName =
    typeof o.firstName === "string"
      ? o.firstName
      : o.firstName === null
        ? null
        : (repli?.firstName ?? null);
  return { firstName, lastName };
}

/** Les fiches automatiques dont Relvo a remplacé le nom, et qui ne portent plus celui d'avant. */
export async function listerFichesRebaptisees(
  db: TenantDb,
): Promise<FicheRebaptisee[]> {
  const ecritures = await db.eventLog.findMany({
    where: { eventType: EVENT_TYPES.contactUpdated, entityId: { not: null } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { entityId: true, actor: true, metadata: true },
  });

  // Le nom d'avant le PREMIER remplacement de chaque fiche ; une modification
  // du dirigeant venue après retire la fiche de la liste.
  const origines = new Map<string, { nom: Nom; entreprise?: string | null }>();
  for (const e of ecritures) {
    const id = e.entityId!;
    if (e.actor !== Actor.ai) {
      if (e.actor === Actor.user) origines.delete(id);
      continue;
    }
    if (origines.has(id)) continue;
    const meta = (e.metadata ?? {}) as {
      fields?: unknown;
      before?: { company?: unknown };
      after?: unknown;
    };
    const champs = Array.isArray(meta.fields) ? meta.fields : [];
    if (!champs.includes("lastName") && !champs.includes("firstName")) continue;
    const avant = nomDe(meta.before);
    const apres = avant ? nomDe(meta.after, avant) : null;
    if (!avant || !apres) continue;
    // Un nom posé là où il manquait, prolongé ou mieux écrit : ce n'est pas
    // un remplacement.
    if (isPlaceholderName(avant)) continue;
    if (!aucunMotCommun(avant, apres)) continue;
    const entreprise = meta.before?.company;
    origines.set(id, {
      nom: avant,
      ...(champs.includes("company")
        ? { entreprise: typeof entreprise === "string" ? entreprise : null }
        : {}),
    });
  }
  if (origines.size === 0) return [];

  const fiches = await db.contact.findMany({
    where: { id: { in: [...origines.keys()] }, status: ContactStatus.auto },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      _count: { select: { sentMessages: true } },
    },
  });
  const out: FicheRebaptisee[] = [];
  for (const f of fiches) {
    const origine = origines.get(f.id)!;
    // Revenue à son nom, ou à un nom qui le reprend : rien à rendre.
    if (!aucunMotCommun(f, origine.nom)) continue;
    out.push({
      contactId: f.id,
      nomActuel: contactDisplayName(f),
      nomRendu: contactDisplayName(origine.nom),
      rendu: origine.nom,
      ...(origine.entreprise !== undefined
        ? { entrepriseRendue: origine.entreprise }
        : {}),
      messages: f._count.sentMessages,
    });
  }
  return out;
}

/** Rend son nom à chaque fiche rebaptisée, et l'écrit au journal. Rend ce qui a été remis. */
export async function rendreLesNoms(db: TenantDb): Promise<FicheRebaptisee[]> {
  const fiches = await listerFichesRebaptisees(db);
  for (const f of fiches) {
    await db.$transaction(async (tx) => {
      const actuelle = await tx.contact.findFirst({
        where: { id: f.contactId, status: ContactStatus.auto },
        select: { firstName: true, lastName: true, company: true },
      });
      if (!actuelle) return;
      const patch: Prisma.ContactUpdateManyMutationInput = {
        firstName: f.rendu.firstName,
        lastName: f.rendu.lastName,
        ...(f.entrepriseRendue !== undefined
          ? { company: f.entrepriseRendue }
          : {}),
      };
      await tx.contact.updateMany({ where: { id: f.contactId }, data: patch });
      await logEvent(tx as Tx, {
        entityType: "system",
        entityId: f.contactId,
        eventType: EVENT_TYPES.contactUpdated,
        title: `Contact « ${f.nomRendu} » : son nom lui est rendu`,
        actor: Actor.system,
        metadata: {
          raison: "nom_rendu",
          fields: Object.keys(patch),
          before: actuelle,
          after: patch,
        },
      });
    });
  }
  return fiches;
}
