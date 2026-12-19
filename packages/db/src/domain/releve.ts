import { Prisma, TaskStatus } from "../generated/prisma/client";
import type { TenantDb, Tx } from "../tenant";
import {
  dateNue,
  instantDebutJourParis,
  jourParis,
  jourPlus,
  lundiDe,
} from "./temps";

// LE RELEVÉ QUOTIDIEN (M47.1, 04 §15) — ce que le Bilan compte, par compte et
// par jour de Paris : des nombres seuls, jamais un contenu. Le nettoyage efface
// les tâches, les sujets et les messages au bout de trente jours ; il ne touche
// pas au relevé, et c'est ce qui laisse lire six semaines d'élan et « depuis
// toujours ».
//
// QUI L'ÉCRIT :
//   · la BASE, pour les tâches et les sujets (déclencheurs `tasks_releve` et
//     `subjects_releve`) — une quinzaine de gestes créent, cochent, rouvrent,
//     retirent, fusionnent : aucun ne peut l'oublier, et aucun ne s'en occupe ;
//   · RELVO, pour ce qu'il fait (`noterAuReleve`) : lire, préparer une réponse ;
//   · le cron du matin, pour l'étoile d'une semaine finie (`jugerLesSemaines`).
//
// ⚠️ Le Bilan ne compte rien ailleurs : un chiffre qui s'affiche se lit d'ici,
// ou des tâches encore ouvertes. Rien ne se recompte depuis le journal — le
// nettoyage en emporte une part.

export type JourDeReleve = {
  /** « AAAA-MM-JJ », jour de Paris. */
  jour: string;
  tachesArrivees: number;
  tachesFaites: number;
  sujetsOuverts: number;
  sujetsTermines: number;
  messagesLus: number;
  messagesSansTache: number;
  reponsesPreparees: number;
  /** Sur un dimanche jugé : ce qui était encore en retard à la fin de la semaine. */
  retardEnFinDeSemaine: number | null;
};

const VIDE: Omit<JourDeReleve, "jour"> = {
  tachesArrivees: 0,
  tachesFaites: 0,
  sujetsOuverts: 0,
  sujetsTermines: 0,
  messagesLus: 0,
  messagesSansTache: 0,
  reponsesPreparees: 0,
  retardEnFinDeSemaine: null,
};

/** Un jour sans ligne n'a rien compté. */
export function jourVide(jour: string): JourDeReleve {
  return { jour, ...VIDE };
}

/** Ce que Relvo note de ce qu'il vient de faire. */
export type NoteDeRelvo = {
  /** Les messages REÇUS qu'il vient de lire. */
  messagesLus?: number;
  /** Parmi eux, ceux dont sa lecture n'a tiré aucune tâche. */
  messagesSansTache?: number;
  reponsesPreparees?: number;
};

/**
 * Relvo note ce qu'il vient de faire, au jour de Paris. Deux écritures qui ne
 * lèvent jamais — la ligne du jour existe ou se crée, puis s'incrémente : dans
 * une transaction, un doublon ne doit pas la faire tomber.
 */
export async function noterAuReleve(
  db: TenantDb | Tx,
  note: NoteDeRelvo,
  now: Date = new Date(),
): Promise<void> {
  const lus = Math.max(0, note.messagesLus ?? 0);
  const sansTache = Math.min(lus, Math.max(0, note.messagesSansTache ?? 0));
  const preparees = Math.max(0, note.reponsesPreparees ?? 0);
  if (lus === 0 && preparees === 0) return;
  const day = dateNue(jourParis(now));
  await db.dailyTally.createMany({
    data: [{ day }] as Prisma.DailyTallyCreateManyInput[],
    skipDuplicates: true,
  });
  await db.dailyTally.updateMany({
    where: { day },
    data: {
      messagesRead: { increment: lus },
      messagesQuiet: { increment: sansTache },
      repliesPrepared: { increment: preparees },
    },
  });
}

function lire(l: {
  day: Date;
  tasksArrived: number;
  tasksDone: number;
  subjectsOpened: number;
  subjectsFinished: number;
  messagesRead: number;
  messagesQuiet: number;
  repliesPrepared: number;
  lateAtWeekEnd: number | null;
}): JourDeReleve {
  return {
    jour: l.day.toISOString().slice(0, 10),
    tachesArrivees: l.tasksArrived,
    tachesFaites: l.tasksDone,
    sujetsOuverts: l.subjectsOpened,
    sujetsTermines: l.subjectsFinished,
    messagesLus: l.messagesRead,
    messagesSansTache: l.messagesQuiet,
    reponsesPreparees: l.repliesPrepared,
    retardEnFinDeSemaine: l.lateAtWeekEnd,
  };
}

/**
 * Le relevé entre deux jours inclus (« AAAA-MM-JJ ») : UN JOUR PAR JOUR, dans
 * l'ordre, les jours sans ligne à zéro — ce qui se trace n'a pas de trou.
 */
