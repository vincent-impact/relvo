import { debutDuJourParis, jourDecale } from "./temps";
import type { Subject, Task } from "../generated/prisma/client";
import {
  ActionStatus,
  MessageDirection,
  MessageStatus,
  Priority,
  TaskStatus,
} from "../generated/prisma/enums";
import { Actor, ChannelType, SubjectStatus } from "../generated/prisma/enums";
import type { TenantDb } from "../tenant";
import { contactDisplayName } from "./contacts";
import { PAS_UNE_TRACE, PIECE_DE_FIL_SELECT } from "./attachments";
import { loadFolderTree, presentationDe } from "./folders";
import { resolveReplyTargets } from "./brouillon";
import { countUnsortedConversations } from "./conversations";
import { cursorArgs, paginationSchema, toPage } from "./pagination";

// Requêtes d'agrégation (M3.13). Lectures seules : KPIs de l'Accueil, fil des
// ouverts. Toutes scopées par le client tenant.

// « Hors fil principal » : la fenêtre de travail est refermée — validée (travail
// fait) ou fermée (sujet écarté). Seul `open` alimente le fil et la mémoire.
const CLOSED_STATUSES = [SubjectStatus.validated, SubjectStatus.closed];

/**
 * Les bornes du jour — le jour CIVIL FRANÇAIS, en dates nues, comme les
 * `start_date` auxquelles on les compare (`temps.ts`). Calculé sur le fuseau de
 * Paris : à minuit et demie, « aujourd'hui » est déjà le nouveau jour, alors
 * que le jour UTC est encore la veille (PITFALLS #55).
 */
function dayBounds(now: Date): { start: Date; next: Date } {
  return { start: debutDuJourParis(now), next: jourDecale(now, 1) };
}

/** Combien de jours un sujet jamais ouvert reste « nouveau » — ensuite, c'est un sujet ouvert comme les autres. */
export const FRAICHEUR_JOURS = 7;

function seuilDeFraicheur(now: Date): Date {
  return new Date(now.getTime() - FRAICHEUR_JOURS * 24 * 60 * 60 * 1000);
}

/**
 * « Nouveau » : un sujet ouvert, jamais consulté, et FRAIS. Passé le délai de
 * fraîcheur, un sujet que personne n'a ouvert n'est plus une nouvelle — le mot
 * tombe, le sujet reste ouvert.
 */
export function estNouveau(
  subject: Pick<Subject, "status" | "lastOpenedAt" | "createdAt">,
  now: Date = new Date(),
): boolean {
  return (
    subject.status === SubjectStatus.open &&
    subject.lastOpenedAt == null &&
    subject.createdAt > seuilDeFraicheur(now)
  );
}

/**
 * « A bougé » : ce qui mérite qu'on revienne sur un sujet ouvert. Il est
 * nouveau, ou une de ses TÂCHES a été ajoutée, modifiée ou retirée EN L'ABSENCE
 * du dirigeant — par un autre que lui, depuis qu'il a ouvert le sujet (ou,
 * s'il ne l'a jamais ouvert, dans le délai de fraîcheur). Un message reçu n'y
 * suffit pas : s'il change ce qu'il y a à faire, la relecture touche aux
 * tâches, et c'est elle qui allume. Une tâche que le dirigeant coche lui-même
 * n'allume rien. Ouvrir la fiche éteint.
 */
export function aBouge(
  subject: Pick<Subject, "status" | "lastOpenedAt" | "createdAt">,
  /** La dernière écriture d'un AUTRE que le dirigeant sur une tâche du sujet. */
  tachesToucheesLe: Date | null,
  now: Date = new Date(),
): boolean {
  if (subject.status !== SubjectStatus.open) return false;
  if (estNouveau(subject, now)) return true;
  if (!tachesToucheesLe) return false;
  return tachesToucheesLe > (subject.lastOpenedAt ?? seuilDeFraicheur(now));
}

export type Kpis = {
  /** Sujets critiques non clos (drapeau urgent rare — invariant n°8). */
  urgentSubjects: number;
  /** Sujets non clos au statut `new` (jamais ouverts) → marqueur « Nouveaux ». */
  newSubjects: number;
  openSubjects: number;
  /** Tâches ouvertes dont l'échéance est aujourd'hui. */
  tasksToday: number;
  /** Total des tâches ouvertes (contexte sous « Tâches aujourd'hui »). */
  openTasksTotal: number;
  /**
   * KPI « Sans sujet » de la page Sujets — compte des CONVERSATIONS actives dont
   * le dernier message n'a pas de sujet (M6bis), et NON PLUS des messages :
   * c'est la conversation qui sollicite l'utilisateur, pas le message isolé.
   */
  unsortedConversations: number;
  /** Messages écartés par Relvo (status `ignored`) → KPI « Messages ignorés » (Sujets). */
  ignoredMessages: number;
  /** % de tâches proposées par Relvo (source_actor=ai), ou null si aucune tâche. */
  relvoAssistRate: number | null;
};

