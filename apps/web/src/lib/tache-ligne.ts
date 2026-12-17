import { jourParis } from "@relvo/db/temps";

// CE QUE LA LIGNE D'UNE TÂCHE ÉCRIT (M38.1, planche `V-Tache-Formes`) — deux
// règles pures, hors du composant pour se tester sans navigateur :
//
//   • l'ÉCHÉANCE, à droite de l'intitulé : l'heure d'un rendez-vous, le jour
//     d'une tâche datée ; rouge quand elle est dépassée ;
//   • l'ANCIENNETÉ, sous l'intitulé : depuis quand une tâche SANS DATE attend
//     — c'est elle qui ordonne « À faire ». Une tâche datée n'en porte pas :
//     sa date dit déjà quand.

export type EcheanceDeLigne = {
  texte: string;
  /** Une heure se lit plus fort qu'un jour. */
  genre: "heure" | "jour";
};

const jourCourt = new Intl.DateTimeFormat("fr-FR", {
  weekday: "short",
  day: "numeric",
  timeZone: "UTC",
});
const jourDuMois = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** L'écart en jours entre deux jours « AAAA-MM-JJ ». */
function ecartEnJours(de: string, a: string): number {
  return Math.round(
    (Date.parse(`${a}T00:00:00.000Z`) - Date.parse(`${de}T00:00:00.000Z`)) /
      86_400_000,
  );
}

/** Le jour d'une tâche, en un mot quand il est proche : hier, aujourd'hui, demain, « ven. 18 », sinon « 12 déc. ». */
export function motDuJour(jour: string, now: Date): string {
  const ecart = ecartEnJours(jourParis(now), jour);
  if (ecart === -1) return "hier";
  if (ecart === 0) return "aujourd'hui";
  if (ecart === 1) return "demain";
  const date = new Date(`${jour}T00:00:00.000Z`);
  return ecart > 1 && ecart < 7
    ? jourCourt.format(date)
    : jourDuMois.format(date);
}

/**
 * Ce qui s'écrit à droite de l'intitulé. `dansSonJour` : la liste est celle
 * du jour de la tâche — seule l'heure reste à dire.
 */
export function echeanceDeLigne(
  tache: { startDate: string | null; startTime: string | null },
  now: Date,
  dansSonJour = false,
): EcheanceDeLigne | null {
  if (!tache.startDate) return null;
  const aujourdhui = tache.startDate === jourParis(now);
  if (dansSonJour || aujourdhui) {
    if (tache.startTime) return { texte: tache.startTime, genre: "heure" };
    return dansSonJour ? null : { texte: "aujourd'hui", genre: "jour" };
  }
  const jour = motDuJour(tache.startDate, now);
  return {
    texte: tache.startTime ? `${jour} · ${tache.startTime}` : jour,
    genre: "jour",
  };
}

/**
 * Depuis quand une tâche attend : « 12 min », « 2 h » le jour même, « hier »,
 * puis « 4 j ». Rien pour une date illisible ou à venir.
 */
export function ancienneteDe(creeLe: string, now: Date): string | null {
  const instant = Date.parse(creeLe);
  if (Number.isNaN(instant) || instant > now.getTime()) return null;
  const jours = ecartEnJours(jourParis(new Date(instant)), jourParis(now));
  if (jours === 0) {
    const minutes = Math.floor((now.getTime() - instant) / 60_000);
    return minutes < 60
      ? `${Math.max(1, minutes)} min`
      : `${Math.floor(minutes / 60)} h`;
  }
  return jours === 1 ? "hier" : `${jours} j`;
}
