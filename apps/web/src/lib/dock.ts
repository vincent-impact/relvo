// Le dock (conception/design-system/03-patterns.md, « Le dock ») : ses cinq
// places, dans l'ordre, et ce qui décide du libellé d'un onglet. Pur : la barre
// (`layout/bottom-tab-bar`) le rend, un test le tient.

export type PlaceDuDock = {
  href: string;
  /** Le libellé écrit en entier — c'est aussi le nom dit au lecteur d'écran. */
  label: string;
  /** Le repli, quand le libellé entier ne tient plus dans sa colonne. */
  court?: string;
  /** Les adresses qui ouvrent cet onglet, sous-pages comprises. */
  ouvre: (chemin: string) => boolean;
};

const commencePar =
  (...prefixes: string[]) =>
  (chemin: string) =>
    prefixes.some((p) => chemin === p || chemin.startsWith(`${p}/`));

/** À gauche du bouton central. */
export const DOCK_GAUCHE: PlaceDuDock[] = [
  { href: "/", label: "Accueil", ouvre: (c) => c === "/" },
  { href: "/fil", label: "Sujets", ouvre: commencePar("/fil", "/sujets") },
];

/** À droite du bouton central. */
export const DOCK_DROITE: PlaceDuDock[] = [
  {
    href: "/conversations",
    label: "Conversations",
    court: "Conv.",
    ouvre: commencePar("/conversations"),
  },
  {
    href: "/parametres",
    label: "Paramètres",
    court: "Params.",
    // Tout ce qui se règle : la page Paramètres, et les pages qu'elle ouvre.
    ouvre: commencePar(
      "/parametres",
      "/profil",
      "/assistant",
      "/activites",
      "/contacts",
      "/bilan",
      // La page des parcours ; un parcours, lui, n'a pas de dock.
      "/parcours",
    ),
  },
];

/**
 * Les colonnes du dock, en miroir autour du bouton central : les deux mots
 * longs (« Sujets » côté gauche fait pendant à « Conversations ») ont la
 * colonne large. Des parts, pas des pixels : le dock suit la largeur du
 * téléphone, les proportions restent celles de la planche.
 */
export const DOCK_COLONNES = [63, 78, 64, 78, 63] as const;

/**
 * Le libellé qu'un onglet affiche. En entier tant qu'il tient ; dès qu'UN
 * libellé déborde de sa colonne — un téléphone étroit, ou réglé en grands
 * caractères —, les onglets qui ont un repli le prennent tous ensemble : deux
 * abréviations côte à côte se lisent, un mot coupé non.
 */
export function libelleAffiche(place: PlaceDuDock, deborde: boolean): string {
  return deborde && place.court ? place.court : place.label;
}
