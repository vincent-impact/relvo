import type { TenantDb, Tx } from "../tenant";
import { DomainError } from "./errors";
import type { Origine } from "./events";
import { createFolderInActivity } from "./activity-folders";
import { slugify } from "./helpers";
import { updateSubject } from "./subjects";

// Domaine Folders (M3.4, M36.2). Un dossier appartient à UNE ACTIVITÉ, à un
// seul niveau : il ne contient que des sujets, jamais un autre dossier. Le
// créer, le changer d'activité, le supprimer : `activity-folders.ts`. Ici, ce
// que tout le produit en LIT — la présentation d'un rangement, la même sur
// chaque ligne — et les dossiers que le courrier propose.

// ─────────────────────────────────────────────────────────────
// LES DOSSIERS DU COMPTE — lus d'un coup, parcourus en mémoire
// ─────────────────────────────────────────────────────────────
//
// Un compte a quelques dizaines de dossiers au plus : une seule requête les
// ramène tous, avec ses activités — nombre de requêtes constant (PITFALLS #3).

export type FolderNode = {
  id: string;
  name: string;
  slug: string;
  /** L'activité du dossier (M36.2). */
  activityId: string | null;
  isActive: boolean;
  icon: string | null;
};

/** Une activité telle que la présentation la lit : de quoi nommer et colorer (M36.11). */
export type ActiviteDeLArbre = {
  id: string;
  name: string;
  slug: string;
  color: string;
};

/**
 * Les dossiers du compte, par identifiant — et ses ACTIVITÉS, à côté
 * (M36.11) : c'est d'elles que vient la couleur de tout ce qui se range.
 */
export type FolderTree = Map<string, FolderNode> & {
  activites?: Map<string, ActiviteDeLArbre>;
};

export async function loadFolderTree(db: TenantDb | Tx): Promise<FolderTree> {
  const [rows, activites] = await Promise.all([
    db.folder.findMany({
      // Un dossier est celui d'une activité. Ce filtre écarte ce qui reste de
      // l'arbre d'avant tant que sa migration de retrait n'est pas passée
      // (M37.10) : le « Général » des comptes nés avant elle.
      where: { activityId: { not: null } },
      select: {
        id: true,
        name: true,
        slug: true,
        activityId: true,
        isActive: true,
        icon: true,
      },
    }),
    db.activity.findMany({
      select: { id: true, name: true, slug: true, color: true },
    }),
  ]);
  const tree: FolderTree = new Map(rows.map((r) => [r.id, r]));
  tree.activites = new Map(activites.map((a) => [a.id, a]));
  return tree;
}

/**
 * La PRÉSENTATION d'un rangement, la même sur toute ligne du produit : son
 * nom, son chemin lisible « Activité › Dossier », et les clés de son rendu —
 * la couleur de l'activité, l'icône du dossier.
 */
export type DossierPresentation = {
  /** Le dossier, ou l'activité quand ce qu'on présente n'a pas de dossier. */
  id: string;
  name: string;
  /** « Le Comptoir › Fournisseurs », ou « Le Comptoir » sans dossier. */
  path: string;
  /** L'activité : c'est par elle qu'on regroupe. */
  topId: string;
  slug: string;
  /**
   * La clé de la couleur à montrer — celle de l'ACTIVITÉ, préfixée
   * (`PREFIXE_COULEUR_ACTIVITE`) : le rendu sait ainsi quelle palette lire.
   */
  color: string | null;
  icon: string | null;
  /** Le dossier, s'il y en a un — ce qui fait répondre au filtre d'un dossier. */
  chainIds: string[];
  /** L'activité de ce qu'on présente. */
  activite?: { id: string; name: string };
};

/** Ce qui marque, dans une projection, la clé de couleur d'une activité. */
export const PREFIXE_COULEUR_ACTIVITE = "activite:";

/**
 * Ce qu'on montre d'un RANGEMENT : son nom, son chemin, sa couleur, son icône.
 *
 * LA COULEUR SUIT L'ACTIVITÉ (M36.11) : celle qu'on passe (un sujet, une
 * tâche, même sans dossier), sinon celle du dossier. Le chemin se lit
 * « Activité › Dossier », l'icône est celle du dossier (aucune sans dossier),
 * et `topId` est l'activité. SANS ACTIVITÉ, RIEN NE SE PRÉSENTE : un compte
 * qui n'en a pas encore n'a aucun dossier.
 */
