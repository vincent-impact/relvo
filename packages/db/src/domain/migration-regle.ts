import { z } from "zod";
import type { CouleurActivite } from "./activities";
import { DomainError } from "./errors";
import { slugify } from "./helpers";
import type { InstantaneOrganisation } from "./migration-instantane";

// LA RÈGLE DE RANGEMENT D'UN COMPTE DANS SES ACTIVITÉS (M37.2, M37.4) — de
// l'arbre des dossiers au modèle « Activité › Dossier ». PURE : elle ne lit
// que l'instantané (`./migration-instantane`) et les ajustements du dirigeant,
// et rend un PLAN ; la simulation l'imprime, le passage l'applique.
//
// LA RÈGLE PROPOSE :
//   · un dossier PRINCIPAL (sous « Général ») → une ACTIVITÉ, à la couleur la
//     plus proche de la sienne ;
//   · ses sous-dossiers → les DOSSIERS de l'activité ; ce qui est plus profond
//     remonte dans son dossier de second niveau ;
//   · les instructions et les connaissances d'un dossier, à tout niveau →
//     l'activité (M36.13) ;
//   · une boîte → les activités de ses sujets rangés ; à deux, elle est
//     PARTAGÉE — il n'y a pas de seuil ;
//   · un sujet sans dossier → l'activité de sa boîte ; si elle ne le dit pas,
//     celle de son contact ; sinon par défaut, et le plan le compte ;
//   · un contact → l'activité de son dossier habituel, sinon celle des boîtes
//     où il a écrit ;
//   · « GÉNÉRAL » DISPARAÎT ; ses INSTRUCTIONS RESTENT, hors de tout dossier :
//     elles valent partout (M43.7). Ce qu'on y avait déposé part avec lui.
//
// LE DIRIGEANT AJUSTE, au cas par cas (`ajustementsSchema`) : un dossier
// principal qui n'est pas une entreprise ENTRE dans une activité au lieu d'en
// devenir une ; une boîte ne sert que telles activités ; une activité prend un
// autre nom. Un ajustement qui ne désigne rien est REFUSÉ : rien ne se devine.

// ─────────────────────────────────────────────────────────────
// Les couleurs
// ─────────────────────────────────────────────────────────────

/**
 * Pour chaque couleur de l'ancien arbre, celles de la palette des activités,
 * de la plus proche à la plus lointaine. Calculé des teintes du rendu, et tenu
 * par un test côté application (`migration-couleurs.test.ts`).
 */
export const COULEURS_PROCHES: Record<string, readonly CouleurActivite[]> = {
  blue: ["blue", "slate", "cyan", "pink", "teal", "brown", "olive", "ochre"],
  teal: ["teal", "cyan", "slate", "olive", "brown", "blue", "ochre", "pink"],
  green: ["teal", "olive", "cyan", "brown", "slate", "ochre", "pink", "blue"],
  lime: ["olive", "ochre", "teal", "brown", "slate", "cyan", "pink", "blue"],
  amber: ["ochre", "olive", "brown", "teal", "pink", "slate", "cyan", "blue"],
  orange: ["ochre", "brown", "pink", "olive", "slate", "teal", "cyan", "blue"],
  red: ["pink", "brown", "ochre", "slate", "olive", "cyan", "teal", "blue"],
  purple: ["pink", "blue", "slate", "brown", "cyan", "teal", "ochre", "olive"],
  pink: ["pink", "brown", "slate", "ochre", "blue", "cyan", "olive", "teal"],
  neutre: ["slate", "cyan", "teal", "brown", "pink", "blue", "olive", "ochre"],
};

/** La couleur qu'un dossier sans couleur montrait, d'après son nom — sinon neutre. */
const COULEUR_DU_SLUG: Record<string, string> = {
  fournisseurs: "orange",
  rh: "green",
  juridique: "blue",
  business: "red",
  production: "teal",
  communication: "pink",
};

/**
 * La couleur d'activité la plus proche de celle d'un dossier, parmi celles
 * qu'aucune autre activité du compte n'a prises — deux activités se
 * distinguent tant que la palette le permet.
 */
