import { z } from "zod";
import { COULEURS_ACTIVITE, type CouleurActivite } from "./activities";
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
//     où il a écrit, sinon celles des sujets où on l'a vu ;
//   · « GÉNÉRAL » DISPARAÎT ; ses INSTRUCTIONS RESTENT, hors de tout dossier :
//     elles valent partout (M43.7). Ce qu'on y avait déposé part avec lui.
//
// LA RÈGLE NE FAIT PAS UNE CARTE. Elle reprend l'ancien arbre, qui n'est
// qu'une habitude de rangement ; ce que l'organisation d'un compte devrait
// être se décide par jugement, compte par compte, et s'écrit dans le fichier
// d'ajustements (`ajustementsSchema`) — LA CARTE du compte :
//   · un dossier principal qui n'est pas une entreprise ENTRE dans une
//     activité au lieu d'en devenir une ; une activité prend un autre nom ; une
//     boîte ne sert que telles activités ;
//   · une activité NAÎT sans qu'aucun dossier ne la porte ; elle dit son métier ;
//   · des dossiers se CRÉENT dans une activité ;
//   · un sujet, une tâche sans sujet, vont OÙ LA CARTE LES PLACE — elle prime
//     sur tout ce que la règle en aurait dit.
// Ce que la carte ne place pas suit la règle : entre l'analyse et le passage,
// du courrier arrive. Un NOM qui ne désigne rien est REFUSÉ — rien ne se
// devine ; un sujet désigné qui n'existe plus (le nettoyage est passé) se
// compte, et le relevé le dit.

// ─────────────────────────────────────────────────────────────
// Les couleurs
// ─────────────────────────────────────────────────────────────

/**
 * LES COULEURS DU PASSAGE : les huit premières de la palette — celles qu'elle
 * comptait quand les comptes ont été simulés. La palette s'est élargie depuis,
 * pour le choix du dirigeant ; le passage, lui, range comme il a été montré.
 */
export const COULEURS_DU_PASSAGE: readonly CouleurActivite[] =
  COULEURS_ACTIVITE.slice(0, 8);

/**
 * Pour chaque couleur de l'ancien arbre, celles du passage, de la plus proche
 * à la plus lointaine. Calculé des teintes du rendu, et tenu par un test côté
 * application (`migration-couleurs.test.ts`).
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
const identifiant = z.string().trim().min(1).max(64);

/** Ce qu'une activité porte, d'après la carte. */
const placementSchema = z
  .object({
    /** Son métier : une clé des métiers proposés (`./metiers`), ou ses mots. */
    metier: nom.optional(),
    /**
     * Ses dossiers : le nom → les sujets qui y entrent (ou une icône et ces
     * sujets). Un dossier que l'activité n'a pas est CRÉÉ — vide, s'il n'en
     * reçoit aucun.
     */
    dossiers: z
      .record(
        z.string(),
        z.union([
          z.array(identifiant),
          z
            .object({
              icone: z.string().trim().min(1).max(40).optional(),
              sujets: z.array(identifiant).default([]),
            })
            .strict(),
        ]),
      )
      .default({}),
    /** Les sujets de l'activité, hors de tout dossier. */
    sujets: z.array(identifiant).default([]),
    /** Ses tâches sans sujet : celles d'un sujet le suivent. */
    taches: z.array(identifiant).default([]),
  })
  .strict();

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
    /**
     * LA CARTE, activité par activité : le nom de l'activité → ce qu'elle
     * porte. Une activité que rien de l'arbre ne donne naît de ce nom.
     */
    activites: z.record(z.string(), placementSchema).default({}),
  })
  .strict();

export type Ajustements = z.input<typeof ajustementsSchema>;

/** Le nom de l'activité d'un compte sans dossier principal, faute d'ajustement. */
export const ACTIVITE_PAR_DEFAUT = "Mon activité";

// ─────────────────────────────────────────────────────────────
// Le plan
// ─────────────────────────────────────────────────────────────

/** Ce qui a dit l'activité d'un sujet ou d'une tâche. */
export type PreuveDuRangement =
  | "carte"
  | "dossier"
  | "boite"
  | "contact"
  | "defaut";

