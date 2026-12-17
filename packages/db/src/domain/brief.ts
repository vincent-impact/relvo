import { cleDeLaQuestion } from "./echanges-relvo";
import { debutDuJourParis } from "./temps";
import { loadFolderTree, presentationDe } from "./folders";
import {
  Actor,
  ConversationStatus,
  QuestionStatus,
  SubjectStatus,
  TaskKind,
  TaskStatus,
} from "../generated/prisma/enums";
import type { TenantDb } from "../tenant";
import { countUnsortedConversations } from "./conversations";
import { EVENT_TYPES } from "./events";

// Le brief — UN CALCUL, JAMAIS UNE GÉNÉRATION. Tout se compte dans le journal
// ou se déduit de règles écrites ici ; le modèle ne travaille qu'une fois
// l'échange ouvert.
//
// ⚠️ L'accueil est la page des tâches (M38.5, invariant n° 43) : il ne lit plus
// rien d'ici. Seuls les compteurs du matin (`getMorningCounters`) ont un
// lecteur, la notification. Les dernières nouvelles, l'activité sur sept jours,
// les suggestions, les sujets en attente et le dernier passage sur l'accueil
// n'en ont plus : leur sort se décide avec le dirigeant (épique M38, écarts).

/** Ce que Relvo a fait depuis le dernier passage — compté dans le journal. */
export type BriefNews = {
  /** Borne basse du comptage : le dernier passage sur l'accueil, ou null (jamais vu). */
  since: Date | null;
  messagesRead: number;
  subjectsOpened: number;
  tasksProposed: number;
  draftsPrepared: number;
  conversationsMuted: number;
};

/** Le flux de l'utilisateur sur sept jours — trois chiffres de l'accueil (invariant 37 : un flux, jamais mêlé au cumulatif). */
export type BriefActivity = {
  messagesReceived: number;
  subjectsClosed: number;
  tasksDone: number;
};

/**
 * Une suggestion des dernières nouvelles : une phrase qui ouvre l'échange avec
 * elle comme premier tour (05 §11.12). `kind: "question"` = une question de
 * Relvo en attente, qui passe toujours en premier.
 */
export type BriefSuggestion = {
  /** `lecture` : Relvo lit encore le courrier — la ligne ouvre l'échange sans premier tour. */
  kind: "question" | "rule" | "lecture";
  text: string;
  /** Identifiant de la RelvoQuestion, pour une suggestion de nature question. */
  questionId?: string;
  /** La clé de l'échange de Relvo qui porte la question : la ligne y mène. */
  echange?: string;
};

/** Un sujet qui attend l'utilisateur : une réponse à donner ou une décision à prendre. */
export type AwaitingSubject = {
  id: string;
  reference: string;
  title: string;
  urgent: boolean;
  /** Ce que le sujet attend : la nature de la tâche ouverte la plus pressante. */
  awaiting: "reply" | "decision";
  /** Échéance de cette tâche (date UTC), ou null. */
  dueDate: Date | null;
  /** Depuis quand le sujet attend : la date de création de la tâche. */
  since: Date;
  /** Interlocuteur principal du sujet (premier contact), pour l'avatar. */
  contactName: string | null;
  /** Son entreprise, quand il en a une. */
  contactCompany: string | null;
  /** Le domaine du sujet : nom, slug et clé de couleur (lib/folders) — la bande de la carte. */
  folderName: string | null;
  folderSlug: string | null;
  folderColor: string | null;
  /**
   * Ce qui attend n'a pas de sujet (M33.5) : c'est une CONVERSATION, et `id`
   * est le sien. Le titre est alors celui de la tâche, l'interlocuteur le nom
   * de la conversation.
   */
  conversationId: string | null;
};

/** Au plus deux suggestions sur l'accueil, la question en attente comprise. */
export const MAX_SUGGESTIONS = 2;

/** Au-delà de cette durée sans activité, un sujet en attente d'une réponse « traîne ». */
const STALE_REPLY_DAYS = 7;

/**
 * Une visite de l'accueil n'avance le dernier passage que si la précédente date
 * de plus de cette durée : recharger la page deux fois de suite ne doit pas
 * vider les nouvelles.
 */
export const HOME_VISIT_GAP_MINUTES = 30;

function daysAgo(now: Date, days: number): Date {
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() - days);
  return d;
}