export function presentationDe(
  tree: FolderTree,
  id: string | null | undefined,
  activityId?: string | null,
): DossierPresentation | null {
  const range = id ? (tree.get(id) ?? null) : null;
  const activite = tree.activites?.get(activityId ?? range?.activityId ?? "");
  if (!activite) return null;
  // Un dossier d'une AUTRE activité ne se montre pas : la base ne le permet
  // pas, la projection ne l'invente pas.
  const dossier = range?.activityId === activite.id ? range : null;
  return {
    id: dossier?.id ?? activite.id,
    name: dossier?.name ?? activite.name,
    path: dossier ? `${activite.name} › ${dossier.name}` : activite.name,
    topId: activite.id,
    slug: activite.slug,
    color: `${PREFIXE_COULEUR_ACTIVITE}${activite.color}`,
    icon: dossier?.icon ?? null,
    chainIds: dossier ? [dossier.id] : [],
    activite: { id: activite.id, name: activite.name },
  };
}

/** Un dossier tel que les listes de choix le proposent : sa présentation. */
export type DossierOption = DossierPresentation;

/** Les dossiers du compte, par nom — chacun dit son activité dans son chemin. */
export async function listFolderOptions(
  db: TenantDb,
): Promise<DossierOption[]> {
  const tree = await loadFolderTree(db);
  return [...tree.values()]
    .sort((a, b) => a.name.localeCompare(b.name, "fr"))
    .flatMap((f) => presentationDe(tree, f.id) ?? []);
}

// ─────────────────────────────────────────────────────────────
// Les domaines PROPOSÉS PAR LE COURRIER (M17.10, 05 §9.6, 04 §10)
// ─────────────────────────────────────────────────────────────
//
// Relvo ne crée jamais un domaine : quand aucun ne convient, la lecture
// pose un `proposedFolder` sur le sujet. Dès que plusieurs sujets partagent
// la même proposition, Relvo suggère de créer le domaine et d'y ranger ces
// sujets — un geste, par la même fonction que la Mémoire. La proposition
// RESTE sur le sujet : supprimer le domaine la fait réapparaître.

/** Deux sujets au moins pour qu'une proposition vaille une question. */
export const PROPOSITION_MIN_AFFAIRES = 2;

/**
 * L'étape d'origine d'une question de dossier proposé : le préfixe, puis le
 * slug — et, entre les deux, l'activité quand la proposition est celle d'une
 * activité (`etapeDeProposition`).
 */
export const ETAPE_DOMAINE_PROPOSE = "domaine-propose";

export type FolderProposal = {
  /** Le nom le plus fréquent parmi les graphies rencontrées. */
  name: string;
  slug: string;
  count: number;
  subjectIds: string[];
  /** L'activité de ces sujets. */
  activityId: string;
  /** Son nom, pour la dire dans la question. */
  activite: string | null;
};

/** L'étape d'une proposition : `domaine-propose/<slug>`, ou `domaine-propose/<activité>/<slug>`. */
export function etapeDeProposition(p: {
  slug: string;
  activityId: string | null;
}): string {
  return p.activityId
    ? `${ETAPE_DOMAINE_PROPOSE}/${p.activityId}/${p.slug}`
    : `${ETAPE_DOMAINE_PROPOSE}/${p.slug}`;
}

/** Ce qu'une étape dit de sa proposition, ou null si ce n'en est pas une. */
export function propositionDeLEtape(
  step: string | null | undefined,
): { slug: string; activityId: string | null } | null {
  if (!step?.startsWith(`${ETAPE_DOMAINE_PROPOSE}/`)) return null;
  const reste = step.slice(ETAPE_DOMAINE_PROPOSE.length + 1);
  const coupe = reste.indexOf("/");
  return coupe < 0
    ? { slug: reste, activityId: null }
    : { slug: reste.slice(coupe + 1), activityId: reste.slice(0, coupe) };
}

/** Les sujets qui portent une proposition de dossier et n'en ont pas — depuis une date, au besoin. */
function sujetsAProposer(db: TenantDb, depuis?: Date) {
  return db.subject.findMany({
    where: {
      folderId: null,
      proposedFolder: { not: null },
      status: { in: ["open", "validated"] },
      ...(depuis ? { createdAt: { gte: depuis } } : {}),
    },
    select: {
      id: true,
      proposedFolder: true,
      activityId: true,
      activity: { select: { name: true } },
    },
    orderBy: { createdAt: "asc" },
  });
}

/**
 * Les propositions de dossier que plusieurs sujets partagent — sujets en
 * cours, sans dossier —, groupées par slug (la casse et les accents ne
 * séparent pas deux propositions), les plus portées d'abord. UN DOSSIER
 * APPARTIENT À UNE ACTIVITÉ : une proposition est celle des sujets d'une même
 * activité, et un sujet sans activité n'en porte pas.
 *
 * Une proposition déjà tranchée — question répondue ou écartée — n'est jamais
 * reproposée ; et une question posée AVANT les activités, qui ne nomme que le
 * dossier, vaut pour tout le compte : encore ouverte, elle se répond toujours.
 *
 * `min` est le nombre de sujets qu'il faut pour qu'une proposition compte :
 * plusieurs pour valoir une QUESTION (`PROPOSITION_MIN_AFFAIRES`) ; un seul
 * suffit à ce qu'une lecture SUGGÈRE, à sa fin (`dossiersSuggeres`). `depuis`
 * ne garde que les sujets nés depuis — ceux d'une lecture.
 */
