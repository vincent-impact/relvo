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
import { PAS_UNE_TRACE } from "./attachments";
import { loadFolderTree, presentationDe } from "./folders";
import { resolveReplyTargets } from "./brouillon";
import { effacementDuSujet } from "./nettoyage";
import { actionDeLaTache, type ActionDeTache } from "./tache-action";
import { readTaskDecisions } from "./tasks";
import { countUnsortedConversations } from "./conversations";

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
 * suffit pas : s'il change ce qu'il y a à faire, la lecture touche aux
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

/** Tâches en retard (ouvertes, échéance avant aujourd'hui), plus anciennes d'abord. */
export async function getOverdueTasks(
  db: TenantDb,
  opts: { now?: Date; limit?: number } = {},
) {
  const { start } = dayBounds(opts.now ?? new Date());
  // De la plus récente à la plus ancienne : on traite d'abord ce qui vient de
  // passer, on remonte vers les vieux retards. TOUTES — la case « En retard »
  // de l'accueil compte cette liste, elle ne peut pas s'arrêter à une coupe.
  return db.task.findMany({
    where: { status: TaskStatus.open, startDate: { lt: start } },
    orderBy: [{ startDate: "desc" }, { startTime: "desc" }],
    take: opts.limit ?? LISTE_DE_TACHES_MAX,
  });
}

/** Ce qu'un jour porte : une tâche en retard l'emporte sur une tâche prévue. */
export type ChargeDUnJour = "retard" | "prevu";

/**
 * Les jours qui portent une tâche ouverte, entre deux jours inclus
 * (« AAAA-MM-JJ ») : le point sous un jour du calendrier (M38.3, M38.6). Rouge
 * quand le jour est passé — ses tâches sont en retard —, violet sinon.
 */
export async function joursDeTaches(
  db: TenantDb,
  opts: { du: string; au: string; now?: Date },
): Promise<Record<string, ChargeDUnJour>> {
  const { start } = dayBounds(opts.now ?? new Date());
  const taches = await db.task.findMany({
    where: {
      status: TaskStatus.open,
      startDate: {
        gte: new Date(`${opts.du}T00:00:00.000Z`),
        lte: new Date(`${opts.au}T00:00:00.000Z`),
      },
    },
    select: { startDate: true },
    distinct: ["startDate"],
  });
  const jours: Record<string, ChargeDUnJour> = {};
  for (const t of taches) {
    if (!t.startDate) continue;
    jours[t.startDate.toISOString().slice(0, 10)] =
      t.startDate < start ? "retard" : "prevu";
  }
  return jours;
}

/**
 * Au-delà, une liste de l'accueil s'arrête — « À faire » comme « En retard ».
 * Un garde-fou, pas une coupe : le retrait à deux mois tient « À faire » bien en
 * deçà, et la case de l'accueil compte ce que sa liste montre (invariant n° 43).
 */
export const LISTE_DE_TACHES_MAX = 500;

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
    take: opts.limit ?? LISTE_DE_TACHES_MAX,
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
  /**
   * Où elle se range, en clair : « Le Comptoir », « Le Comptoir › Clients » —
   * l'activité et le dossier de son sujet, sinon son activité. La tête de sa
   * feuille (M38.3).
   */
  rangement: string | null;
  /**
   * Par qui et par où elle est arrivée (M38.3) : la personne de la
   * conversation de son message d'origine — le titre du fil quand ils sont
   * plusieurs —, et « WhatsApp » ou la boîte e-mail en court (« rh@ »). Rien
   * pour une tâche posée à la main.
   */
  expediteur: string | null;
  boite: string | null;
  /** L'icône du DOSSIER où le sujet est rangé ; rien pour un sujet sans dossier. */
  folderIcon: string | null;
  /** Le sujet est rangé dans un dossier — son badge en porte l'icône (M38.1). */
  inFolder: boolean;
  /**
   * Qui la tâche concerne : le premier contact de son sujet ; sans sujet, la
   * personne de sa conversation — sa fiche, sinon le nom de la conversation.
   */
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
  /** Posée à la main, sans message d'origine. */
  manuelle: boolean;
  /** Son action, la seule : ouvrir le message, décider, répondre — ou rien (M38.2). */
  action: ActionDeTache | null;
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