export async function getBriefNews(
  db: TenantDb,
  since: Date | null,
): Promise<BriefNews> {
  const window = since ? { createdAt: { gt: since } } : {};
  const count = (eventType: string, actor?: Actor) =>
    db.eventLog.count({
      where: { ...window, eventType, ...(actor ? { actor } : {}) },
    });
  const [
    messagesRead,
    subjectsOpened,
    tasksProposed,
    draftsPrepared,
    conversationsMuted,
  ] = await Promise.all([
    count(EVENT_TYPES.messageIncomingReceived),
    count(EVENT_TYPES.subjectCreated, Actor.ai),
    count(EVENT_TYPES.taskCreatedByAi),
    count(EVENT_TYPES.actionDraftPrepared),
    count(EVENT_TYPES.conversationIgnored, Actor.ai),
  ]);
  return {
    since,
    messagesRead,
    subjectsOpened,
    tasksProposed,
    draftsPrepared,
    conversationsMuted,
  };
}

export async function getBriefActivity(
  db: TenantDb,
  now: Date = new Date(),
): Promise<BriefActivity> {
  const from = daysAgo(now, 7);
  const [messagesReceived, subjectsClosed, tasksDone] = await Promise.all([
    db.message.count({
      where: { direction: "incoming", receivedAt: { gte: from } },
    }),
    db.subject.count({
      where: {
        status: { in: [SubjectStatus.validated, SubjectStatus.closed] },
        closedAt: { gte: from },
      },
    }),
    db.task.count({
      where: { status: TaskStatus.done, completedAt: { gte: from } },
    }),
  ]);
  return { messagesReceived, subjectsClosed, tasksDone };
}

/**
 * Les suggestions par règles, dans l'ordre de priorité : la question de Relvo
 * en attente d'abord, puis ce que l'état du compte réclame. Jamais plus de
 * MAX_SUGGESTIONS : au-delà, l'accueil redevient une liste.
 */
export async function getBriefSuggestions(
  db: TenantDb,
  now: Date = new Date(),
): Promise<BriefSuggestion[]> {
  const { start } = dayStart(now);
  const [lecture, question, staleReplies, overdue, unsorted] =
    await Promise.all([
      // La lecture du courrier en cours (05 §11.11) : quitter l'échange avant
      // la fin laisse ici une ligne discrète qui dit que Relvo lit encore, et
      // par où reprendre.
      db.channelCatchup.findFirst({
        where: { status: { in: ["pending", "running"] } },
        orderBy: { requestedAt: "desc" },
        select: { id: true, messagesImported: true, subjectsOpened: true },
      }),
      db.relvoQuestion.findFirst({
        where: { status: QuestionStatus.open },
        orderBy: { askedAt: "asc" },
        select: {
          id: true,
          text: true,
          originStep: true,
          subjectId: true,
          originSubjectId: true,
        },
      }),
      db.subject.count({
        where: {
          status: SubjectStatus.open,
          waitingForReply: true,
          lastActivityAt: { lt: daysAgo(now, STALE_REPLY_DAYS) },
        },
      }),
      db.task.count({
        where: { status: TaskStatus.open, startDate: { lt: start } },
      }),
      countUnsortedConversations(db),
    ]);

  const out: BriefSuggestion[] = [];
  if (lecture) {
    const lus = lecture.messagesImported;
    const ouvertes = lecture.subjectsOpened;
    out.push({
      kind: "lecture",
      echange: `lecture:${lecture.id}`,
      text:
        lus === 0
          ? "Je lis encore votre courrier."
          : `Je lis encore votre courrier : ${lus} message${lus > 1 ? "s" : ""} lu${lus > 1 ? "s" : ""}, ${ouvertes} sujet${ouvertes > 1 ? "s" : ""} ouvert${ouvertes > 1 ? "s" : ""}.`,
    });
  }
  if (question) {
    out.push({
      kind: "question",
      text: question.text,
      questionId: question.id,
      echange: cleDeLaQuestion(question),
    });
  }
  if (staleReplies > 0) {
    out.push({
      kind: "rule",
      text:
        staleReplies === 1
          ? "Un sujet attend une réponse depuis plus d'une semaine. On fait le point ?"
          : `${staleReplies} sujets attendent une réponse depuis plus d'une semaine. On fait le point ?`,
    });
  }
  if (overdue > 0) {
    out.push({
      kind: "rule",
      text:
        overdue === 1
          ? "Une tâche est en retard. On la replanifie ?"
          : `${overdue} tâches sont en retard. On les replanifie ?`,
    });
  }
  if (unsorted > 0) {
    out.push({
      kind: "rule",
      text:
        unsorted === 1
          ? "Une conversation sans sujet attend votre tri."
          : `${unsorted} conversations sans sujet attendent votre tri.`,
    });
  }
  return out.slice(0, MAX_SUGGESTIONS);
}

/** Le début du jour CIVIL FRANÇAIS, en date nue (`temps.ts`, PITFALLS #55). */
function dayStart(now: Date): { start: Date } {
  return { start: debutDuJourParis(now) };
}

