// L'ACCUEIL EN TROIS CASES (M38.5, invariant n° 43) — ses règles, pures. Trois
// cases chiffrées, une seule liste à la fois : Aujourd'hui · À faire · En
// retard. Chaque case compte CE QUE SA LISTE MONTRE, rien d'autre : un chiffre
// au-dessus d'une liste qui n'en a pas autant ferait douter de l'application.

import { grilleDuMois, moisDe } from "@/lib/tache-date";

export type CaseDeTaches = "aujourdhui" | "afaire" | "retard";

export const CASES_DE_TACHES: { cle: CaseDeTaches; mot: string }[] = [
  { cle: "aujourdhui", mot: "Aujourd'hui" },
  { cle: "afaire", mot: "À faire" },
  { cle: "retard", mot: "En retard" },
];

/** Le mot d'une case — celui que l'écran, la notification et l'échange disent. */
export const motDeLaCase = (cle: CaseDeTaches) =>
  CASES_DE_TACHES.find((c) => c.cle === cle)!.mot;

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

/**
 * LA PREMIÈRE OUVERTURE (M38.11, M46.11 ; planches `V-Premiere`,
 * `B-Plus-Tard`) : aucune messagerie n'est reliée et rien n'est à faire — les
 * cases sont à zéro, et à la place des listes une carte dit par où commencer.
 * Dès qu'une tâche existe, ou qu'une boîte ou WhatsApp est relié, l'accueil
 * est la page des tâches, telle quelle.
 */
export function premiereOuverture(e: {
  /** Une boîte e-mail ou WhatsApp est relié. */
  relie: boolean;
  /** Les tâches que l'accueil a chargées, toutes listes confondues. */
  taches: number;
}): boolean {
  return !e.relie && e.taches === 0;
}

export const MOTS_DE_LA_PREMIERE_BOITE = {
  titre: "Reliez votre première boîte",
  texte: "Relvo lit vos messages et vous dit ce que vous avez à faire.",
  boite: "Relier une boîte e-mail",
  whatsapp: "Relier WhatsApp",
  /** Ce que le dessin montre : deux messages, et les tâches que Relvo en tire. */
  dessin: {
    messages: [
      { de: "Atelier Lumen", quoi: "Le devis de l’enseigne", par: "boite" },
      { de: "Chloé Martin", quoi: "Je commence lundi ?", par: "whatsapp" },
    ],
    taches: [
      { quoi: "Valider le devis de l’enseigne", quand: "ven." },
      { quoi: "Répondre à Chloé", quand: "auj." },
    ],
  },
} as const;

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

// ── « À faire » et « En retard » (M38.7) ─────────────────────────────────────

/** Ce qu'une longue liste montre d'abord ; le reste se déplie d'un toucher. */
export const LISTE_VISIBLE = 30;

/** Les premières tâches d'une liste, et combien attendent derrière. */
export function repliDe<T>(
  taches: T[],
  toutes: boolean,
): { visibles: T[]; autres: number } {
  const visibles = toutes ? taches : taches.slice(0, LISTE_VISIBLE);
  return { visibles, autres: taches.length - visibles.length };
}

/** « 1 autre tâche… », « 17 autres tâches… ». */
export const motDesAutres = (n: number) =>
  `${n} autre${n > 1 ? "s" : ""} tâche${n > 1 ? "s" : ""}…`;

// ── Le calendrier sous « Aujourd'hui » (M38.6, invariant n° 44) ──────────────
// Une semaine à faire glisser, ou un mois. Un jour est « AAAA-MM-JJ », un mois
// « AAAA-MM », lus en UTC : des jours de calendrier, pas des instants.