/**
 * KPIs du bandeau « Vue du jour » de l'Accueil (Urgents / Nouveaux / Ouverts /
 * Tâches aujourd'hui). Les rendez-vous ne sont plus un KPI (l'agenda s'en charge).
 */
export async function getKpis(
  db: TenantDb,
  opts: { now?: Date } = {},
): Promise<Kpis> {
  const now = opts.now ?? new Date();
  const { start, next } = dayBounds(now);

  const [
    urgentSubjects,
    newSubjects,
    openSubjects,
    tasksToday,
    openTasksTotal,
    unsortedConversations,
    aiTasks,
    totalTasks,
    ignoredMessages,
  ] = await Promise.all([
    db.subject.count({
      where: {
        priority: Priority.urgent,
        status: { notIn: CLOSED_STATUSES },
      },
    }),
    db.subject.count({
      // « Nouveaux » = sujets ouverts jamais consultés ET frais (`estNouveau`).
      where: {
        status: { notIn: CLOSED_STATUSES },
        lastOpenedAt: null,
        createdAt: { gt: seuilDeFraicheur(now) },
      },
    }),
    db.subject.count({ where: { status: { notIn: CLOSED_STATUSES } } }),
    db.task.count({
      where: {
        status: TaskStatus.open,
        startDate: { gte: start, lt: next },
      },
    }),
    db.task.count({ where: { status: TaskStatus.open } }),
    countUnsortedConversations(db),
    db.task.count({
      where: { sourceActor: Actor.ai, status: { not: TaskStatus.deleted } },
    }),
    db.task.count({ where: { status: { not: TaskStatus.deleted } } }),
    db.message.count({ where: { status: MessageStatus.ignored } }),
  ]);

  return {
    urgentSubjects,
    newSubjects,
    openSubjects,
    tasksToday,
    openTasksTotal,
    unsortedConversations,
    ignoredMessages,
    relvoAssistRate:
      totalTasks === 0 ? null : Math.round((aiTasks / totalTasks) * 100),
  };
}

/**
 * Tâches datées des `days` prochains jours (agenda de l'Accueil + Planning).
 * Renvoie la tâche + le sujet/dossier porteur (pour le code couleur par Dossier).
 */
export async function getUpcomingTasks(
  db: TenantDb,
  opts: { now?: Date; days?: number } = {},
) {
  const now = opts.now ?? new Date();
  const { start } = dayBounds(now);
  const horizon = new Date(start);
  horizon.setUTCDate(horizon.getUTCDate() + (opts.days ?? 3));

  return db.task.findMany({
    where: {
      status: { not: TaskStatus.deleted },
      startDate: { gte: start, lt: horizon },
    },
    orderBy: [{ startDate: "asc" }, { startTime: "asc" }],
    select: {
      id: true,
      title: true,
      startDate: true,
      startTime: true,
      subject: {
        select: {
          id: true,
          reference: true,
          folder: { select: { id: true, name: true, slug: true } },
        },
      },
    },
  });
}

/**
 * Fil des OUVERTS : tous les sujets non clos (`open`), **urgents en tête**
 * (priority desc) puis dernière activité. Sert l'onglet « Ouverts » du fil et le
 * brief Accueil (limit court → les plus prioritaires). Paginé par curseur.
 */
export async function getOpenFeed(
  db: TenantDb,
  opts: { cursor?: string; limit?: number } = {},
) {
  const { limit } = paginationSchema.parse(opts);
  const { _limit, ...args } = cursorArgs(opts);
  const rows = await db.subject.findMany({
    ...args,
    where: { status: { notIn: CLOSED_STATUSES } },
    orderBy: [{ priority: "desc" }, { lastActivityAt: "desc" }],
  });
  return toPage(rows, limit);
}

/**
 * TOUS les sujets d'un état, sans page (M28.1) : la page Sujets montre l'arbre
 * entier, et un dossier dont les sujets tomberaient après une coupe paraîtrait
 * vide. Les ouverts dans l'ordre du fil (l'urgent d'abord, puis le plus
 * récemment actif) ; les terminaux du plus récemment refermé au plus ancien.
 */
