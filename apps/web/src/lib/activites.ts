// LA PALETTE DES ACTIVITÉS, côté rendu (M36.11). La couleur est à l'activité,
// et tout ce qui s'y range la porte : le point d'une tâche, la tranche d'un
// sujet, la puce d'une conversation. Un dossier n'a pas de couleur.
//
// Les CLÉS sont celles que le domaine stocke (`COULEURS_ACTIVITE`, dans
// `@relvo/db`) ; les TEINTES vivent dans `globals.css` (`--activite-<nom>`), où
// elles portent leur nom du design system. `test/activites-couleurs.test.ts`
// tient les trois alignés : une clé du domaine sans teinte, ou une teinte sans
// clé, casse le test.
//
// ⚠️ Une couleur d'activité est un aplat, un liseré, un point, une icône —
// JAMAIS un texte : aucune ne tient 4,5:1 sur le fond (`01-tokens.md`).

/** La page Activités — l'espace de construction (M45), ouvert depuis Paramètres. */
export const ACTIVITES = "/activites";

export const COULEURS_ACTIVITE_CSS = {
  teal: "var(--activite-sarcelle)",
  blue: "var(--activite-bleu)",
  ochre: "var(--activite-ocre)",
  pink: "var(--activite-rose)",
  slate: "var(--activite-ardoise)",
  brown: "var(--activite-brun)",
  cyan: "var(--activite-cyan)",
  olive: "var(--activite-olive)",
  orange: "var(--activite-orange)",
  coral: "var(--activite-corail)",
  rust: "var(--activite-rouille)",
  wine: "var(--activite-bordeaux)",
  plum: "var(--activite-prune)",
  navy: "var(--activite-marine)",
  forest: "var(--activite-sapin)",
  sand: "var(--activite-sable)",
} as const;

export type CleCouleurActivite = keyof typeof COULEURS_ACTIVITE_CSS;

/** Le nom de chaque couleur — pour qui ne la voit pas, là où on la choisit. */
export const NOMS_DES_COULEURS_D_ACTIVITE: Record<CleCouleurActivite, string> =
  {
    teal: "Vert d’eau",
    blue: "Bleu",
    ochre: "Ocre",
    pink: "Rose",
    slate: "Ardoise",
    brown: "Brun",
    cyan: "Cyan",
    olive: "Olive",
    orange: "Orange",
    coral: "Corail",
    rust: "Rouille",
    wine: "Bordeaux",
    plum: "Prune",
    navy: "Bleu marine",
    forest: "Vert sapin",
    sand: "Sable",
  };

/**
 * LES COULEURS QUI NE SE PRENNENT PAS : celles que portent les autres
 * activités du compte — deux activités ne se confondent pas. Celle qu'on a
 * déjà reste à soi ; et la palette épuisée, plus rien n'est retenu : on ne
 * laisse pas un compte sans couleur à choisir.
 */
export function couleursPrises(
  autres: readonly string[],
  laSienne?: string | null,
): ReadonlySet<string> {
  const palette = Object.keys(COULEURS_ACTIVITE_CSS);
  const prises = new Set(autres.filter((c) => palette.includes(c)));
  if (palette.every((c) => prises.has(c))) return new Set();
  if (laSienne) prises.delete(laSienne);
  return prises;
}

/**
 * Ce qui marque, dans ce que le domaine projette, la clé de couleur d'une
 * ACTIVITÉ (`PREFIXE_COULEUR_ACTIVITE`, `@relvo/db`). Les deux palettes ont des
 * clés communes — « pink », « blue », « teal » — et pas les mêmes teintes.
 */
export const PREFIXE_COULEUR_ACTIVITE = "activite:";

/** La couleur d'une activité, depuis sa clé ; `null` si la clé n'est pas de la palette. */
export function couleurActivite(key?: string | null): string | null {
  return key && Object.hasOwn(COULEURS_ACTIVITE_CSS, key)
    ? COULEURS_ACTIVITE_CSS[key as CleCouleurActivite]
    : null;
}

/** Cette couleur CSS est-elle celle d'une activité ? */
export function estCouleurDActivite(couleur: string): boolean {
  return couleur.startsWith("var(--activite-");
}