/**
 * « En attente de vous » : les sujets ouverts qui portent une tâche ouverte de
 * nature réponse ou décision — ce que seul l'utilisateur peut faire. Une tâche
 * par sujet (la plus pressante : échéance la plus proche, puis la plus
 * ancienne) ; les sujets urgents d'abord. Une tâche SANS SUJET compte aussi
 * (M33.5) : elle attend dans sa conversation, une par conversation active.
 */
export async function getSubjectsAwaitingUser(
  db: TenantDb,
  opts: { limit?: number } = {},
): Promise<AwaitingSubject[]> {
  const limit = opts.limit ?? 5;
  const tasks = await db.task.findMany({
    where: {
      status: TaskStatus.open,
      kind: { in: [TaskKind.reply, TaskKind.decision] },
      subject: { is: { status: SubjectStatus.open } },
    },
    orderBy: [
      { startDate: { sort: "asc", nulls: "last" } },
      { createdAt: "asc" },
    ],
    select: {
      kind: true,
      startDate: true,
      createdAt: true,
      subject: {
        select: {
          id: true,
          reference: true,
          title: true,
          priority: true,
          contactIds: true,
          folderId: true,
          activityId: true,
        },
      },
    },
  });
  const tree = await loadFolderTree(db);
  // La couleur suit l'activité du sujet (M36.11).
  const rangementDe = (s: {
    folderId: string | null;
    activityId: string | null;
  }) => presentationDe(tree, s.folderId, s.activityId);

  const bySubject = new Map<string, (typeof tasks)[number]>();
  for (const t of tasks) {
    if (t.subject && !bySubject.has(t.subject.id))
      bySubject.set(t.subject.id, t);
  }
  // Ce qui attend sans sujet : la tâche la plus pressante de chaque conversation.
  const sansSujet = await db.task.findMany({
    where: {
      status: TaskStatus.open,
      kind: { in: [TaskKind.reply, TaskKind.decision] },
      subjectId: null,
      conversation: { is: { status: ConversationStatus.active } },
    },
    orderBy: [
      { startDate: { sort: "asc", nulls: "last" } },
      { createdAt: "asc" },
    ],
    select: {
      title: true,
      kind: true,
      startDate: true,
      createdAt: true,
      conversation: { select: { id: true, title: true } },
    },
  });
  const parConversation = new Map<string, (typeof sansSujet)[number]>();
  for (const t of sansSujet) {
    if (t.conversation && !parConversation.has(t.conversation.id))
      parConversation.set(t.conversation.id, t);
  }

  const picked = [...bySubject.values()]
    .sort((a, b) => {
      const ua = a.subject!.priority === "urgent" ? 0 : 1;
      const ub = b.subject!.priority === "urgent" ? 0 : 1;
      return ua - ub;
    })
    .slice(0, limit);

  const contactIds = [
    ...new Set(
      picked
        .map((t) => t.subject!.contactIds[0])
        .filter((c): c is string => !!c),
    ),
  ];
  const contacts = contactIds.length
    ? await db.contact.findMany({
        where: { id: { in: contactIds } },
        select: { id: true, firstName: true, lastName: true, company: true },
      })
    : [];
  const nameOf = new Map(
    contacts.map((c) => [
      c.id,
      [c.firstName, c.lastName].filter(Boolean).join(" ") || c.company || null,
    ]),
  );
  const companyOf = new Map(contacts.map((c) => [c.id, c.company ?? null]));

  const duSujet: AwaitingSubject[] = picked.map((t) => ({
    conversationId: null,
    id: t.subject!.id,
    reference: t.subject!.reference,
    title: t.subject!.title,
    urgent: t.subject!.priority === "urgent",
    awaiting: t.kind === TaskKind.decision ? "decision" : "reply",
    dueDate: t.startDate,
    since: t.createdAt,
    contactName: nameOf.get(t.subject!.contactIds[0] ?? "") ?? null,
    contactCompany: companyOf.get(t.subject!.contactIds[0] ?? "") ?? null,
    // Le chemin du dossier et la couleur de son premier niveau (M23.4).
    folderName: rangementDe(t.subject!)?.path ?? null,
    folderSlug: rangementDe(t.subject!)?.slug ?? null,
    folderColor: rangementDe(t.subject!)?.color ?? null,
  }));
  const deConversation: AwaitingSubject[] = [...parConversation.values()].map(
    (t) => ({
      conversationId: t.conversation!.id,
      id: t.conversation!.id,
      reference: "",
      title: t.title,
      urgent: false,
      awaiting: t.kind === TaskKind.decision ? "decision" : "reply",
      dueDate: t.startDate,
      since: t.createdAt,
      contactName: t.conversation!.title,
      contactCompany: null,
      folderName: null,
      folderSlug: null,
      folderColor: null,
    }),
  );
  // Les urgents d'abord, puis ce qui a une échéance, puis ce qui attend depuis
  // le plus longtemps — sujet ou non.
  const rang = (a: AwaitingSubject) => (a.urgent ? 0 : a.dueDate ? 1 : 2);
  return [...duSujet, ...deConversation]
    .sort(
      (a, b) =>
        rang(a) - rang(b) ||
        (a.dueDate?.getTime() ?? 0) - (b.dueDate?.getTime() ?? 0) ||
        a.since.getTime() - b.since.getTime(),
    )
    .slice(0, limit);
}