export function listSubjectsByStatus(db: TenantDb, status: SubjectStatus) {
  return db.subject.findMany({
    where: { status },
    orderBy:
      status === SubjectStatus.open
        ? [{ priority: "desc" }, { lastActivityAt: "desc" }]
        : [{ closedAt: "desc" }],
  });
}

// ── Tâches (page Accueil = plan d'action) ────────────────────────────────────
// Quatre partitions DISJOINTES des tâches ouvertes, dérivées de start_date/time :
//   RDV       = aujourd'hui AVEC heure        (start_date = today, start_time ≠ null)
//   today     = aujourd'hui SANS heure        (start_date = today, start_time = null)
//   overdue   = échéance avant aujourd'hui    (start_date < today) — granularité JOUR
//   untriaged = sans date (« à trier »)       (start_date = null)

/** Les 4 compteurs de la barre KPI Tâches (Accueil). */
export async function getTaskKpis(db: TenantDb, now: Date = new Date()) {
  const { start, next } = dayBounds(now);
  const open = { status: TaskStatus.open };
  const [rdv, today, overdue, untriaged] = await Promise.all([
    db.task.count({
      where: {
        ...open,
        startDate: { gte: start, lt: next },
        startTime: { not: null },
      },
    }),
    db.task.count({
      where: { ...open, startDate: { gte: start, lt: next }, startTime: null },
    }),
    db.task.count({ where: { ...open, startDate: { lt: start } } }),
    db.task.count({ where: { ...open, startDate: null } }),
  ]);
  return { rdv, today, overdue, untriaged };
}

/** Tâches en retard (ouvertes, échéance avant aujourd'hui), plus anciennes d'abord. */
export async function getOverdueTasks(
  db: TenantDb,
  opts: { now?: Date; limit?: number } = {},
) {
  const { start } = dayBounds(opts.now ?? new Date());
  // Échéance la PLUS RÉCENTE d'abord, jusqu'à la plus ancienne (onglet « En
  // retard » de l'Accueil, 2026-07-24) : on traite d'abord ce qui vient de
  // passer, on remonte vers les vieux retards.
  return db.task.findMany({
    where: { status: TaskStatus.open, startDate: { lt: start } },
    orderBy: [{ startDate: "desc" }, { startTime: "desc" }],
    take: opts.limit ?? 50,
  });
}

/** Au-delà, la liste « À faire » s'arrête : le retrait à deux mois la tient bien en deçà. */
export const A_FAIRE_MAX = 500;

/**
 * « À FAIRE » (M33.3) : toutes les tâches ouvertes SANS DATE, les plus récentes
 * d'abord. Poser une date sur une tâche l'en fait sortir.
 */
export async function getUntriagedTasks(
  db: TenantDb,
  opts: { limit?: number } = {},
) {
  return db.task.findMany({
    where: { status: TaskStatus.open, startDate: null },
    orderBy: [{ createdAt: "desc" }],
    take: opts.limit ?? A_FAIRE_MAX,
  });
}

/**
 * Métadonnées d'affichage d'une tâche pour les listes de l'Accueil : le **titre
 * du sujet en clair** (impératif produit), le contact, le domaine, l'urgence
 * HÉRITÉE du sujet, et le marqueur dérivé « en retard ». Résolu en lot.
 */
export type EnrichedTask = {
  task: Task;
  /** Sujet rattaché, ou null (une tâche peut ne pas avoir de sujet). */
  subjectId: string | null;
  subjectTitle: string;
  subjectReference: string;
  /** Urgence héritée du sujet (le drapeau vit sur le Subject, pas la Task). */
  urgent: boolean;
  folderSlug: string | null;
  /** La couleur choisie pour le premier niveau du dossier, ou null. */
  folderColor: string | null;
  /** Premier contact rattaché au sujet, ou null. */
  contactName: string | null;
  /** Tâche datée dont l'échéance est passée (granularité jour). */
  overdue: boolean;
  /** Le fil dans lequel la tâche se répond d'un appui (M7.7), ou null. */
  replyConversationId: string | null;
  /** Le message qui a fait naître la tâche, et son fil — ce que le dirigeant
   *  ouvre quand le résumé de Relvo ne suffit pas (recette, R16). */
  sourceMessageId: string | null;
  sourceConversationId: string | null;
  /** La conversation que la tâche porte (M30.4) : c'est par elle qu'une tâche
   *  sans sujet se situe (M33.4) — son nom, et son canal. */
  conversationId: string | null;
  conversationTitle: string | null;
  conversationCanal: "email" | "whatsapp" | null;
};

