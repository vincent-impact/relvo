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

// ── Les pastilles d'activité (M39.2) ─────────────────────────────────────────

/** Une activité, telle que la page la montre : son nom et la clé de sa couleur. */
export type ActiviteDeSujets = { id: string; name: string; color: string };

/**
 * Les pastilles ne se montrent qu'à partir de deux activités : avec une
 * seule, il n'y a rien à choisir, et la page n'en parle pas.
 */
export const pastillesVisibles = (activites: readonly unknown[]) =>
  activites.length > 1;

/**
 * L'activité regardée, d'après l'adresse (`?activite=`) : une activité du
 * compte, ou « Toutes » (`null`) — aussi quand l'adresse en nomme une qui
 * n'existe plus, ou qu'il n'y a pas de pastilles.
 */
export function activiteRegardee(
  demandee: string | null | undefined,
  activites: readonly ActiviteDeSujets[],
): string | null {
  if (!pastillesVisibles(activites)) return null;
  return activites.some((a) => a.id === demandee) ? demandee! : null;
}

/** Les sujets d'une activité ; « Toutes » les garde tous. */
export function deLActivite<S extends { activityId?: string | null }>(
  sujets: readonly S[],
  activite: string | null,
): S[] {
  return activite
    ? sujets.filter((s) => s.activityId === activite)
    : [...sujets];
}

/** L'adresse de la page, pour ce qu'on y regarde — rien d'écrit pour ce qui est par défaut. */
export function adresseDesSujets(regard: {
  ouverte: CaseDeSujets;
  activite: string | null;
}): string {
  const q = new URLSearchParams();
  if (regard.activite) q.set("activite", regard.activite);
  if (regard.ouverte === "termines") q.set("statut", "valide");
  if (regard.ouverte === "corbeille") q.set("statut", "ferme");
  const s = q.toString();
  return s ? `/fil?${s}` : "/fil";
}