export function couleurLaPlusProche(
  dossier: { couleur: string | null; slug: string } | null,
  prises: ReadonlySet<string>,
): CouleurActivite {
  const source =
    dossier?.couleur ??
    (dossier ? COULEUR_DU_SLUG[dossier.slug] : null) ??
    "neutre";
  const proches = COULEURS_PROCHES[source] ?? COULEURS_PROCHES.neutre!;
  return proches.find((c) => !prises.has(c)) ?? proches[0]!;
}

// ─────────────────────────────────────────────────────────────
// Les ajustements du dirigeant
// ─────────────────────────────────────────────────────────────

const nom = z.string().trim().min(1).max(80);

export const ajustementsSchema = z
  .object({
    /**
     * Un dossier principal ENTRE dans une activité au lieu d'en devenir une :
     * son nom → le nom de l'activité. Elle est celle d'un autre dossier
     * principal, ou naît de ce nom.
     */
    fondre: z.record(z.string(), nom).default({}),
    /** Une activité prend un autre nom : le nom du dossier principal → le nom voulu. */
    noms: z.record(z.string(), nom).default({}),
    /** Une boîte ne sert que ces activités : son identifiant → leurs noms. */
    boites: z.record(z.string(), z.array(nom)).default({}),
    /** Le nom de l'activité d'un compte qui n'a aucun dossier principal. */
    activiteParDefaut: nom.optional(),
  })
  .strict();

export type Ajustements = z.input<typeof ajustementsSchema>;

/** Le nom de l'activité d'un compte sans dossier principal, faute d'ajustement. */
export const ACTIVITE_PAR_DEFAUT = "Mon activité";

// ─────────────────────────────────────────────────────────────
// Le plan
// ─────────────────────────────────────────────────────────────

/** Ce qui a dit l'activité d'un sujet ou d'une tâche. */
export type PreuveDuRangement = "dossier" | "boite" | "contact" | "defaut";

export type PlanDeRangement = {
  /** Les activités à créer, dans leur ordre : celle qui porte le plus de sujets d'abord. */
  activites: {
    /** L'identifiant du dossier principal dont elle naît, sinon une clé du plan. */
    cle: string;
    nom: string;
    couleur: CouleurActivite;
    /** Le dossier principal dont elle naît — nul pour une activité née d'un ajustement ou par défaut. */
    origine: string | null;
  }[];
  /** Les dossiers GARDÉS : ils entrent dans une activité, avec ce qu'ils absorbent. */
  dossiers: {
    id: string;
    activite: string;
    nom: string;
    /** Les dossiers dont les sujets remontent ici, et qui disparaissent. */
    absorbes: string[];
  }[];
  /** Les dossiers qui disparaissent, du plus profond au moins profond — « Général » en dernier. */
  supprimes: string[];
  /** Instructions et connaissances qui rejoignent une activité. */
  connaissances: { id: string; activite: string }[];
  /** Les instructions de « Général » : elles restent, sans domicile — elles valent partout. */
  instructionsPartout: string[];
  /** Ce qu'on avait déposé dans « Général » : ces connaissances partent avec lui. */
  connaissancesPerdues: string[];
  sujets: {
    id: string;
    activite: string;
    dossier: string | null;
    preuve: PreuveDuRangement;
  }[];
  taches: { id: string; activite: string; preuve: PreuveDuRangement }[];
  boites: {
    id: string;
    activites: string[];
    /** D'où viennent ses activités. */
    preuve: "ajustement" | "sujets" | "dossiers" | "seule" | "aucune";
    /** Ses sujets rangés par dossier, par activité : de quoi juger un rassemblement. */
    parts: { activite: string; sujets: number }[];
  }[];
  contacts: { id: string; activites: string[] }[];
};

type Dossier = InstantaneOrganisation["dossiers"][number];

function refuser(message: string): never {
  throw new DomainError("VALIDATION", message);
}

/**
 * Range un compte dans ses activités. Rend le plan ; n'écrit rien.
 *
 * Déterministe : le même instantané et les mêmes ajustements donnent le même
 * plan, à l'identifiant près.
 */
