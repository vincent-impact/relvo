// LA PAGE SUJETS, L'ESPACE DE TRAVAIL (M39, planches `S-*`, `W-*`) — ses
// règles, pures. Une seule liste, que trois cases chiffrées choisissent : En
// cours · Terminés · Corbeille. Chaque case compte CE QUE SA LISTE MONTRE —
// des totaux, qui suivent ce qui restreint la liste.

export type CaseDeSujets = "encours" | "termines" | "corbeille";

export const CASES_DE_SUJETS: { cle: CaseDeSujets; mot: string }[] = [
  { cle: "encours", mot: "En cours" },
  { cle: "termines", mot: "Terminés" },
  { cle: "corbeille", mot: "Corbeille" },
];

/** Les trois listes de la page, par case. */
export type ListesDeSujets<S> = Record<CaseDeSujets, S[]>;

/** Les trois compteurs, d'après les trois listes que la page montre. */
export function compteursDesSujets<S>(
  listes: ListesDeSujets<S>,
): Record<CaseDeSujets, number> {
  return {
    encours: listes.encours.length,
    termines: listes.termines.length,
    corbeille: listes.corbeille.length,
  };
}

/**
 * La case qu'une adresse ouvre (`?statut=`) : un lien peut mener aux terminés
 * ou à la corbeille ; tout le reste ouvre « En cours ».
 */
export function caseDemandee(statut: string | null | undefined): CaseDeSujets {
  if (statut === "valide") return "termines";
  if (statut === "ferme") return "corbeille";
  return "encours";
}
