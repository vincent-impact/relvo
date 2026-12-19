// L'HEURE DE RELVO EST L'HEURE FRANÇAISE — le domicile unique de cette règle.
//
// Le produit s'adresse à des dirigeants français : « j'arrive dans 1h » à 19h
// veut dire 20h à Paris, jamais 18h à Greenwich. Le serveur, lui, tourne en UTC.
// Sans ce module, chaque `getUTCDate()` ou `toISOString()` glisse d'une ou deux
// heures — assez pour poser un rendez-vous au mauvais moment, et pour appeler
// « hier » le jour même entre minuit et deux heures du matin (PITFALLS #55).
//
// DEUX SORTES DE TEMPS, à ne jamais confondre :
//
//   · un INSTANT (`Message.receivedAt`, `Task.completedAt`) est un point sur la
//     ligne du temps, stocké en UTC. Il se COMPARE tel quel, et ne se LIT qu'à
//     travers ce module.
//   · une HEURE DE CALENDRIER (`Task.start_date`, `start_time`) est ce que le
//     dirigeant a écrit sur son agenda : « le 21 à 20:00 ». Elle est stockée NUE
//     (date et heure sans fuseau, cf. `02-modele-donnees.md`) et s'affiche telle
//     quelle. Cette heure nue est, par convention, l'heure FRANÇAISE.
//
// L'affichage respecte déjà la seconde règle (`timeZone: "UTC"` sur une valeur
// nue = la rendre inchangée). Ce module tient la première : il traduit un
// instant en calendrier français, et rien d'autre.

/** Le fuseau du produit. Une seule valeur, un seul endroit. */
export const FUSEAU = "Europe/Paris";

const FORMAT = new Intl.DateTimeFormat("fr-FR", {
  timeZone: FUSEAU,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export type CalendrierParis = {
  annee: number;
  /** 1–12, comme on le dit, pas comme `Date` le compte. */
  mois: number;
  jour: number;
  heures: number;
  minutes: number;
};

/**
 * Les composantes du calendrier français d'un instant. Passe par `Intl`, seul
 * moyen correct : l'heure d'été et d'hiver n'est pas un décalage constant, et
 * la coder à la main est le bug qu'on croit avoir évité.
 */
export function calendrierParis(at: Date): CalendrierParis {
  const p: Record<string, string> = {};
  for (const { type, value } of FORMAT.formatToParts(at)) p[type] = value;
  // `hour12: false` rend minuit « 24 » dans certaines implémentations.
  const heures = Number(p.hour) % 24;
  return {
    annee: Number(p.year),
    mois: Number(p.month),
    jour: Number(p.day),
    heures,
    minutes: Number(p.minute),
  };
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Le jour civil français d'un instant, « AAAA-MM-JJ ». */
export function jourParis(at: Date = new Date()): string {
  const c = calendrierParis(at);
  return `${c.annee}-${pad(c.mois)}-${pad(c.jour)}`;
}

/** L'heure civile française d'un instant, « HH:MM ». */
export function heureParis(at: Date = new Date()): string {
  const c = calendrierParis(at);
  return `${pad(c.heures)}:${pad(c.minutes)}`;
}

/** Un instant, en calendrier français : « 2026-09-21 19:31 ». */
export function horodatageParis(at: Date | string): string {
  const d = typeof at === "string" ? new Date(at) : at;
  return `${jourParis(d)} ${heureParis(d)}`;
}

/**
 * Le début du jour civil français, en DATE NUE — la valeur à comparer aux
 * `@db.Date` du modèle (`Task.start_date`), qui sont elles-mêmes nues. Ce n'est
 * donc PAS l'instant de minuit à Paris, et ça ne doit pas l'être : comparer une
 * date nue à un instant réel décale la frontière du jour d'une ou deux heures.
 */
export function debutDuJourParis(at: Date = new Date()): Date {
  const c = calendrierParis(at);
  return new Date(Date.UTC(c.annee, c.mois - 1, c.jour));
}

/**
 * L'INSTANT de minuit à Paris au début d'un jour civil français — ce qu'il
 * faut pour comparer à un horodatage réel (`Message.received_at`) : « reçu
 * aujourd'hui » commence à minuit heure française, pas à minuit UTC.
 */
export function instantDebutJourParis(jour: string): Date {
  const repere = new Date(`${jour}T00:00:00.000Z`);
  const c = calendrierParis(repere);
  // À minuit UTC, Paris est déjà dans la journée (une ou deux heures) : on
  // recule d'autant pour retomber sur minuit français.
  const avance = (c.heures * 60 + c.minutes) * 60_000;
  return new Date(repere.getTime() - avance);
}

/** La dernière milliseconde d'un jour civil français. */
export function instantFinJourParis(jour: string): Date {
  const lendemain = new Date(`${jour}T00:00:00.000Z`);
  lendemain.setUTCDate(lendemain.getUTCDate() + 1);
  const j = `${lendemain.getUTCFullYear()}-${pad(lendemain.getUTCMonth() + 1)}-${pad(lendemain.getUTCDate())}`;
  return new Date(instantDebutJourParis(j).getTime() - 1);
}

/** Une date nue (`AAAA-MM-JJ`) → la valeur stockée pour ce jour de calendrier. */
export function dateNue(jour: string): Date {
  return new Date(`${jour}T00:00:00.000Z`);
}

/** Un jour (`AAAA-MM-JJ`) décalé de `n` jours — du calendrier pur, sans fuseau. */
export function jourPlus(jour: string, n: number): string {
  const d = dateNue(jour);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Le lundi de la semaine d'un jour : une semaine va du lundi au dimanche. */
export function lundiDe(jour: string): string {
  return jourPlus(jour, -((dateNue(jour).getUTCDay() + 6) % 7));
}

/** Le jour civil français décalé de `jours`, en date nue. */
export function jourDecale(at: Date, jours: number): Date {
  const d = debutDuJourParis(at);
  d.setUTCDate(d.getUTCDate() + jours);
  return d;
}

/**
 * Le dimanche qui clôt la semaine civile française d'un instant, en date nue —
 * « cette semaine » va d'aujourd'hui à ce dimanche inclus, pas sept jours
 * glissants. Un dimanche rend le jour même.
 */
export function dimancheParis(at: Date = new Date()): Date {
  const d = debutDuJourParis(at);
  return jourDecale(at, (7 - d.getUTCDay()) % 7);
}

/**
 * L'INSTANT RÉEL du minuit parisien qui ouvre le mois civil d'un instant —
 * à comparer à un `createdAt`, pas à une date nue. On part du minuit UTC du
 * 1er et on retranche ce que Paris a d'avance à cet instant (une heure en
 * hiver, deux en été) ; `Intl` tranche l'heure d'été, pas nous.
 */
export function debutDuMoisParis(at: Date = new Date()): Date {
  const c = calendrierParis(at);
  const candidat = new Date(Date.UTC(c.annee, c.mois - 1, 1));
  const p = calendrierParis(candidat);
  const avance = (p.heures * 60 + p.minutes) * 60_000;
  return new Date(candidat.getTime() - avance);
}