/** Une boîte, en court : « WhatsApp », ou le début de l'adresse (« rh@ »). */
function boiteCourte(channel: { type: ChannelType; identifier: string }) {
  return channel.type === ChannelType.email
    ? `${channel.identifier.split("@")[0]}@`
    : "WhatsApp";
}

/** Posée à la main, sans message d'origine : elle n'a aucune action (M38.2). */
const estManuelle = (task: Pick<Task, "sourceActor" | "messageId">) =>
  task.sourceActor === Actor.user && !task.messageId;

/** L'action d'une tâche, une fois résolus le fil où elle se répond et son message. */
function actionDe(
  task: Pick<Task, "status" | "sourceActor" | "messageId" | "metadata">,
  repondreDans: string | null,
  messageDOrigine: string | null,
): ActionDeTache | null {
  return actionDeLaTache({
    ouverte: task.status === TaskStatus.open,
    manuelle: estManuelle(task),
    decisionsRestantes: readTaskDecisions(task.metadata).filter(
      (d) => d.reponse === null,
    ).length,
    repondreDans,
    messageDOrigine,
  });
}

/**
 * L'ACTION de chaque tâche (M38.2), en lot : `taskId → action`. La même
 * dérivation que `enrichTasks`, sans le reste de la ligne — pour ce qui compte
 * ou filtre par action (la notification du matin, l'échange) sans rien montrer.
 */
export async function actionsDesTaches(
  db: TenantDb,
  tasks: readonly Task[],
): Promise<Map<string, ActionDeTache | null>> {
  const actions = new Map<string, ActionDeTache | null>();
  if (tasks.length === 0) return actions;
  const [replyTargets, sources] = await Promise.all([
    resolveReplyTargets(db, tasks),
    resolveSourceConversations(db, tasks),
  ]);
  for (const task of tasks) {
    actions.set(
      task.id,
      actionDe(
        task,
        replyTargets.get(task.id) ?? null,
        sources.has(task.id) ? task.messageId : null,
      ),
    );
  }
  return actions;
}

/**
 * CE QUE LES TÂCHES COMPTENT (M38.12) — les trois cases de l'accueil, et ce
 * qui attend le dirigeant d'après l'action de chaque ligne. Un seul calcul
 * pour la notification du matin et pour l'échange : ils disent ce que l'écran
 * montre, parce qu'ils lisent les filtres de ses listes et la règle de son
 * lien « Répondre › » ou « Décider › ».
 */
export type CompteDesTaches = {
  /** La case « Aujourd'hui » : les tâches ouvertes du jour. */
  aujourdhui: number;
  /** La case « À faire » : les tâches ouvertes sans date. */
  aFaire: number;
  /** La case « En retard » : les tâches ouvertes dont la date est passée. */
  enRetard: number;
  /** Les tâches dont l'action est « Répondre ». */
  aRepondre: number;
  /** Les tâches dont l'action est « Décider ». */
  aDecider: number;
};

