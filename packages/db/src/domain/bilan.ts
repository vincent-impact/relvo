import { TaskStatus } from "../generated/prisma/client";
import type { TenantDb, Tx } from "../tenant";
import { lireLeReleve, totalDuReleve, type JourDeReleve } from "./releve";
import {
  dateNue,
  debutDuJourParis,
  jourDecale,
  jourParis,
  jourPlus,
  lundiDe,
} from "./temps";

// LE BILAN (M47, 04 §15) — où en est le dirigeant, et ce que Relvo a fait pour
// lui. Deux familles de chiffres, jamais mêlées (invariant n° 37) ; aucune
// liste de sujets, aucun temps gagné.
//
// CHAQUE MESURE est une règle pure, et une lecture qui la nourrit : le relevé
// quotidien (`releve.ts`) pour ce qui s'est passé, les tâches pour ce qui est
// encore ouvert. Rien ne se recompte depuis le journal. Le Bilan, l'accueil et
// le backoffice lisent ces fonctions — aucun n'a de compteur à lui.
//
// ⚠️ Un écran n'affiche pas un chiffre non testé : chaque mesure a son test
// d'intégration, qui fabrique la matière et relit le chiffre (`bilan.test.ts`).

// ─────────────────────────────────────────────────────────────
// L'efficacité — le travail achevé (M47.2)
// ─────────────────────────────────────────────────────────────

export type Efficacite = {
  /** Cochées depuis lundi. */
  faites: number;
  /** Les faites, et ce qui reste à faire jusqu'à maintenant. */
  total: number;
  /** La part faite, en pour cent ; nulle quand rien n'était à faire. */
  part: number | null;
  /** Datées plus tard : elles ne comptent pas, et se disent à part. */
  plusTard: number;
  /** Elles sont toutes pour demain. */
  plusTardDemain: boolean;
};

/**
 * La règle : ce qui est fait depuis lundi, sur ce qui était à faire JUSQU'À
 * MAINTENANT — les faites, et ce qui reste en retard, du jour, ou sans date.
 * Une tâche datée plus tard ne pèse pas.
 */
export function efficacite(matiere: {
  faites: number;
  /** Ouvertes : en retard, du jour, ou sans date. */
  restantes: number;
  plusTard: number;
  /** Parmi celles de plus tard, celles de demain. */
  demain: number;
}): Efficacite {
  const total = matiere.faites + matiere.restantes;
  return {
    faites: matiere.faites,
    total,
    part: total > 0 ? Math.round((matiere.faites / total) * 100) : null,
    plusTard: matiere.plusTard,
    plusTardDemain: matiere.plusTard > 0 && matiere.demain === matiere.plusTard,
  };
}

/**
 * L'efficacité de la semaine en cours. C'est le chiffre de « Cette semaine »
 * sur l'accueil : ce qui reste se compte comme ses trois listes — En retard,
 * Aujourd'hui, À faire.
 */
export async function efficaciteDeLaSemaine(
  db: TenantDb | Tx,
  now: Date = new Date(),
): Promise<Efficacite> {
  const aujourdhui = jourParis(now);
  const jour = debutDuJourParis(now);
  const demain = jourDecale(now, 1);
  const [semaine, restantes, plusTard, pourDemain] = await Promise.all([
    lireLeReleve(db, lundiDe(aujourdhui), aujourdhui),
    db.task.count({
      where: {
        status: TaskStatus.open,
        OR: [{ startDate: null }, { startDate: { lte: jour } }],
      },
    }),
    db.task.count({
      where: { status: TaskStatus.open, startDate: { gt: jour } },
    }),
    db.task.count({ where: { status: TaskStatus.open, startDate: demain } }),
  ]);
  return efficacite({
    faites: semaine.reduce((n, j) => n + j.tachesFaites, 0),
    restantes,
    plusTard,
    demain: pourDemain,
  });
}

// ─────────────────────────────────────────────────────────────
// La performance — le rythme, face à sa propre moyenne (M47.3)
// ─────────────────────────────────────────────────────────────

/** Le rythme se lit sur les sept derniers jours, aujourd'hui compris. */
export const RYTHME_JOURS = 7;
/** L'habitude, sur les six semaines qui les précèdent. */
export const HABITUDE_JOURS = 42;
/** Avant deux semaines de relevé, il n'y a pas d'habitude à quoi se comparer. */
export const ANCIENNETE_MIN_JOURS = 14;

export type Performance = {
  /** Tâches faites par jour, ces sept derniers jours. */
  rythme: number;
  /** Tâches faites par jour, d'habitude. */
  habitude: number;
  /** L'écart, en pour cent de l'habitude. */
  ecart: number;
};

/** Le nombre de jours de `du` à `au`, les deux compris. */
const joursEntre = (du: string, au: string) =>
  Math.round((dateNue(au).getTime() - dateNue(du).getTime()) / 86_400_000) + 1;

/** Le compte a-t-il assez de relevé pour qu'on parle d'habitude ? */
export function assezDeReleve(
  depuis: string | null,
  aujourdhui: string,
): depuis is string {
  return (
    depuis !== null && depuis <= jourPlus(aujourdhui, -ANCIENNETE_MIN_JOURS)
  );
}

/**
 * La règle : les tâches faites par jour sur les sept derniers jours, face à
 * celles des six semaines d'avant — tous les jours comptés, et un compte plus
 * jeune se compare à ce qu'il a. Rien tant que le relevé a moins de deux
 * semaines, ou que l'habitude est vide : on ne dit pas un écart sur rien.
 */
export function rythmeFaceALHabitude(
  releve: JourDeReleve[],
  aujourdhui: string,
  depuis: string | null,
): Performance | null {
  if (!assezDeReleve(depuis, aujourdhui)) return null;
  const debutDuRythme = jourPlus(aujourdhui, -(RYTHME_JOURS - 1));
  const finDeLHabitude = jourPlus(debutDuRythme, -1);
  const plusLoin = jourPlus(finDeLHabitude, -(HABITUDE_JOURS - 1));
  const debutDeLHabitude = depuis > plusLoin ? depuis : plusLoin;
  const faites = (du: string, au: string) =>
    releve
      .filter((j) => j.jour >= du && j.jour <= au)
      .reduce((n, j) => n + j.tachesFaites, 0);
  const habitude =
    faites(debutDeLHabitude, finDeLHabitude) /
    joursEntre(debutDeLHabitude, finDeLHabitude);
  if (habitude === 0) return null;
  const rythme = faites(debutDuRythme, aujourdhui) / RYTHME_JOURS;
  return {
    rythme,
    habitude,
    ecart: Math.round((rythme / habitude - 1) * 100),
  };
}

/** Le premier jour du relevé qu'une mesure du Bilan peut demander. */
export const debutDuBilan = (aujourdhui: string) =>
  jourPlus(aujourdhui, -(RYTHME_JOURS + HABITUDE_JOURS - 1));

/** La performance d'un compte, maintenant. */
export async function performanceDuCompte(
  db: TenantDb | Tx,
  now: Date = new Date(),
): Promise<Performance | null> {
  const aujourdhui = jourParis(now);
  const [releve, { depuis }] = await Promise.all([
    lireLeReleve(db, debutDuBilan(aujourdhui), aujourdhui),
    totalDuReleve(db),
  ]);
  return rythmeFaceALHabitude(releve, aujourdhui, depuis);
}