export function rangerLeCompte(
  instantane: InstantaneOrganisation,
  ajustementsDonnes: Ajustements = {},
): PlanDeRangement {
  const aj = ajustementsSchema.parse(ajustementsDonnes);
  const parId = new Map(instantane.dossiers.map((d) => [d.id, d]));
  const general = instantane.dossiers.find((d) => d.parDefaut) ?? null;
  const parNom = (a: Dossier, b: Dossier) =>
    a.nom.localeCompare(b.nom, "fr") || a.id.localeCompare(b.id);
  const enfantsDe = new Map<string, Dossier[]>();
  for (const d of instantane.dossiers) {
    if (!d.pere) continue;
    enfantsDe.set(d.pere, [...(enfantsDe.get(d.pere) ?? []), d]);
  }
  const enfants = (id: string) => [...(enfantsDe.get(id) ?? [])].sort(parNom);
  /** Les descendants d'un dossier, du plus profond au moins profond. */
  const descendants = (id: string): Dossier[] =>
    enfants(id).flatMap((e) => [...descendants(e.id), e]);
  // Un dossier principal : sous « Général » — ou sans père connu.
  const principaux = instantane.dossiers
    .filter(
      (d) =>
        !d.parDefaut &&
        (!d.pere || d.pere === general?.id || !parId.has(d.pere)),
    )
    .sort(parNom);

  // ── Les ajustements désignent des dossiers principaux, par leur nom ──
  const principalNomme = (texte: string, quoi: string) => {
    const trouves = principaux.filter((p) => slugify(p.nom) === slugify(texte));
    if (trouves.length !== 1) {
      refuser(
        `Ajustement « ${quoi} » : aucun dossier principal ne s'appelle « ${texte} ».`,
      );
    }
    return trouves[0]!;
  };
  const fondus = new Map<string, string>();
  for (const [dossier, vers] of Object.entries(aj.fondre)) {
    fondus.set(principalNomme(dossier, "fondre").id, vers);
  }
  const renommes = new Map<string, string>();
  for (const [dossier, voulu] of Object.entries(aj.noms)) {
    const p = principalNomme(dossier, "noms");
    if (fondus.has(p.id)) {
      refuser(
        `Ajustement « noms » : « ${p.nom} » entre dans une activité, il n'en devient pas une.`,
      );
    }
    renommes.set(p.id, voulu);
  }

  // ── Les activités ──
  type Activite = { cle: string; nom: string; origine: string | null };
  const activites: Activite[] = principaux
    .filter((p) => !fondus.has(p.id))
    .map((p) => ({
      cle: p.id,
      nom: renommes.get(p.id) ?? p.nom,
      origine: p.id,
    }));
  const activiteNommee = (texte: string) =>
    activites.find((a) => slugify(a.nom) === slugify(texte)) ??
    // … ou par le nom d'origine de son dossier, quand elle a été renommée.
    activites.find(
      (a) => a.origine && slugify(parId.get(a.origine)!.nom) === slugify(texte),
    );
  /** L'activité où entre chaque dossier principal fondu. */
  const arrivee = new Map<string, string>();
  for (const p of principaux) {
    const vers = fondus.get(p.id);
    if (!vers) continue;
    let a = activiteNommee(vers);
    if (!a) {
      // Elle naît de ce nom : plusieurs dossiers peuvent s'y retrouver.
      a = { cle: `nouvelle:${slugify(vers)}`, nom: vers, origine: null };
      activites.push(a);
    }
    arrivee.set(p.id, a.cle);
  }
  if (activites.length === 0) {
    activites.push({
      cle: "defaut",
      nom: aj.activiteParDefaut ?? ACTIVITE_PAR_DEFAUT,
      origine: null,
    });
  }
  const noms = new Set<string>();
  for (const a of activites) {
    const s = slugify(a.nom);
    if (noms.has(s)) refuser(`Deux activités s'appelleraient « ${a.nom} ».`);
    noms.add(s);
  }

  // ── Les dossiers : gardés, absorbés, supprimés ──
  const dossiers: PlanDeRangement["dossiers"] = [];
  /** Où va ce que portait un dossier de l'arbre. */
  const lieu = new Map<string, { activite: string; dossier: string | null }>();
  const supprimes: string[] = [];
  const garder = (d: Dossier, activite: string) => {
    const dessous = descendants(d.id);
    // Un dossier du même nom est déjà dans l'activité : celui-ci s'y fond.
    const deja = dossiers.find(
      (x) => x.activite === activite && slugify(x.nom) === slugify(d.nom),
    );
    const cible = deja ?? { id: d.id, activite, nom: d.nom, absorbes: [] };
    if (!deja) dossiers.push(cible);
    const absorbes = deja ? [...dessous, d] : dessous;
    for (const x of absorbes) {
      cible.absorbes.push(x.id);
      supprimes.push(x.id);
      lieu.set(x.id, { activite, dossier: cible.id });
    }
    lieu.set(d.id, { activite, dossier: cible.id });
  };
  // D'abord les dossiers des activités nées d'un dossier principal…
  for (const p of principaux) {
    if (fondus.has(p.id)) continue;
    for (const e of enfants(p.id)) garder(e, p.id);
    lieu.set(p.id, { activite: p.id, dossier: null });
  }
  // … puis les dossiers principaux qui entrent dans une activité.
  for (const p of principaux) {
    const vers = arrivee.get(p.id);
    if (vers) garder(p, vers);
  }
  for (const p of principaux) {
    if (!fondus.has(p.id)) supprimes.push(p.id);
  }
  if (general) supprimes.push(general.id);

  // ── Instructions et connaissances ──
  const connaissances: PlanDeRangement["connaissances"] = [];
  const instructionsPartout: string[] = [];
  const connaissancesPerdues: string[] = [];
  for (const k of instantane.connaissances) {
    const ou = lieu.get(k.dossier);
    if (ou) connaissances.push({ id: k.id, activite: ou.activite });
    else if (k.genre === "note") instructionsPartout.push(k.id);
    else connaissancesPerdues.push(k.id);
  }

  // ── Les sujets rangés dans un dossier ──
  const sujets: PlanDeRangement["sujets"] = [];
  const sansDossier: InstantaneOrganisation["sujets"] = [];
  const poids = new Map<string, number>();
  /** Par boîte, les sujets rangés par dossier, par activité. */
  const partsDe = new Map<string, Map<string, number>>();
  for (const s of instantane.sujets) {
    const ou = s.dossier ? lieu.get(s.dossier) : null;
    if (!ou) {
      sansDossier.push(s);
      continue;
    }
    sujets.push({ id: s.id, ...ou, preuve: "dossier" });
    poids.set(ou.activite, (poids.get(ou.activite) ?? 0) + 1);
    if (s.boite) {
      const parts = partsDe.get(s.boite) ?? new Map<string, number>();
      parts.set(ou.activite, (parts.get(ou.activite) ?? 0) + 1);
      partsDe.set(s.boite, parts);
    }
  }

  // L'ordre des activités : celle qui porte le plus de sujets d'abord.
  activites.sort(
    (a, b) =>
      (poids.get(b.cle) ?? 0) - (poids.get(a.cle) ?? 0) ||
      a.nom.localeCompare(b.nom, "fr") ||
      a.cle.localeCompare(b.cle),
  );
  const rang = new Map(activites.map((a, i) => [a.cle, i]));
  const dansLOrdre = (cles: Iterable<string>) =>
    [...new Set(cles)].sort((a, b) => rang.get(a)! - rang.get(b)!);
  const premiere = activites[0]!.cle;

  // ── Les couleurs, dans cet ordre : la plus proche encore libre ──
  const prises = new Set<string>();
  const couleurDe = new Map<string, CouleurActivite>();
  for (const a of activites) {
    const source =
      (a.origine ? parId.get(a.origine) : null) ??
      // Une activité née d'un ajustement prend la couleur de ce qui y entre.
      principaux.find((p) => arrivee.get(p.id) === a.cle) ??
      null;
    const couleur = couleurLaPlusProche(source, prises);
    prises.add(couleur);
    couleurDe.set(a.cle, couleur);
  }

  // ── Les boîtes ──
  const boiteNommee = new Map<string, string[]>();
  for (const [identifiant, voulues] of Object.entries(aj.boites)) {
    const b = instantane.boites.find(
      (x) => x.identifiant.toLowerCase() === identifiant.trim().toLowerCase(),
    );
    if (!b) {
      refuser(`Ajustement « boites » : aucune boîte « ${identifiant} ».`);
    }
    boiteNommee.set(
      b.id,
      dansLOrdre(
        voulues.map((v) => {
          const a = activiteNommee(v);
          if (!a) {
            refuser(
              `Ajustement « boites » : aucune activité « ${v} » pour ${identifiant}.`,
            );
          }
          return a.cle;
        }),
      ),
    );
  }
  const boites: PlanDeRangement["boites"] = instantane.boites.map((b) => {
    const parts = dansLOrdre(partsDe.get(b.id)?.keys() ?? []).map((cle) => ({
      activite: cle,
      sujets: partsDe.get(b.id)!.get(cle)!,
    }));
    const voulues = boiteNommee.get(b.id);
    if (voulues) {
      return { id: b.id, activites: voulues, preuve: "ajustement", parts };
    }
    if (parts.length) {
      return {
        id: b.id,
        activites: parts.map((p) => p.activite),
        preuve: "sujets",
        parts,
      };
    }
    const declarees = dansLOrdre(
      b.dossiers.flatMap((d) => lieu.get(d)?.activite ?? []),
    );
    if (declarees.length) {
      return { id: b.id, activites: declarees, preuve: "dossiers", parts };
    }
    return activites.length === 1
      ? { id: b.id, activites: [premiere], preuve: "seule", parts }
      : { id: b.id, activites: [], preuve: "aucune", parts };
  });
  const boiteDe = new Map(boites.map((b) => [b.id, b]));

  // ── Les contacts ──
  const contacts: PlanDeRangement["contacts"] = instantane.contacts.map((c) => {
    const duDossier = c.dossier ? lieu.get(c.dossier)?.activite : null;
    if (duDossier) return { id: c.id, activites: [duDossier] };
    // Sinon les boîtes où il a écrit, quand elles disent l'activité à elles seules.
    return {
      id: c.id,
      activites: dansLOrdre(
        c.boites.flatMap((b) => {
          const servies = boiteDe.get(b)?.activites ?? [];
          return servies.length === 1 ? servies : [];
        }),
      ),
    };
  });
  const contactDe = new Map(contacts.map((c) => [c.id, c.activites]));

  // ── Ce qui n'a pas de dossier : la boîte, puis le contact, puis par défaut ──
  const sansDossierVers = (
    boite: string | null,
    desContacts: readonly string[],
  ): { activite: string; preuve: PreuveDuRangement } => {
    const b = boite ? boiteDe.get(boite) : null;
    const servies = b?.activites ?? [];
    if (servies.length === 1) return { activite: servies[0]!, preuve: "boite" };
    // Le contact prouve s'il relève d'une seule activité — de la boîte, quand elle en sert.
    const duContact = dansLOrdre(
      desContacts.flatMap((c) => contactDe.get(c) ?? []),
    ).filter((a) => servies.length === 0 || servies.includes(a));
    if (duContact.length === 1) {
      return { activite: duContact[0]!, preuve: "contact" };
    }
    // Par défaut : l'activité où la boîte a le plus de sujets, sinon la première.
    const dominante = [...(b?.parts ?? [])]
      .filter((p) => servies.includes(p.activite))
      .sort((x, y) => y.sujets - x.sujets)[0];
    return {
      activite: dominante?.activite ?? servies[0] ?? premiere,
      preuve: "defaut",
    };
  };
  for (const s of sansDossier) {
    sujets.push({
      id: s.id,
      dossier: null,
      ...sansDossierVers(s.boite, s.contacts),
    });
  }
  const taches: PlanDeRangement["taches"] = instantane.taches.map((t) => ({
    id: t.id,
    ...sansDossierVers(t.boite, t.contact ? [t.contact] : []),
  }));

  return {
    activites: activites.map((a) => ({
      ...a,
      couleur: couleurDe.get(a.cle)!,
    })),
    dossiers,
    supprimes,
    connaissances,
    instructionsPartout,
    connaissancesPerdues,
    sujets,
    taches,
    boites,
    contacts,
  };
}