export async function listFolderProposals(
  db: TenantDb,
  opts: { min?: number; depuis?: Date } = {},
): Promise<FolderProposal[]> {
  const min = opts.min ?? PROPOSITION_MIN_AFFAIRES;
  const [rows, questions] = await Promise.all([
    sujetsAProposer(db, opts.depuis),
    db.relvoQuestion.findMany({
      where: { originStep: { startsWith: `${ETAPE_DOMAINE_PROPOSE}/` } },
      select: { originStep: true, status: true },
    }),
  ]);
  /** Les slugs demandés avant les activités : ouverte ou tranchée, leur question vaut pour le compte. */
  const duCompte = new Set<string>();
  /** Les propositions d'une activité déjà tranchées. */
  const tranchees = new Set<string>();
  for (const q of questions) {
    const p = propositionDeLEtape(q.originStep);
    if (!p) continue;
    if (!p.activityId) duCompte.add(p.slug);
    else if (q.status !== "open") tranchees.add(`${p.activityId}/${p.slug}`);
  }
  const groupes = new Map<
    string,
    {
      slug: string;
      activityId: string;
      activite: string | null;
      graphies: Map<string, number>;
      subjectIds: string[];
    }
  >();
  for (const r of rows) {
    const nom = r.proposedFolder!.trim();
    const slug = slugify(nom);
    if (!slug) continue;
    const activityId = r.activityId;
    if (
      !activityId ||
      duCompte.has(slug) ||
      tranchees.has(`${activityId}/${slug}`)
    ) {
      continue;
    }
    const cle = `${activityId}/${slug}`;
    const g = groupes.get(cle) ?? {
      slug,
      activityId,
      activite: r.activity?.name ?? null,
      graphies: new Map<string, number>(),
      subjectIds: [] as string[],
    };
    g.graphies.set(nom, (g.graphies.get(nom) ?? 0) + 1);
    g.subjectIds.push(r.id);
    groupes.set(cle, g);
  }
  return [...groupes.values()]
    .filter((g) => g.subjectIds.length >= min)
    .map((g) => ({
      name: [...g.graphies.entries()].sort((a, b) => b[1] - a[1])[0]![0],
      slug: g.slug,
      count: g.subjectIds.length,
      subjectIds: g.subjectIds,
      activityId: g.activityId,
      activite: g.activite,
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        a.slug.localeCompare(b.slug) ||
        a.activityId.localeCompare(b.activityId),
    );
}

/** Un dossier d'activité ne porte pas un nom plus long. */
const NOM_DE_DOSSIER_MAX = 80;

/**
 * CRÉE le dossier d'une proposition — ou reprend celui qui porte déjà ce
 * slug — et y range les sujets sans dossier qui partagent la proposition, par
 * `updateSubject` (la fonction de la fiche), journalisé.
 *
 * Le dossier naît DANS L'ACTIVITÉ DE SES SUJETS : celle que la question
 * nomme ; et pour une question posée avant les activités, qui n'en nomme
 * aucune, dans chaque activité dont un sujet porte la proposition.
 */
export async function createFolderFromProposal(
  db: TenantDb,
  input: { name: string; activityId?: string | null },
  origine?: Origine,
): Promise<{ folderId: string | null; name: string; reclassees: number }> {
  const name = input.name.trim();
  const slug = slugify(name);
  if (!slug) throw new DomainError("VALIDATION", "Nom de dossier invalide.");
  const sujets = (await sujetsAProposer(db)).filter(
    (s) => slugify(s.proposedFolder!.trim()) === slug,
  );

  const activites = input.activityId
    ? [input.activityId]
    : [...new Set(sujets.flatMap((s) => (s.activityId ? [s.activityId] : [])))];
  let premier: { id: string; name: string } | null = null;
  let reclassees = 0;
  for (const activityId of activites) {
    const folder =
      (await db.folder.findFirst({ where: { slug, activityId } })) ??
      (await createFolderInActivity(
        db,
        { name: name.slice(0, NOM_DE_DOSSIER_MAX), activityId },
        origine,
      ));
    premier ??= folder;
    for (const s of sujets) {
      if (s.activityId !== activityId) continue;
      await updateSubject(db, s.id, { folderId: folder.id }, origine);
      reclassees += 1;
    }
  }
  return {
    folderId: premier?.id ?? null,
    name: premier?.name ?? name,
    reclassees,
  };
}
