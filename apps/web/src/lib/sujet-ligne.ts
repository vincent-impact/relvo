import { calendrierParis, jourParis } from "@relvo/db/temps";

// LA LIGNE D'UN SUJET (M39.4, planche `S-Formes`) — ses règles, pures : les
// états qu'elle montre à droite, et ce qu'elle dit de ses dates. Le composant
// (`shared/subject-row.tsx`) ne fait que les rendre.

/** Un état de la ligne : ce qui presse, ce qui est neuf, ce qu'on attend, ce qui se termine. */
export type EtatDeSujet = "urgent" | "a-terminer" | "attente" | "nouveau";

/** Le mot de chaque état, tel que la ligne l'écrit. */
export const MOT_ETAT_DE_SUJET: Record<EtatDeSujet, string> = {
  urgent: "Urgent",
  "a-terminer": "À terminer ?",
  attente: "En attente",
  nouveau: "Nouveau",
};

/** Deux étiquettes au plus : au-delà, la ligne n'est plus une ligne. */
export const ETATS_VISIBLES = 2;

/**
 * Les états d'un sujet EN COURS, dans l'ordre où ils pèsent : urgent, puis
 * « À terminer ? » (tout est fait, Relvo propose de terminer), puis ce qu'on
 * attend d'un tiers, puis « Nouveau ». Un sujet terminé ou à la corbeille n'en
 * montre aucun : il dit sa date.
 */
export function etatsDeLigne(sujet: {
  urgent: boolean;
  isNew: boolean;
  waitingForReply: boolean;
  resolutionSuggested: boolean;
}): EtatDeSujet[] {
  const etats: EtatDeSujet[] = [];
  if (sujet.urgent) etats.push("urgent");
  if (sujet.resolutionSuggested) etats.push("a-terminer");
  if (sujet.waitingForReply) etats.push("attente");
  if (sujet.isNew) etats.push("nouveau");
  return etats.slice(0, ETATS_VISIBLES);
}

const jourDuMois = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const jourDeLAnnee = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** « 2 déc. », et l'année quand ce n'est pas celle d'aujourd'hui. */
function leJour(jour: string, now: Date): string {
  const date = new Date(`${jour}T00:00:00.000Z`);
  return jour.slice(0, 4) === jourParis(now).slice(0, 4)
    ? jourDuMois.format(date)
    : jourDeLAnnee.format(date);
}

const ecartEnJours = (de: string, a: string) =>
  Math.round(
    (Date.parse(`${a}T00:00:00.000Z`) - Date.parse(`${de}T00:00:00.000Z`)) /
      86_400_000,
  );

/**
 * Depuis quand un sujet est ouvert : « depuis ce matin », « depuis
 * aujourd'hui », « depuis hier », puis « depuis le 2 déc. ». Rien pour une date
 * illisible.
 */
export function ouvertDepuis(ouvertLe: string, now: Date): string | null {
  const instant = Date.parse(ouvertLe);
  if (Number.isNaN(instant)) return null;
  const jour = jourParis(new Date(instant));
  const ecart = ecartEnJours(jour, jourParis(now));
  if (ecart <= 0) {
    return calendrierParis(new Date(instant)).heures < 12
      ? "depuis ce matin"
      : "depuis aujourd'hui";
  }
  return ecart === 1 ? "depuis hier" : `depuis le ${leJour(jour, now)}`;
}

/**
 * Ce que la fiche dit du temps d'un sujet (M40.1) : « depuis le 2 déc. » tant
 * qu'il n'est pas terminé — en cours comme à la corbeille, où c'est sa date
 * d'effacement qui compte, dite ailleurs — ; terminé, sa durée : « du 24 nov.
 * au 12 déc. », ou « le 12 déc. » quand il s'est ouvert et terminé le même jour.
 */
export function periodeDuSujet(
  sujet: { status: string; openedAt: string; closedAt: string | null },
  now: Date,
): string | null {
  const ouvert = Date.parse(sujet.openedAt);
  if (Number.isNaN(ouvert)) return null;
  const ferme = sujet.closedAt ? Date.parse(sujet.closedAt) : Number.NaN;
  if (sujet.status !== "validated" || Number.isNaN(ferme)) {
    return ouvertDepuis(sujet.openedAt, now);
  }
  const debut = jourParis(new Date(ouvert));
  const fin = jourParis(new Date(ferme));
  return debut === fin
    ? `le ${leJour(fin, now)}`
    : `du ${leJour(debut, now)} au ${leJour(fin, now)}`;
}

/** « terminé le 12 déc. » — rien sans date. */
export function termineLe(fermeLe: string | null, now: Date): string | null {
  const instant = fermeLe ? Date.parse(fermeLe) : Number.NaN;
  if (Number.isNaN(instant)) return null;
  return `terminé le ${leJour(jourParis(new Date(instant)), now)}`;
}

/**
 * Ce qu'il reste à un sujet de la corbeille : « effacé dans 3 j ». Le dernier
 * jour, et quand l'heure est passée, c'est le prochain passage du matin qui
 * l'emporte : « effacé demain ».
 */
export function effaceDans(effaceLe: string | null, now: Date): string | null {
  const jours = joursAvantEffacement(effaceLe, now);
  if (jours === null) return null;
  return jours <= 1 ? "effacé demain" : `effacé dans ${jours} j`;
}

/** Les jours qu'il reste à un sujet de la corbeille — un seul calcul, pour sa ligne et sa fiche. */
export function joursAvantEffacement(
  effaceLe: string | null,
  now: Date,
): number | null {
  const instant = effaceLe ? Date.parse(effaceLe) : Number.NaN;
  if (Number.isNaN(instant)) return null;
  return Math.ceil((instant - now.getTime()) / 86_400_000);
}

/** La part des tâches faites, pour la barre : de 0 à 100. */
export function partFaite(faites: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((Math.min(faites, total) / total) * 100);
}