export async function compterLesTaches(
  db: TenantDb,
  now: Date = new Date(),
): Promise<CompteDesTaches> {
  const { start, next } = dayBounds(now);
  const ouverte = { status: TaskStatus.open };
  const [aujourdhui, aFaire, enRetard, quiAgissent] = await Promise.all([
    db.task.count({
      where: { ...ouverte, startDate: { gte: start, lt: next } },
    }),
    db.task.count({ where: { ...ouverte, startDate: null } }),
    db.task.count({ where: { ...ouverte, startDate: { lt: start } } }),
    // Une tâche posée à la main n'a aucune action : inutile de la résoudre.
    db.task.findMany({
      where: {
        ...ouverte,
        NOT: { sourceActor: Actor.user, messageId: null },
      },
    }),
  ]);
  let aRepondre = 0;
  let aDecider = 0;
  for (const action of (await actionsDesTaches(db, quiAgissent)).values()) {
    if (action === "repondre") aRepondre += 1;
    else if (action === "decider") aDecider += 1;
  }
  return { aujourdhui, aFaire, enRetard, aRepondre, aDecider };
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
        activityId: true,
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
  // Les conversations qu'une tâche touche : la sienne, et celle de son
  // message d'origine.
  const conversationIds = [
    ...new Set(
      tasks
        .flatMap((t) => [t.conversationId, sources.get(t.id)])
        .filter((id): id is string => id != null),
    ),
  ];
  const conversations = conversationIds.length
    ? await db.conversation.findMany({
        where: { id: { in: conversationIds } },
        select: {
          id: true,
          title: true,
          contactId: true,
          channel: { select: { type: true, identifier: true } },
        },
      })
    : [];
  const convById = new Map(conversations.map((c) => [c.id, c]));
  // Les personnes des conversations, pour les tâches sans sujet.
  const autresContacts = [
    ...new Set(
      conversations
        .map((c) => c.contactId)
        .filter((id): id is string => id != null && !nameById.has(id)),
    ),
  ];
  if (autresContacts.length) {
    const fiches = await db.contact.findMany({
      where: { id: { in: autresContacts } },
      select: { id: true, firstName: true, lastName: true },
    });
    for (const c of fiches) nameById.set(c.id, contactDisplayName(c));
  }

  return tasks.map((task) => {
    const s = task.subjectId ? subById.get(task.subjectId) : undefined;
    const conv = task.conversationId
      ? convById.get(task.conversationId)
      : undefined;
    const firstContactId = s?.contactIds[0];
    // La couleur suit l'activité (M36.11) : celle du sujet, sinon celle de la
    // tâche — une tâche sans sujet a la sienne.
    const dossier = presentationDe(
      tree,
      s?.folderId,
      s?.activityId ?? task.activityId,
    );
    const manuelle = estManuelle(task);
    const repondreDans = replyTargets.get(task.id) ?? null;
    const messageDOrigine = sources.has(task.id) ? task.messageId : null;
    // Par où elle est arrivée : la conversation de son message, sinon la
    // sienne. Celle où l'on répond n'en dit rien : on peut répondre ailleurs.
    const origine = manuelle
      ? undefined
      : convById.get(sources.get(task.id) ?? task.conversationId ?? "");
    return {
      task,
      manuelle,
      action: actionDe(task, repondreDans, messageDOrigine),
      subjectId: task.subjectId,
      subjectTitle: s?.title ?? "",
      subjectReference: s?.reference ?? "",
      urgent: s?.priority === Priority.urgent,
      // Le rail d'une tâche : la couleur du premier niveau du dossier (M23.4).
      folderSlug: dossier?.slug ?? null,
      folderColor: dossier?.color ?? null,
      rangement: dossier?.path ?? null,
      expediteur: origine
        ? ((origine.contactId ? nameById.get(origine.contactId) : null) ??
          origine.title)
        : null,
      boite: origine ? boiteCourte(origine.channel) : null,
      folderIcon: dossier?.icon ?? null,
      inFolder: (dossier?.chainIds.length ?? 0) > 0,
      contactName: s
        ? firstContactId
          ? (nameById.get(firstContactId) ?? null)
          : null
        : conv
          ? ((conv.contactId ? nameById.get(conv.contactId) : null) ??
            conv.title)
          : null,
      overdue: task.startDate != null && task.startDate < start,
      replyConversationId: repondreDans,
      sourceMessageId: messageDOrigine,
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
  /** Les mêmes, avec leur identifiant : ce par quoi la page Sujets filtre (M39.5). */
  contacts: { id: string; name: string }[];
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
  /**
   * Par où il est arrivé (M39.4) : « WhatsApp », ou la boîte e-mail en court
   * (« rh@ ») — celle de sa conversation la plus récente. Rien pour un sujet
   * sans conversation.
   */
  boite: string | null;
  /** Quand il s'effacera, s'il est à la corbeille (`effacementDuSujet`). */
  effaceLe: Date | null;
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

  const [
    contacts,
    tree,
    tasks,
    openActions,
    attachments,
    incoming,
    touchees,
    liens,
  ] = await Promise.all([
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
    // Les conversations que chaque sujet porte, la plus récente d'abord : la
    // première dit par où il est arrivé.
    db.subjectConversation.findMany({
      where: { subjectId: { in: ids } },
      select: {
        subjectId: true,
        conversation: {
          select: {
            channel: { select: { type: true, identifier: true } },
          },
        },
      },
      orderBy: { conversation: { lastMessageAt: "desc" } },
    }),
  ]);
  const boiteDe = new Map<string, string>();
  for (const l of liens) {
    if (!boiteDe.has(l.subjectId)) {
      boiteDe.set(l.subjectId, boiteCourte(l.conversation.channel));
    }
  }
  const toucheesLe = new Map(
    touchees.map((t) => [t.subjectId, t._max.createdAt ?? null]),
  );

  const nameById = new Map(contacts.map((c) => [c.id, contactDisplayName(c)]));

  return subjects.map((subject) => {
    const folder = presentationDe(tree, subject.folderId, subject.activityId);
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

    const contacts = subject.contactIds.flatMap((id) => {
      const name = nameById.get(id);
      return name ? [{ id, name }] : [];
    });

    return {
      subject,
      contactNames: contacts.map((c) => c.name),
      contacts,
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
      boite: boiteDe.get(subject.id) ?? null,
      effaceLe: effacementDuSujet(subject),
      isNew: estNouveau(subject, now),
      moved: aBouge(subject, toucheesLe.get(subject.id) ?? null, now),
    };
  });
}

/**
 * Le détail d'un sujet pour sa fiche (M9.5) : le sujet et son dossier, ses
 * contacts, ses tâches et ses pièces jointes. Renvoie null si le sujet
 * n'appartient pas au tenant (le client est déjà scopé).
 */
export async function getSubjectDetail(db: TenantDb, id: string) {
  const subject = await db.subject.findFirst({
    where: { id },
    include: {
      folder: { select: { id: true, name: true, slug: true, icon: true } },
      // Son activité : sa couleur est celle de la fiche (M40.1).
      activity: { select: { id: true, name: true, color: true } },
    },
  });
  if (!subject) return null;

  const [contactsRaw, tasks, attachments, conversations] = await Promise.all([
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
    // Par référence au message (cf. `enrichSubjects`).
    // Sans les traces : un autocollant n'est pas un document du sujet.
    db.attachment.findMany({
      where: { message: { is: { subjectId: id } }, ...PAS_UNE_TRACE },
      orderBy: { createdAt: "desc" },
    }),
    // Par où ses conversations arrivent, la plus récente d'abord (M40.1).
    db.subjectConversation.findMany({
      where: { subjectId: id },
      orderBy: { conversation: { lastMessageAt: "desc" } },
      select: {
        conversation: {
          select: { channel: { select: { type: true, identifier: true } } },
        },
      },
    }),
  ]);

  // On recompose un `name` d'affichage (« Prénom Nom »).
  const contacts = contactsRaw.map((c) => ({
    id: c.id,
    name: contactDisplayName(c),
    company: c.company,
  }));

  // Ses boîtes, dites comme sur sa ligne (« rh@ », « WhatsApp »), sans redite.
  const boites = [
    ...new Set(conversations.map((l) => boiteCourte(l.conversation.channel))),
  ];

  return { subject, contacts, tasks, attachments, boites };
}