/**
 * Le fil du message d'origine de chaque tâche (`Task.messageId`), en lot :
 * `taskId → conversationId`. Une tâche sans message, ou dont le message a
 * disparu, n'y figure pas.
 */
export async function resolveSourceConversations(
  db: TenantDb,
  tasks: readonly { id: string; messageId: string | null }[],
): Promise<Map<string, string>> {
  const sources = new Map<string, string>();
  const messageIds = [
    ...new Set(
      tasks.map((t) => t.messageId).filter((id): id is string => !!id),
    ),
  ];
  if (messageIds.length === 0) return sources;
  const messages = await db.message.findMany({
    where: { id: { in: messageIds } },
    select: { id: true, conversationId: true },
  });
  const byMessage = new Map(messages.map((m) => [m.id, m.conversationId]));
  for (const t of tasks) {
    const conversationId = t.messageId ? byMessage.get(t.messageId) : undefined;
    if (conversationId) sources.set(t.id, conversationId);
  }
  return sources;
}

export async function enrichTasks(
  db: TenantDb,
  tasks: Task[],
  now: Date = new Date(),
): Promise<EnrichedTask[]> {
  if (tasks.length === 0) return [];
  const { start } = dayBounds(now);
  const subjectIds = [
    ...new Set(
      tasks.map((t) => t.subjectId).filter((id): id is string => id != null),
    ),
  ];
  const [subjects, tree] = await Promise.all([
    db.subject.findMany({
      where: { id: { in: subjectIds } },
      select: {
        id: true,
        title: true,
        reference: true,
        priority: true,
        contactIds: true,
        folderId: true,
      },
    }),
    loadFolderTree(db),
  ]);
  const subById = new Map(subjects.map((s) => [s.id, s]));
  const contactIds = [...new Set(subjects.flatMap((s) => s.contactIds))];
  const contacts = contactIds.length
    ? await db.contact.findMany({
        where: { id: { in: contactIds } },
        select: { id: true, firstName: true, lastName: true },
      })
    : [];
  const nameById = new Map(contacts.map((c) => [c.id, contactDisplayName(c)]));
  const [replyTargets, sources] = await Promise.all([
    resolveReplyTargets(db, tasks),
    resolveSourceConversations(db, tasks),
  ]);
  const conversationIds = [
    ...new Set(
      tasks
        .map((t) => t.conversationId)
        .filter((id): id is string => id != null),
    ),
  ];
  const conversations = conversationIds.length
    ? await db.conversation.findMany({
        where: { id: { in: conversationIds } },
        select: { id: true, title: true, channel: { select: { type: true } } },
      })
    : [];
  const convById = new Map(conversations.map((c) => [c.id, c]));

  return tasks.map((task) => {
    const s = task.subjectId ? subById.get(task.subjectId) : undefined;
    const conv = task.conversationId
      ? convById.get(task.conversationId)
      : undefined;
    const firstContactId = s?.contactIds[0];
    const dossier = presentationDe(tree, s?.folderId);
    return {
      task,
      subjectId: task.subjectId,
      subjectTitle: s?.title ?? "",
      subjectReference: s?.reference ?? "",
      urgent: s?.priority === Priority.urgent,
      // Le rail d'une tâche : la couleur du premier niveau du dossier (M23.4).
      folderSlug: dossier?.slug ?? null,
      folderColor: dossier?.color ?? null,
      contactName: firstContactId
        ? (nameById.get(firstContactId) ?? null)
        : null,
      overdue: task.startDate != null && task.startDate < start,
      replyConversationId: replyTargets.get(task.id) ?? null,
      sourceMessageId: sources.has(task.id) ? task.messageId : null,
      sourceConversationId: sources.get(task.id) ?? null,
      conversationId: conv?.id ?? null,
      conversationTitle: conv?.title ?? null,
      conversationCanal: conv
        ? conv.channel.type === ChannelType.email
          ? "email"
          : "whatsapp"
        : null,
    };
  });
}

/**
 * Métadonnées d'affichage d'un sujet (marqueurs cumulables dérivés). Calculées
 * en lot pour un ensemble de sujets — alimente la SubjectCard (feed, Accueil,
 * generative UI). Le formatage des dates relatives reste côté UI (locale).
 */
