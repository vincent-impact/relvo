// L'ACCUEIL EN TROIS CASES (M38.5, invariant n° 43) — ses règles, pures. Trois
// cases chiffrées, une seule liste à la fois : Aujourd'hui · À faire · En
// retard. Chaque case compte CE QUE SA LISTE MONTRE, rien d'autre : un chiffre
// au-dessus d'une liste qui n'en a pas autant ferait douter de l'application.

export type CaseDeTaches = "aujourdhui" | "afaire" | "retard";

export const CASES_DE_TACHES: { cle: CaseDeTaches; mot: string }[] = [
  { cle: "aujourdhui", mot: "Aujourd'hui" },
  { cle: "afaire", mot: "À faire" },
  { cle: "retard", mot: "En retard" },
];

/**
 * Les trois compteurs, d'après les trois listes que l'accueil montre.
 * « Aujourd'hui » compte ce qui RESTE à faire du jour : une tâche cochée reste
 * dans sa liste, barrée, mais ne se compte plus.
 */
export function compteursDesCases(listes: {
  duJour: { status: string }[];
  aFaire: unknown[];
  enRetard: unknown[];
}): Record<CaseDeTaches, number> {
  return {
    aujourdhui: restantesDe(listes.duJour),
    afaire: listes.aFaire.length,
    retard: listes.enRetard.length,
  };
}

/** Ce qu'il reste à faire d'une liste : ses tâches pas encore cochées. */
export const restantesDe = (taches: { status: string }[]) =>
  taches.filter((t) => t.status !== "done").length;

/** « 1 restante », « 8 restantes ». */
export const motDesRestantes = (n: number) =>
  `${n} restante${n > 1 ? "s" : ""}`;

/** Le salut connaît l'heure : « Bonjour » à 21 h sonne faux. */
export const salutation = (heures: number) =>
  heures >= 18 ? "Bonsoir" : "Bonjour";

/**
 * Sous une journée vide, ce qui attend ailleurs : « 12 tâches vous attendent
 * dans « À faire ». » — rien quand il n'y en a pas.
 */
export function renvoiVersAFaire(aFaire: number): string | null {
  if (aFaire <= 0) return null;
  return aFaire === 1
    ? "1 tâche vous attend dans « À faire »."
    : `${aFaire} tâches vous attendent dans « À faire ».`;
}