export type PlanDeRangement = {
  /** Les activités à créer, dans leur ordre : celle qui porte le plus de sujets d'abord. */
  activites: {
    /** L'identifiant du dossier principal dont elle naît, sinon une clé du plan. */
    cle: string;
    nom: string;
    couleur: CouleurActivite;
    /** Le dossier principal dont elle naît — nul pour une activité née d'un ajustement ou par défaut. */
    origine: string | null;
    /** Son métier, quand la carte le dit. */
    metier?: string;
  }[];
  /**
   * Les dossiers des activités : ceux de l'arbre qui sont GARDÉS, avec ce
   * qu'ils absorbent, et ceux que la carte CRÉE.
   */
  dossiers: {
    /** L'identifiant du dossier gardé — une clé du plan pour un dossier créé. */
    id: string;
    activite: string;
    nom: string;
    /** Les dossiers dont les sujets remontent ici, et qui disparaissent. */
    absorbes: string[];
    /** Créé par la carte : aucun dossier de l'arbre ne le porte. */
    nouveau?: true;
    icone?: string;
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
  /** Ce que la carte désigne et que le compte n'a plus : rien n'en est fait. */
  horsDuCompte: { sujets: number; taches: number };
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
  type Activite = {
    cle: string;
    nom: string;
    origine: string | null;
    metier?: string;
  };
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
  // ── La carte : ses activités — celles de l'arbre, ou de nouvelles ──
  const carte = new Map<string, z.output<typeof placementSchema>>();
  for (const [voulu, porte] of Object.entries(aj.activites)) {
    if (!slugify(voulu)) refuser("Carte : une activité n'a pas de nom.");
    let a = activiteNommee(voulu);
    if (!a) {
      a = { cle: `carte:${slugify(voulu)}`, nom: voulu.trim(), origine: null };
      activites.push(a);
    }
    if (carte.has(a.cle)) {
      refuser(`Carte : « ${voulu} » désigne une activité déjà décrite.`);
    }
    if (porte.metier) a.metier = porte.metier;
    carte.set(a.cle, porte);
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

  // ── La carte : les dossiers qu'elle crée, et où elle place chaque chose ──
  const place = new Map<string, { activite: string; dossier: string | null }>();
  const tachePlacee = new Map<string, string>();
  const placer = (
    id: string,
    ou: { activite: string; dossier: string | null },
  ) => {
    if (place.has(id)) refuser(`Carte : le sujet ${id} est placé deux fois.`);
    place.set(id, ou);
  };
  for (const [cle, porte] of carte) {
    for (const [voulu, valeur] of Object.entries(porte.dossiers)) {
      const v = Array.isArray(valeur)
        ? { sujets: valeur, icone: undefined }
        : valeur;
      const slug = slugify(voulu);
      if (!slug) refuser("Carte : un dossier n'a pas de nom.");
      let d = dossiers.find(
        (x) => x.activite === cle && slugify(x.nom) === slug,
      );
      if (!d) {
        d = {
          id: `nouveau:${cle}:${slug}`,
          activite: cle,
          nom: voulu.trim(),
          absorbes: [],
          nouveau: true,
          ...(v.icone ? { icone: v.icone } : {}),
        };
        dossiers.push(d);
      }
      for (const id of v.sujets) placer(id, { activite: cle, dossier: d.id });
    }
    for (const id of porte.sujets) placer(id, { activite: cle, dossier: null });
    for (const id of porte.taches) {
      if (tachePlacee.has(id)) {
        refuser(`Carte : la tâche ${id} est placée deux fois.`);
      }
      tachePlacee.set(id, cle);
    }
  }
  const sujetsConnus = new Set(instantane.sujets.map((s) => s.id));
  const tachesConnues = new Set(instantane.taches.map((t) => t.id));
  const horsDuCompte = {
    sujets: [...place.keys()].filter((id) => !sujetsConnus.has(id)).length,
    taches: [...tachePlacee.keys()].filter((id) => !tachesConnues.has(id))
      .length,
  };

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

  // ── Les sujets que la carte place, puis ceux qu'un dossier range ──
  const sujets: PlanDeRangement["sujets"] = [];
  const sansDossier: InstantaneOrganisation["sujets"] = [];
  const poids = new Map<string, number>();
  /** Par boîte, les sujets rangés par dossier, par activité. */
  const partsDe = new Map<string, Map<string, number>>();
  for (const s of instantane.sujets) {
    const voulu = place.get(s.id);
    const ou = voulu ?? (s.dossier ? lieu.get(s.dossier) : null);
    if (!ou) {
      sansDossier.push(s);
      continue;
    }
    sujets.push({ id: s.id, ...ou, preuve: voulu ? "carte" : "dossier" });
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
  const taches: PlanDeRangement["taches"] = instantane.taches.map((t) => {
    const voulue = tachePlacee.get(t.id);
    return voulue
      ? { id: t.id, activite: voulue, preuve: "carte" }
      : {
          id: t.id,
          ...sansDossierVers(t.boite, t.contact ? [t.contact] : []),
        };
  });

  // Un contact que ni son dossier ni ses boîtes ne situent sert les activités
  // de ses sujets : c'est là qu'on l'a vu.
  const vuDans = new Map<string, string[]>();
  const contactsDuSujet = new Map(
    instantane.sujets.map((s) => [s.id, s.contacts]),
  );
  for (const s of sujets) {
    for (const c of contactsDuSujet.get(s.id) ?? []) {
      vuDans.set(c, [...(vuDans.get(c) ?? []), s.activite]);
    }
  }
  const contactsSitues = contacts.map((c) =>
    c.activites.length
      ? c
      : { id: c.id, activites: dansLOrdre(vuDans.get(c.id) ?? []) },
  );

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
    contacts: contactsSitues,
    horsDuCompte,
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
    /** Ses sujets, dossier par dossier — et, sous `null`, hors de tout dossier. */
    repartition: { dossier: string | null; sujets: number; cree: boolean }[];
    metier: string | null;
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
  dossiers: { gardes: number; crees: number; remontes: number };
  /** Ce que la carte désignait et que le compte n'a plus. */
  horsDuCompte: { sujets: number; taches: number };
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
      carte: 0,
      dossier: 0,
      boite: 0,
      contact: 0,
      defaut: 0,
    };
    for (const x of liste) n[x.preuve] += 1;
    return n;
  };
  const gardes = new Set(
    plan.dossiers.filter((d) => !d.nouveau).map((d) => d.id),
  );
  const parties = new Set(plan.connaissancesPerdues);
  const perdues = instantane.connaissances.filter((k) => parties.has(k.id));
  const disparus = plan.supprimes
    .map((id) => dossierDe.get(id))
    .filter((d): d is NonNullable<typeof d> => !!d);
  return {
    activites: plan.activites.map((a) => {
      const siens = plan.sujets.filter((s) => s.activite === a.cle);
      const sesDossiers = plan.dossiers
        .filter((d) => d.activite === a.cle)
        .sort((x, y) => x.nom.localeCompare(y.nom, "fr"));
      const horsDossier = siens.filter((s) => s.dossier === null).length;
      return {
        nom: a.nom,
        couleur: a.couleur,
        origine: a.origine
          ? "dossier principal"
          : a.cle === "defaut"
            ? "par défaut"
            : "ajustement",
        dossiers: sesDossiers.map((d) => d.nom),
        repartition: [
          ...sesDossiers.map((d) => ({
            dossier: d.nom as string | null,
            sujets: siens.filter((s) => s.dossier === d.id).length,
            cree: d.nouveau === true,
          })),
          ...(horsDossier
            ? [{ dossier: null, sujets: horsDossier, cree: false }]
            : []),
        ],
        metier: a.metier ?? null,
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
      crees: plan.dossiers.filter((d) => d.nouveau).length,
      remontes: plan.dossiers.reduce((n, d) => n + d.absorbes.length, 0),
    },
    horsDuCompte: plan.horsDuCompte,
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