/** Faut-il avancer la borne ? Oui si jamais posée, ou si la dernière visite date de plus de HOME_VISIT_GAP_MINUTES. */
export function shouldAdvanceHomeSeen(
  since: Date | null,
  now: Date = new Date(),
): boolean {
  const gapMs = HOME_VISIT_GAP_MINUTES * 60 * 1000;
  return !since || now.getTime() - since.getTime() > gapMs;
}

/** Pose le dernier passage sur l'accueil. Une visite n'est pas une décision : rien n'est journalisé. */
export async function markHomeSeen(
  db: TenantDb,
  accountId: string,
  at: Date = new Date(),
): Promise<void> {
  await db.account.update({
    where: { id: accountId },
    data: { homeSeenAt: at },
  });
}

/**
 * Le passage sur l'accueil, en une fois : lit la borne courante et l'avance si
 * la dernière visite est assez ancienne. Retourne la borne à utiliser pour les
 * nouvelles de CETTE visite (celle d'avant l'avance).
 */
export async function visitHome(
  db: TenantDb,
  accountId: string,
  now: Date = new Date(),
): Promise<{ since: Date | null; advanced: boolean }> {
  const account = await db.account.findUnique({
    where: { id: accountId },
    select: { homeSeenAt: true },
  });
  const since = account?.homeSeenAt ?? null;
  const advanced = shouldAdvanceHomeSeen(since, now);
  if (advanced) await markHomeSeen(db, accountId, now);
  return { since, advanced };
}

/**
 * Les compteurs du BRIEF DU MATIN (M12.7) — ce que la notification du matin
 * dit, et rien de plus : un calcul sur les mêmes requêtes que l'accueil et le
 * Calendrier, aucune génération. Les sujets qui attendent sont comptés UNE
 * fois chacun, la décision l'emportant sur la réponse, comme sur l'accueil.
 */
export type MorningCounters = {
  /** Sujets ouverts qui attendent une réponse du dirigeant. */
  awaitingReplies: number;
  /** Sujets ouverts qui attendent une décision du dirigeant. */
  awaitingDecisions: number;
  /** Sujets ouverts marqués urgents. */
  urgentSubjects: number;
  /** Tâches ouvertes du jour — rendez-vous et tâches datées. */
  tasksToday: number;
  /** Tâches ouvertes dont l'échéance est passée. */
  overdueTasks: number;
  /** Questions de Relvo qui attendent une réponse. */
  openQuestions: number;
};

export async function getMorningCounters(
  db: TenantDb,
  now: Date = new Date(),
): Promise<MorningCounters> {
  const start = debutDuJourParis(now);
  const next = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  const open = { status: TaskStatus.open };
  const [waiting, urgentSubjects, tasksToday, overdueTasks, openQuestions] =
    await Promise.all([
      db.task.findMany({
        where: {
          ...open,
          kind: { in: [TaskKind.reply, TaskKind.decision] },
          OR: [
            { subject: { is: { status: SubjectStatus.open } } },
            {
              subjectId: null,
              conversation: { is: { status: ConversationStatus.active } },
            },
          ],
        },
        select: { kind: true, subjectId: true, conversationId: true },
      }),
      db.subject.count({
        where: { status: SubjectStatus.open, priority: "urgent" },
      }),
      db.task.count({
        where: { ...open, startDate: { gte: start, lt: next } },
      }),
      db.task.count({ where: { ...open, startDate: { lt: start } } }),
      db.relvoQuestion.count({ where: { status: QuestionStatus.open } }),
    ]);
  const bySubject = new Map<string, "reply" | "decision">();
  for (const t of waiting) {
    // Une attente par sujet ; sans sujet, une par conversation (M33.5).
    const cle = t.subjectId ?? t.conversationId;
    if (!cle) continue;
    const current = bySubject.get(cle);
    if (t.kind === TaskKind.decision || !current)
      bySubject.set(cle, t.kind === TaskKind.decision ? "decision" : "reply");
  }
  let awaitingReplies = 0;
  let awaitingDecisions = 0;
  for (const kind of bySubject.values()) {
    if (kind === "decision") awaitingDecisions += 1;
    else awaitingReplies += 1;
  }
  return {
    awaitingReplies,
    awaitingDecisions,
    urgentSubjects,
    tasksToday,
    overdueTasks,
    openQuestions,
  };
}