export async function lireLeReleve(
  db: TenantDb | Tx,
  du: string,
  au: string,
): Promise<JourDeReleve[]> {
  const lignes = await db.dailyTally.findMany({
    where: { day: { gte: dateNue(du), lte: dateNue(au) } },
  });
  const parJour = new Map(lignes.map((l) => [lire(l).jour, lire(l)]));
  const jours: JourDeReleve[] = [];
  for (let j = du; j <= au; j = jourPlus(j, 1)) {
    jours.push(parJour.get(j) ?? jourVide(j));
  }
  return jours;
}

/** Tout ce que le relevé a compté, et le premier jour où il a compté quelque chose. */
export async function totalDuReleve(db: TenantDb | Tx): Promise<{
  depuis: string | null;
  total: Omit<JourDeReleve, "jour" | "retardEnFinDeSemaine">;
}> {
  const [somme, premier] = await Promise.all([
    db.dailyTally.aggregate({
      _sum: {
        tasksArrived: true,
        tasksDone: true,
        subjectsOpened: true,
        subjectsFinished: true,
        messagesRead: true,
        messagesQuiet: true,
        repliesPrepared: true,
      },
    }),
    // Un dimanche jugé sans rien d'autre n'est pas un début.
    db.dailyTally.findFirst({
      where: {
        OR: [
          { tasksArrived: { gt: 0 } },
          { tasksDone: { gt: 0 } },
          { subjectsOpened: { gt: 0 } },
          { subjectsFinished: { gt: 0 } },
          { messagesRead: { gt: 0 } },
          { repliesPrepared: { gt: 0 } },
        ],
      },
      orderBy: { day: "asc" },
      select: { day: true },
    }),
  ]);
  const s = somme._sum;
  return {
    depuis: premier ? premier.day.toISOString().slice(0, 10) : null,
    total: {
      tachesArrivees: s.tasksArrived ?? 0,
      tachesFaites: s.tasksDone ?? 0,
      sujetsOuverts: s.subjectsOpened ?? 0,
      sujetsTermines: s.subjectsFinished ?? 0,
      messagesLus: s.messagesRead ?? 0,
      messagesSansTache: s.messagesQuiet ?? 0,
      reponsesPreparees: s.repliesPrepared ?? 0,
    },
  };
}

// ─────────────────────────────────────────────────────────────
// L'étoile d'une semaine — jugée une fois, à sa fin, et gardée
// ─────────────────────────────────────────────────────────────

/** Une semaine pas encore jugée se juge tant qu'elle a moins de quatre semaines. */
export const SEMAINES_A_JUGER = 4;

/**
 * Ce qui était ENCORE EN RETARD à la fin d'une semaine — le dimanche soir,
 * heure de Paris : les tâches datées de ce dimanche ou d'avant, déjà nées,
 * et pas encore faites. Une tâche cochée depuis l'était encore ce soir-là ;
 * une tâche retirée depuis n'a jamais compté. Se lit de ce qui existe encore :
 * c'est pour cela qu'une semaine se juge tôt, et que son jugement se garde.
 */
export async function retardALaFinDe(
  db: TenantDb | Tx,
  dimanche: string,
): Promise<number> {
  const lundiSuivant = instantDebutJourParis(jourPlus(dimanche, 1));
  return db.task.count({
    where: {
      startDate: { lte: dateNue(dimanche) },
      createdAt: { lt: lundiSuivant },
      OR: [
        { status: TaskStatus.open },
        { status: TaskStatus.done, completedAt: { gte: lundiSuivant } },
      ],
    },
  });
}

/** Les dimanches des dernières semaines FINIES, le plus récent d'abord. */
export function dimanchesFinis(aujourdhui: string, combien: number): string[] {
  const lundi = lundiDe(aujourdhui);
  return Array.from({ length: combien }, (_, i) => jourPlus(lundi, -1 - 7 * i));
}

/**
 * Juge les semaines finies qui ne le sont pas encore — le cron du matin, le
 * lundi et les jours qui suivent si un passage a manqué. Une semaine où le
 * relevé n'a rien compté ne se juge pas : elle n'aura pas d'étoile. Se rejoue
 * sans effet. Rend le nombre de semaines jugées.
 */
export async function jugerLesSemaines(
  db: TenantDb,
  now: Date = new Date(),
): Promise<number> {
  const dimanches = dimanchesFinis(jourParis(now), SEMAINES_A_JUGER);
  const plusAncien = jourPlus(dimanches[dimanches.length - 1]!, -6);
  const releve = await lireLeReleve(db, plusAncien, dimanches[0]!);
  const parJour = new Map(releve.map((j) => [j.jour, j]));
  let jugees = 0;
  for (const dimanche of dimanches) {
    if (parJour.get(dimanche)?.retardEnFinDeSemaine != null) continue;
    let faites = 0;
    for (let i = 0; i < 7; i++) {
      faites += parJour.get(jourPlus(dimanche, -i))?.tachesFaites ?? 0;
    }
    if (faites === 0) continue;
    const retard = await retardALaFinDe(db, dimanche);
    const day = dateNue(dimanche);
    await db.dailyTally.createMany({
      data: [{ day }] as Prisma.DailyTallyCreateManyInput[],
      skipDuplicates: true,
    });
    const { count } = await db.dailyTally.updateMany({
      where: { day, lateAtWeekEnd: null },
      data: { lateAtWeekEnd: retard },
    });
    jugees += count;
  }
  return jugees;
}