/** Le jour d'après, ou d'avant, à `n` jours. */
export function jourPlus(jour: string, n: number): string {
  const d = new Date(`${jour}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Les sept jours de la semaine d'un jour, du lundi au dimanche. */
export function semaineDe(jour: string): string[] {
  const d = new Date(`${jour}T00:00:00.000Z`);
  const lundi = jourPlus(jour, -((d.getUTCDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => jourPlus(lundi, i));
}

/**
 * Ce que l'accueil charge pour un mois : ses semaines entières, et une semaine
 * de plus de chaque côté — la semaine voisine a déjà ses points quand on la
 * fait glisser.
 */
export function fenetreDuMois(mois: string): { du: string; au: string } {
  const grille = grilleDuMois(mois);
  return {
    du: jourPlus(grille[0]!.jour, -7),
    au: jourPlus(grille[grille.length - 1]!.jour, 7),
  };
}

/** Le mois que l'adresse demande (`?m=AAAA-MM`), sinon celui d'aujourd'hui. */
export function moisDemande(
  demande: string | undefined,
  aujourdhui: string,
): string {
  if (demande && /^\d{4}-(0[1-9]|1[0-2])$/.test(demande)) return demande;
  return moisDe(aujourdhui);
}

/** L'adresse d'un mois : le mois d'aujourd'hui n'en porte pas. */
export const adresseDuMois = (mois: string, aujourdhui: string) =>
  mois === moisDe(aujourdhui) ? "/" : `/?m=${mois}`;

/** Le jour choisi en arrivant sur un mois : aujourd'hui s'il y est, sinon le premier. */
export const jourAuDepart = (mois: string, aujourdhui: string) =>
  moisDe(aujourdhui) === mois ? aujourdhui : `${mois}-01`;

/** Le point d'un jour : rouge quand ce qui reste est passé, violet sinon. */
export type ChargeDuJour = "retard" | "prevu" | null;

export function chargeDuJour(
  taches: { status: string }[] | undefined,
  jour: string,
  aujourdhui: string,
): ChargeDuJour {
  if (!taches || restantesDe(taches) === 0) return null;
  return jour < aujourdhui ? "retard" : "prevu";
}

/**
 * Ce qu'un lecteur d'écran dit d'un jour : « Lundi 14, 1 tâche en retard »,
 * « Mardi 15, aujourd'hui », « Vendredi 18, 1 tâche, sélectionné ».
 */
export function libelleDuJour(
  jour: string,
  etat: { aujourdhui: string; choisi: string; restantes: number },
): string {
  const d = new Date(`${jour}T00:00:00.000Z`);
  const nom = d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  const mots = [nom.charAt(0).toUpperCase() + nom.slice(1)];
  if (jour === etat.aujourdhui) mots.push("aujourd'hui");
  if (etat.restantes > 0) {
    const n = etat.restantes;
    mots.push(
      `${n} tâche${n > 1 ? "s" : ""}${jour < etat.aujourdhui ? " en retard" : ""}`,
    );
  } else if (jour !== etat.aujourdhui) mots.push("aucune tâche");
  if (jour === etat.choisi && jour !== etat.aujourdhui)
    mots.push("sélectionné");
  return mots.join(", ");
}

// ── Glisser une tâche sur un jour (M38.9) ────────────────────────────────────
// Depuis la liste d'un jour, le geste DÉPLACE ; depuis « À faire », il DATE.

export type GesteDuGlisser = "deplacer" | "dater";

/** « jeudi 17 », « vendredi 1er » : un jour, dit dans une phrase. */
export function jourDit(jour: string): string {
  const d = new Date(`${jour}T00:00:00.000Z`);
  const nom = d.toLocaleDateString("fr-FR", {
    weekday: "long",
    timeZone: "UTC",
  });
  const n = d.getUTCDate();
  return `${nom} ${n === 1 ? "1er" : n}`;
}

/** Ce que la consigne dit pendant le geste : où ira la tâche si on la lâche. */
export function consigneDuGlisser(
  geste: GesteDuGlisser,
  vers: string | null,
): string {
  const verbe = geste === "dater" ? "dater" : "déplacer";
  return vers
    ? `Relâchez pour ${verbe} au ${jourDit(vers)}`
    : `Glissez sur un jour pour ${verbe}`;
}

/** Ce que le bandeau dit ensuite : « Tâche déplacée au jeudi 17 ». */
export const bandeauDuGlisser = (geste: GesteDuGlisser, vers: string) =>
  `Tâche ${geste === "dater" ? "datée" : "déplacée"} au ${jourDit(vers)}`;

/**
 * Une tâche passe d'un jour à un autre, dans ce que l'accueil a chargé. Elle
 * prend sa place à son heure ; « en retard » suit sa nouvelle date — vers
 * aujourd'hui ou plus tard la marque tombe, vers le passé elle revient.
 */
export function deplacerDansLesJours<
  T extends { id: string; startTime?: string | null; overdue?: boolean },
>(
  parJour: Record<string, T[]>,
  tache: T,
  trajet: { de: string; vers: string; aujourdhui: string },
): Record<string, T[]> {
  const suivant = { ...parJour };
  suivant[trajet.de] = (suivant[trajet.de] ?? []).filter(
    (t) => t.id !== tache.id,
  );
  suivant[trajet.vers] = [
    ...(suivant[trajet.vers] ?? []).filter((t) => t.id !== tache.id),
    { ...tache, overdue: trajet.vers < trajet.aujourdhui },
  ].sort((a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""));
  return suivant;
}