// ─────────────────────────────────────────────────────────────
// Le relevé — ce que la simulation imprime, ce que le passage garde
// ─────────────────────────────────────────────────────────────

export type ReleveDuRangement = {
  activites: {
    nom: string;
    couleur: CouleurActivite;
    /** D'où elle naît. */
    origine: "dossier principal" | "ajustement" | "par défaut";
    dossiers: string[];
    sujets: number;
    /** Dont ouverts. */
    enCours: number;
    instructions: number;
    boites: string[];
    contacts: number;
  }[];
  boites: {
    identifiant: string;
    preuve: PlanDeRangement["boites"][number]["preuve"];
    /** Elle servira plusieurs activités. */
    partagee: boolean;
    /** Elle n'en servira aucune : à relier après le passage. */
    sansActivite: boolean;
    parts: { activite: string; sujets: number }[];
  }[];
  sujets: Record<PreuveDuRangement, number> & { total: number };
  taches: Record<PreuveDuRangement, number> & { total: number };
  contacts: { total: number; sansActivite: number };
  dossiers: { gardes: number; remontes: number };
  /** Les instructions de « Général » : elles restent, et valent partout. */
  instructionsPartout: number;
  /** Ce qui ne passe pas. */
  perdu: {
    /** Les fichiers déposés dans « Général » : la ligne part, et son fichier avec elle. */
    fichiersDeGeneral: number;
    descriptions: number;
    questions: number;
  };
};