export type EnrichedSubject = {
  subject: Subject;
  /** Noms des contacts rattachés (résolus depuis contactIds). */
  contactNames: string[];
  /** Tâches ouvertes (tous acteurs) → marqueur « À faire ». */
  openTaskCount: number;
  /** Suggestions de Relvo en attente : tâches IA ouvertes + actions ouvertes. */
  suggestionCount: number;
  /** Messages entrants non lus (reçus après la dernière ouverture du sujet). */
  unreadCount: number;
  attachmentCount: number;
  /** Avancement 0..1 (tâches faites / total non supprimées), ou null si aucune. */
  progress: number | null;
  /** Nombre total de tâches (non supprimées) — dénominateur de la progress bar. */
  taskTotal: number;
  /** Tâches terminées — numérateur de la progress bar. */
  taskDone: number;
  /** Slug du PREMIER NIVEAU du dossier (rail coloré / icône, M23.4), ou null. */
  folderSlug: string | null;
  /** Nom du dossier de rattachement, ou null. */
  folderName: string | null;
  /** Chemin lisible du dossier (« Clients › Narbonne »), ou null. */
  folderPath: string | null;
  /** Clé de couleur STOCKÉE sur le premier niveau (logo personnalisé), ou null. */
  folderColor: string | null;
  /** Clé d'icône STOCKÉE sur le premier niveau, ou null. */
  folderIcon: string | null;
  /** La chaîne du dossier, Général exclu — ce qui fait répondre au filtre d'un père. */
  folderChainIds: string[];
  /** Marqueur dérivé « Nouveau » : jamais ouvert, et frais (`estNouveau`). */
  isNew: boolean;
  /** Marqueur dérivé « a bougé » : nouveau, ou ses tâches ont changé en l'absence du dirigeant (`aBouge`). */
  moved: boolean;
};

export async function enrichSubjects(
  db: TenantDb,
  subjects: Subject[],
  now: Date = new Date(),
): Promise<EnrichedSubject[]> {
  if (subjects.length === 0) return [];
  const ids = subjects.map((s) => s.id);
  const contactIds = [...new Set(subjects.flatMap((s) => s.contactIds))];

  const [contacts, tree, tasks, openActions, attachments, incoming, touchees] =
    await Promise.all([
      contactIds.length
        ? db.contact.findMany({
            where: { id: { in: contactIds } },
            select: { id: true, firstName: true, lastName: true },
          })
        : Promise.resolve(
            [] as { id: string; firstName: string | null; lastName: string }[],
          ),
      // L'arbre entier, d'un coup : la présentation d'un dossier remonte à
      // son premier niveau (M23.4).
      loadFolderTree(db),
      db.task.findMany({
        where: { subjectId: { in: ids }, status: { not: TaskStatus.deleted } },
        select: { subjectId: true, status: true, sourceActor: true },
      }),
      db.action.findMany({
        where: { subjectId: { in: ids }, status: ActionStatus.open },
        select: { subjectId: true },
      }),
      // Les documents d'un sujet sont les pièces de SES MESSAGES, par
      // référence : on lit le sujet du message, jamais la colonne recopiée
      // sur la pièce, qui peut avoir dérivé.
      db.attachment.findMany({
        where: {
          message: { is: { subjectId: { in: ids } } },
          ...PAS_UNE_TRACE,
        },
        select: { message: { select: { subjectId: true } } },
      }),
      db.message.findMany({
        where: { subjectId: { in: ids }, direction: MessageDirection.incoming },
        select: { subjectId: true, receivedAt: true },
      }),
      // Ce qu'un AUTRE que le dirigeant a écrit sur les tâches du sujet — la
      // dernière fois, par sujet : le journal porte l'acteur, la tâche non.
      db.eventLog.groupBy({
        by: ["subjectId"],
        where: {
          subjectId: { in: ids },
          entityType: "task",
          actor: { not: Actor.user },
        },
        _max: { createdAt: true },
      }),
    ]);
  const toucheesLe = new Map(
    touchees.map((t) => [t.subjectId, t._max.createdAt ?? null]),
  );

  const nameById = new Map(contacts.map((c) => [c.id, contactDisplayName(c)]));

  return subjects.map((subject) => {
    const folder = presentationDe(tree, subject.folderId);
    const subTasks = tasks.filter((t) => t.subjectId === subject.id);
    const openTasks = subTasks.filter((t) => t.status === TaskStatus.open);
    const aiOpenTasks = openTasks.filter((t) => t.sourceActor === Actor.ai);
    const doneTasks = subTasks.filter((t) => t.status === TaskStatus.done);
    const actionCount = openActions.filter(
      (a) => a.subjectId === subject.id,
    ).length;
    const opened = subject.lastOpenedAt?.getTime() ?? 0;
    const unreadCount = incoming.filter(
      (m) =>
        m.subjectId === subject.id && (m.receivedAt?.getTime() ?? 0) > opened,
    ).length;

    return {
      subject,
      contactNames: subject.contactIds
        .map((id) => nameById.get(id))
        .filter((n): n is string => Boolean(n)),
      openTaskCount: openTasks.length,
      suggestionCount: aiOpenTasks.length + actionCount,
      unreadCount,
      attachmentCount: attachments.filter(
        (a) => a.message.subjectId === subject.id,
      ).length,
      progress:
        subTasks.length === 0 ? null : doneTasks.length / subTasks.length,
      taskTotal: subTasks.length,
      taskDone: doneTasks.length,
      folderSlug: folder?.slug ?? null,
      folderName: folder?.name ?? null,
      folderPath: folder?.path ?? null,
      folderColor: folder?.color ?? null,
      folderIcon: folder?.icon ?? null,
      folderChainIds: folder?.chainIds ?? [],
      isNew: estNouveau(subject, now),
      moved: aBouge(subject, toucheesLe.get(subject.id) ?? null, now),
    };
  });
}

