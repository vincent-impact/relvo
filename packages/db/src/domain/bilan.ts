import { TaskStatus } from "../generated/prisma/client";
import type { TenantDb, Tx } from "../tenant";
import { lireLeReleve } from "./releve";
import { debutDuJourParis, jourDecale, jourParis, lundiDe } from "./temps";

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