/** Le plan en agrégats : des noms de dossiers et de boîtes, des comptes, aucun sujet ni contact nommé. */
export function releveDuRangement(
  instantane: InstantaneOrganisation,
  plan: PlanDeRangement,
): ReleveDuRangement {
  const nomDe = new Map(plan.activites.map((a) => [a.cle, a.nom]));
  const boiteDe = new Map(instantane.boites.map((b) => [b.id, b]));
  const etatDe = new Map(instantane.sujets.map((s) => [s.id, s.etat]));
  const dossierDe = new Map(instantane.dossiers.map((d) => [d.id, d]));
  const compter = <T extends { preuve: PreuveDuRangement }>(liste: T[]) => {
    const n = {
      total: liste.length,
      dossier: 0,
      boite: 0,
      contact: 0,
      defaut: 0,
    };
    for (const x of liste) n[x.preuve] += 1;
    return n;
  };
  const gardes = new Set(plan.dossiers.map((d) => d.id));
  const parties = new Set(plan.connaissancesPerdues);
  const perdues = instantane.connaissances.filter((k) => parties.has(k.id));
  const disparus = plan.supprimes
    .map((id) => dossierDe.get(id))
    .filter((d): d is NonNullable<typeof d> => !!d);
  return {
    activites: plan.activites.map((a) => {
      const siens = plan.sujets.filter((s) => s.activite === a.cle);
      return {
        nom: a.nom,
        couleur: a.couleur,
        origine: a.origine
          ? "dossier principal"
          : a.cle === "defaut"
            ? "par défaut"
            : "ajustement",
        dossiers: plan.dossiers
          .filter((d) => d.activite === a.cle)
          .map((d) => d.nom)
          .sort((x, y) => x.localeCompare(y, "fr")),
        sujets: siens.length,
        enCours: siens.filter((s) => etatDe.get(s.id) === "open").length,
        instructions: plan.connaissances.filter((k) => k.activite === a.cle)
          .length,
        boites: plan.boites
          .filter((b) => b.activites.includes(a.cle))
          .map((b) => boiteDe.get(b.id)?.identifiant ?? b.id),
        contacts: plan.contacts.filter((c) => c.activites.includes(a.cle))
          .length,
      };
    }),
    boites: plan.boites.map((b) => ({
      identifiant: boiteDe.get(b.id)?.identifiant ?? b.id,
      preuve: b.preuve,
      partagee: b.activites.length > 1,
      sansActivite: b.activites.length === 0,
      parts: b.parts.map((p) => ({
        activite: nomDe.get(p.activite) ?? p.activite,
        sujets: p.sujets,
      })),
    })),
    sujets: compter(plan.sujets),
    taches: compter(plan.taches),
    contacts: {
      total: plan.contacts.length,
      sansActivite: plan.contacts.filter((c) => c.activites.length === 0)
        .length,
    },
    dossiers: {
      gardes: gardes.size,
      remontes: plan.dossiers.reduce((n, d) => n + d.absorbes.length, 0),
    },
    instructionsPartout: plan.instructionsPartout.length,
    perdu: {
      fichiersDeGeneral: perdues.length,
      // Un dossier gardé garde la sienne ; celle de « Général » n'était pas du dirigeant.
      descriptions: disparus.filter(
        (d) => !d.parDefaut && d.description?.trim(),
      ).length,
      questions: disparus.reduce((n, d) => n + d.questions, 0),
    },
  };
}
