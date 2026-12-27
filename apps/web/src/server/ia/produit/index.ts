import { SOCLE_BATIMENT } from "./batiment";
import { SOCLE_ECHANGE } from "./echange";
import { SOCLE_FOOD } from "./food";
import { SOCLE_PRODUIT } from "./socle";

// Assemblage de la couche PRODUIT (`05 §10.1`) : le socle commun, puis un
// socle par secteur du compte, TOUJOURS dans le même ordre — l'ordre fait
// partie du préfixe mis en cache, un ordre instable casse le cache en silence.
//
// Les budgets sont tenus par un test (`test/ia-produit.test.ts`) : la couche
// est partagée entre tous les comptes d'un même secteur, c'est le gain de
// cache le plus sûr, à condition qu'elle ne grossisse pas sans qu'on le voie.

/** Miroir de l'énuméré `Sector` (Prisma). `other` ne charge aucun socle. */
export type Secteur = "food" | "construction" | "other";

/** Ordre CANONIQUE des socles. Ne jamais dépendre de l'ordre reçu. */
const ORDRE: readonly Exclude<Secteur, "other">[] = ["food", "construction"];

const SOCLES: Record<Exclude<Secteur, "other">, string> = {
  food: SOCLE_FOOD,
  construction: SOCLE_BATIMENT,
};

/** Estimation grossière — ~3,5 caractères par jeton en français. Sert aux budgets, pas à la facture. */
export function estimerJetons(texte: string): number {
  return Math.ceil(texte.length / 3.5);
}

/** Budgets en jetons, par bloc. Dépassement = test rouge, pas dérive silencieuse. */
// Le socle a grossi d'un bloc délibéré : la nature de l'avis, le cadre du
// message reçu (l'expéditeur est un tiers) et la règle du rattachement — ce
// qui a corrigé les premiers avis réels. Puis du mot du dirigeant (M23.6) :
// « dossier », et le rangement — par activité, puis par dossier. Puis d'une cinquième nature,
// l'indésirable, et de sa garde : un doute n'est pas une fraude. Chaque jeton du
// socle est payé par tous les comptes : on ne relève ce budget qu'avec un
// motif de cette taille.
export const BUDGET_PRODUIT = {
  socle: 1_600,
  parSecteur: 1_100,
  /**
   * Le socle de l'échange, ajouté au message système de l'échange seulement
   * (M10). Relevé d'un bloc délibéré (R19) : une recherche de messages n'est
   * pas une réponse — la personne d'abord, ne montrer que ce qui répond.
   * Relevé d'un second : écrire à quelqu'un — une conversation suffit, un
   * brouillon se dépose, un message ne part que sur la demande du dirigeant.
   * Relevé d'un troisième (M38.12) : la tâche de l'écran — une activité, une
   * seule action, les mots des trois cases de l'accueil.
   */
  echange: 1_050,
} as const;

export function coucheProduit(secteurs: readonly Secteur[]): string {
  const retenus = ORDRE.filter((s) => secteurs.includes(s));
  return [SOCLE_PRODUIT, ...retenus.map((s) => SOCLES[s])].join("\n\n");
}

/**
 * La couche Produit de l'ÉCHANGE (M10) : le socle commun, les socles de
 * secteur, puis le socle de l'échange — toujours dans cet ordre, pour le
 * cache. C'est le message système de chaque tour, et rien d'autre n'y entre.
 */
export function coucheProduitEchange(secteurs: readonly Secteur[]): string {
  return [coucheProduit(secteurs), SOCLE_ECHANGE].join("\n\n");
}

export { SOCLE_BATIMENT, SOCLE_ECHANGE, SOCLE_FOOD, SOCLE_PRODUIT };