/**
 * Détail complet d'un sujet pour sa fiche (M9.5) : sujet + dossier + contacts +
 * messages (avec canal, expéditeur, pièces jointes) + tâches + journal + PJ +
 * brouillon Relvo en attente. Réutilisable par le worker M7. Renvoie null si
 * le sujet n'appartient pas au tenant (le client est déjà scopé).
 */
export async function getSubjectDetail(db: TenantDb, id: string) {
  const subject = await db.subject.findFirst({
    where: { id },
    include: { folder: { select: { id: true, name: true, slug: true } } },
  });
  if (!subject) return null;

  const [contactsRaw, messagesRaw, tasks, events, attachments, draft] =
    await Promise.all([
      subject.contactIds.length
        ? db.contact.findMany({
            where: { id: { in: subject.contactIds } },
            select: {
              id: true,
              firstName: true,
              lastName: true,
              company: true,
            },
          })
        : Promise.resolve(
            [] as {
              id: string;
              firstName: string | null;
              lastName: string;
              company: string | null;
            }[],
          ),
      db.message.findMany({
        where: { subjectId: id },
        orderBy: { createdAt: "asc" },
        include: {
          channel: { select: { type: true } },
          senderContact: { select: { firstName: true, lastName: true } },
          attachments: { select: PIECE_DE_FIL_SELECT },
        },
      }),
      db.task
        .findMany({
          where: { subjectId: id, status: { not: TaskStatus.deleted } },
          orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
        })
        // Les tâches se lisent comme un FIL, la plus récente en tête : par
        // échéance, et par date de création pour celles qui n'en ont pas
        // (retour du 2026-09-16 — relire les tâches doit aider à s'y
        // retrouver). Une seule clé, calculée ici : l'ORM ne sait pas ordonner
        // sur « échéance sinon création ».
        .then((rows) =>
          [...rows].sort(
            (a, b) =>
              (b.startDate ?? b.createdAt).getTime() -
                (a.startDate ?? a.createdAt).getTime() ||
              b.createdAt.getTime() - a.createdAt.getTime(),
          ),
        ),
      db.eventLog.findMany({
        where: { subjectId: id },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      // Par référence au message (cf. `enrichSubjects`).
      // Sans les traces : un autocollant n'est pas un document du sujet.
      db.attachment.findMany({
        where: { message: { is: { subjectId: id } }, ...PAS_UNE_TRACE },
        orderBy: { createdAt: "desc" },
      }),
      db.action.findFirst({
        where: {
          subjectId: id,
          status: ActionStatus.open,
          type: "send_message",
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

  // On recompose un `name` d'affichage (« Prénom Nom ») pour garder l'API stable
  // côté consommateurs (fiche sujet, bulles de messages) après la séparation
  // prénom/nom du modèle Contact.
  const contacts = contactsRaw.map((c) => ({
    id: c.id,
    name: contactDisplayName(c),
    company: c.company,
  }));
  const messages = messagesRaw.map((m) => ({
    ...m,
    senderContact: m.senderContact
      ? { name: contactDisplayName(m.senderContact) }
      : null,
  }));

  return { subject, contacts, messages, tasks, events, attachments, draft };
}
