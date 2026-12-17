import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import {
  Actor,
  CompletionMode,
  SubjectStatus,
  TaskKind,
  TaskStatus,
} from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import {
  assertActivite,
  listActivities,
  nomDeLActivite,
  seuleActivite,
} from "./activities";
import { DomainError, assertFound } from "./errors";
import { avecOrigine, EVENT_TYPES, logEvent, type Origine } from "./events";
import { ensureAffected } from "./helpers";
import { cursorArgs, paginationSchema, toPage } from "./pagination";
import { revokeResolutionSuggestion, suggestResolution } from "./subjects";

// Domaine Tasks (M3.9). Unité de travail DU sujet (pas de l'utilisateur).
// Dates asymétriques : start_* = deadline, end_* = durée (cf. 02-modele §9).
// Suppression = vrai effacement ; le journal conserve la tâche telle qu'elle
// avait été proposée (02, Task et EventLog) — et telle qu'elle ÉTAIT, entière :
// c'est de là qu'une suppression annulée lui rend son état exact (`restoreTask`).
//
// Une tâche née d'un message PORTE SA CONVERSATION (M30.4) : `createTask` la
// déduit du message, l'appelant ne la donne jamais.
//
// `metadata` porte la PROVENANCE d'une déduction de Relvo — le précédent, le
// document ou l'instruction sur lesquels il s'est appuyé — et sa RAISON en une
// phrase (M7.6, M7.18). C'est ce qui rend une tâche auditable d'un appui.

const actorEnum = z.enum(Actor);

/**
 * Provenance d'une tâche déduite (05 §2.1, §10.4) : un précédent (référence
 * d'un sujet validé), une instruction ou un document du domaine — nommés par
 * leur libellé lisible —, ou une source libre. Stockée telle quelle, lue par
 * la fiche : « d'après SUB-0042 · Ouverture magasin Béziers ».
 */
export const taskProvenanceSchema = z.object({
  type: z.enum(["precedent", "instruction", "document", "autre"]),
  /** Référence lisible (sujet) quand il y en a une, sinon null. */
  reference: z.string().trim().max(40).nullable(),
  libelle: z.string().trim().min(1).max(300),
});

/**
 * Une DÉCISION que le message demande au dirigeant, portée par la tâche qui se
 * répond (05 §3.1) : une question courte, ses options, et la réponse quand il
 * l'a donnée. Le formulaire de décisions de la conversation les affiche ; le
 * brouillon ne se rédige qu'une fois toutes répondues.
 */
export const taskDecisionSchema = z.object({
  id: z.string().trim().min(1).max(20),
  question: z.string().trim().min(1).max(200),
  /** Ce qui aide à décider : « 480 € HT, délai 3 jours ». */
  precision: z.string().trim().max(200).nullable(),
  options: z.array(z.string().trim().min(1).max(80)).min(2).max(4),
  /** La réponse du dirigeant — une option, ou un texte libre ; null tant qu'il n'a pas décidé. */
  reponse: z.string().trim().min(1).max(300).nullable(),
  /** ISO 8601. */
  repondueLe: z.string().nullable(),
});

export const taskMetadataSchema = z.object({
  /** « le fournisseur demande un retour avant jeudi » (05 §2.4). */
  raison: z.string().trim().max(1000),
  provenance: taskProvenanceSchema.nullable(),
  /** Les décisions que le message demande — absentes sur une tâche qui n'en appelle aucune. */
  decisions: z.array(taskDecisionSchema).max(3).optional(),
});

export type TaskProvenance = z.infer<typeof taskProvenanceSchema>;
export type TaskDecision = z.infer<typeof taskDecisionSchema>;
export type TaskMetadata = z.infer<typeof taskMetadataSchema>;

/** Les décisions d'une tâche, depuis sa colonne `metadata` — vide sans décision. */
export function readTaskDecisions(metadata: unknown): TaskDecision[] {
  return readTaskMetadata(metadata)?.decisions ?? [];
}

/**
 * Lit la raison et la provenance d'une tâche depuis sa colonne `metadata`,
 * sans faire confiance à sa forme (une tâche créée avant M7 n'en a pas).
 */
export function readTaskMetadata(metadata: unknown): TaskMetadata | null {
  const parsed = taskMetadataSchema.safeParse(metadata);
  return parsed.success ? parsed.data : null;
}

const dateFields = {
  startDate: z.date().optional().nullable(),
  startTime: z.date().optional().nullable(),
  endDate: z.date().optional().nullable(),
  endTime: z.date().optional().nullable(),
};

export const createTaskSchema = z
  .object({
    // Une tâche peut ne pas avoir de sujet (créée depuis l'Accueil « Actions »).
    subjectId: z.uuid().optional().nullable(),
    /**
     * L'activité d'une tâche SANS sujet (M36.4). Sans elle : la seule du
     * compte. Avec un sujet, la tâche a la sienne — on ne la donne pas.
     */
    activityId: z.uuid().optional().nullable(),
    messageId: z.uuid().optional().nullable(),
    title: z.string().trim().min(1, "Titre requis").max(300),
    description: z.string().trim().max(5000).optional().nullable(),
    sourceActor: actorEnum.default(Actor.user),
    kind: z.enum(TaskKind).optional(),
    completionMode: z.enum(CompletionMode).optional(),
    /** Raison et provenance d'une déduction (02, Task) — posées par Relvo, jamais par l'interface. */
    metadata: taskMetadataSchema.optional().nullable(),
    ...dateFields,
  })
  .refine((d) => !(d.endDate && !d.startDate), {
    message: "end_date nécessite start_date (la deadline vit dans start_date).",
    path: ["endDate"],
  });

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(300).optional(),
    description: z.string().trim().max(5000).optional().nullable(),
    kind: z.enum(TaskKind).optional(),
    completionMode: z.enum(CompletionMode).optional(),
    // Réassignation : un uuid pour (r)attacher, null pour détacher le sujet.
    subjectId: z.uuid().optional().nullable(),
    /** Changer l'activité d'une tâche sans sujet (M36.4). */
    activityId: z.uuid().optional(),
    ...dateFields,
  })
  .refine((d) => !(d.endDate && d.startDate === null), {
    message: "end_date nécessite start_date.",
    path: ["endDate"],
  });

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

/**
 * SANS MODÈLE (M31.12) — la prochaine étape et l'échéance d'un sujet se
 * LISENT de ses tâches ouvertes, elles ne s'écrivent plus : la tâche datée la
 * plus proche, sinon la plus ancienne ; l'échéance est la date la plus proche.
 * Rien quand aucune tâche n'est ouverte.
 */
export function etapeDesTaches(
  tasks: readonly {
    title: string;
    status: TaskStatus | string;
    startDate: Date | null;
    createdAt: Date;
  }[],
): { nextStep: string | null; deadline: string | null } {
  const ouvertes = tasks
    .filter((t) => t.status === TaskStatus.open)
    .sort(
      (a, b) =>
        (a.startDate?.getTime() ?? Infinity) -
          (b.startDate?.getTime() ?? Infinity) ||
        a.createdAt.getTime() - b.createdAt.getTime(),
    );
  const premiere = ouvertes[0];
  return {
    nextStep: premiere?.title ?? null,
    deadline: premiere?.startDate?.toISOString().slice(0, 10) ?? null,
  };
}

export async function listTasks(
  db: TenantDb,
  opts: {
    subjectId?: string;
    status?: TaskStatus;
    cursor?: string;
    limit?: number;
  } = {},
) {
  const { limit } = paginationSchema.parse(opts);
  const { _limit, ...args } = cursorArgs(opts);
  const rows = await db.task.findMany({
    ...args,
    where: {
      ...(opts.subjectId ? { subjectId: opts.subjectId } : {}),
      ...(opts.status ? { status: opts.status } : {}),
    },
    orderBy: [{ startDate: "asc" }, { createdAt: "desc" }],
  });
  return toPage(rows, limit);
}

/**
 * L'activité d'une tâche (M36.4) : celle de son sujet ; sinon celle qu'on
 * nomme ; sinon la seule du compte. La base pose de toute façon celle du sujet
 * (`tasks_activite_du_sujet`) — ici on refuse en clair ce qui la contredit.
 */
async function activiteDeLaTache(
  tx: Tx,
  sujet: { activityId: string | null } | null,
  nommee: string | null | undefined,
): Promise<string | null> {
  if (sujet) {
    if (nommee && nommee !== sujet.activityId) {
      throw new DomainError(
        "VALIDATION",
        "Une tâche a l'activité de son sujet.",
      );
    }
    return sujet.activityId;
  }
  return nommee ? assertActivite(tx, nommee) : seuleActivite(tx);
}

/**
 * Ce que « Nouvelle tâche » propose (M38.4) : les activités du compte, dans
 * leur ordre, et LA DERNIÈRE UTILISÉE — celle de la dernière tâche que le
 * dirigeant a posée à la main. Une tâche née d'un message ne compte pas : ce
 * n'est pas lui qui a choisi. Un compte sans activité n'en propose aucune.
 */
export async function activitesPourUneTache(db: TenantDb): Promise<{
  activites: { id: string; name: string; color: string }[];
  derniere: string | null;
}> {
  const [activites, derniere] = await Promise.all([
    listActivities(db),
    db.task.findFirst({
      where: {
        sourceActor: Actor.user,
        messageId: null,
        activityId: { not: null },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { activityId: true },
    }),
  ]);
  return {
    activites: activites.map(({ id, name, color }) => ({ id, name, color })),
    derniere: derniere?.activityId ?? null,
  };
}

export async function createTask(
  db: TenantDb,
  input: CreateTaskInput,
  /** L'échange avec Relvo, quand c'est lui qui demande (M10.13). */
  origine?: Origine,
) {
  const data = createTaskSchema.parse(input);
  return db.$transaction(async (tx) => {
    const sujet = data.subjectId
      ? assertFound(
          await tx.subject.findFirst({
            where: { id: data.subjectId },
            select: { activityId: true },
          }),
          "Sujet",
        )
      : null;
    const activityId = await activiteDeLaTache(
      tx as Tx,
      sujet,
      data.activityId,
    );
    // La conversation de la tâche est celle de son message (M30.4) — un
    // message du compte, lu ici : jamais une valeur de l'appelant.
    const message = data.messageId
      ? assertFound(
          await tx.message.findFirst({
            where: { id: data.messageId },
            select: { conversationId: true },
          }),
          "Message",
        )
      : null;
    const task = await tx.task.create({
      data: {
        subjectId: data.subjectId ?? null,
        activityId,
        messageId: data.messageId ?? null,
        conversationId: message?.conversationId ?? null,
        title: data.title,
        description: data.description ?? null,
        sourceActor: data.sourceActor,
        ...(data.kind ? { kind: data.kind } : {}),
        ...(data.completionMode ? { completionMode: data.completionMode } : {}),
        ...(data.metadata
          ? { metadata: data.metadata as Prisma.InputJsonValue }
          : {}),
        startDate: data.startDate ?? null,
        startTime: data.startTime ?? null,
        endDate: data.endDate ?? null,
        endTime: data.endTime ?? null,
      } as Prisma.TaskUncheckedCreateInput,
    });
    if (data.subjectId) {
      await tx.subject.updateMany({
        where: { id: data.subjectId },
        data: { lastActivityAt: new Date() },
      });
    }
    await logEvent(tx as Tx, {
      entityType: "task",
      entityId: task.id,
      taskId: task.id,
      subjectId: task.subjectId,
      eventType:
        data.sourceActor === Actor.ai
          ? EVENT_TYPES.taskCreatedByAi
          : EVENT_TYPES.taskCreatedByUser,
      title: `Tâche créée : ${task.title}`,
      // Une tâche de Relvo dit pourquoi, et d'après quoi (M7.20).
      description: data.metadata?.raison || null,
      actor: data.sourceActor,
      metadata: avecOrigine(data.metadata ?? null, origine),
    });
    return task;
  });
}

export async function updateTask(
  db: TenantDb,
  id: string,
  input: UpdateTaskInput,
  origine?: Origine,
) {
  const data = updateTaskSchema.parse(input);
  return db.$transaction(async (tx) => {
    const avant = assertFound(
      await tx.task.findFirst({
        where: { id },
        select: { subjectId: true, activityId: true },
      }),
      "Tâche",
    );
    // Réassignation de sujet : valider la cible si on (r)attache.
    const sujetId =
      data.subjectId !== undefined ? data.subjectId : avant.subjectId;
    const sujet = sujetId
      ? assertFound(
          await tx.subject.findFirst({
            where: { id: sujetId },
            select: { activityId: true },
          }),
          "Sujet",
        )
      : null;
    // L'activité (M36.4) : celle du sujet tant qu'il y en a un ; une tâche
    // qu'on détache garde la sienne ; sans sujet, on peut la changer.
    if (sujet) {
      if (data.activityId && data.activityId !== sujet.activityId) {
        throw new DomainError(
          "VALIDATION",
          "Une tâche a l'activité de son sujet.",
        );
      }
    } else if (data.activityId) {
      await assertActivite(tx as Tx, data.activityId);
    }
    const { count } = await tx.task.updateMany({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.kind !== undefined ? { kind: data.kind } : {}),
        ...(data.completionMode !== undefined
          ? { completionMode: data.completionMode }
          : {}),
        ...(data.subjectId !== undefined ? { subjectId: data.subjectId } : {}),
        ...(!sujet && data.activityId ? { activityId: data.activityId } : {}),
        ...(data.startDate !== undefined ? { startDate: data.startDate } : {}),
        ...(data.startTime !== undefined ? { startTime: data.startTime } : {}),
        ...(data.endDate !== undefined ? { endDate: data.endDate } : {}),
        ...(data.endTime !== undefined ? { endTime: data.endTime } : {}),
      },
    });
    ensureAffected(count, "Tâche");
    const task = assertFound(
      await tx.task.findFirst({ where: { id } }),
      "Tâche",
    );
    await logEvent(tx as Tx, {
      entityType: "task",
      entityId: task.id,
      taskId: task.id,
      subjectId: task.subjectId,
      eventType: EVENT_TYPES.taskUpdated,
      title: `Tâche modifiée : ${task.title}`,
      actor: "user",
      metadata: avecOrigine(null, origine),
    });
    // Le changement d'activité se dit à part, comme pour un sujet — qu'il
    // vienne d'un choix ou d'un sujet qu'on lui donne.
    if (task.activityId !== avant.activityId) {
      const de = await nomDeLActivite(tx as Tx, avant.activityId);
      const vers = await nomDeLActivite(tx as Tx, task.activityId);
      await logEvent(tx as Tx, {
        entityType: "task",
        entityId: task.id,
        taskId: task.id,
        subjectId: task.subjectId,
        eventType: EVENT_TYPES.taskUpdated,
        title: `Activité modifiée : ${de} → ${vers}`,
        description: task.title,
        actor: "user",
        metadata: avecOrigine(
          { field: "activity", from: avant.activityId, to: task.activityId },
          origine,
        ),
      });
    }
    return task;
  });
}

/**
 * Coche une tâche. `completedByActor` = qui l'a cochée (user manuel, ai via
 * Relvo, system automatique). `completionMode` reflète l'origine (manual,
 * message_match, action_match) et peut être ajusté.
 */
export async function completeTask(
  db: TenantDb,
  id: string,
  completedByActor: Actor = Actor.user,
  completionMode?: CompletionMode,
  /** Ce qui dit qu'elle est faite, et le message qui le dit — quand c'est Relvo qui coche (05 §4.2) ; `source` quand l'échange le demande (M10.13). */
  origine?: {
    reason?: string | null;
    messageId?: string | null;
    source?: Origine["source"];
  },
) {
  const task = await db.$transaction(async (tx) => {
    const current = assertFound(
      await tx.task.findFirst({ where: { id } }),
      "Tâche",
    );
    if (current.status === TaskStatus.deleted) {
      throw new DomainError(
        "INVALID_STATE",
        "Une tâche supprimée ne peut pas être cochée.",
      );
    }
    const { count } = await tx.task.updateMany({
      where: { id },
      data: {
        status: TaskStatus.done,
        completedAt: new Date(),
        completedByActor,
        ...(completionMode ? { completionMode } : {}),
      },
    });
    ensureAffected(count, "Tâche");
    const task = assertFound(
      await tx.task.findFirst({ where: { id } }),
      "Tâche",
    );
    if (task.subjectId) {
      await tx.subject.updateMany({
        where: { id: task.subjectId },
        data: { lastActivityAt: new Date() },
      });
    }
    await logEvent(tx as Tx, {
      entityType: "task",
      entityId: task.id,
      taskId: task.id,
      subjectId: task.subjectId,
      messageId: origine?.messageId ?? null,
      eventType: EVENT_TYPES.taskCompleted,
      title:
        completedByActor === Actor.ai
          ? `Tâche cochée par Relvo : ${task.title}`
          : `Tâche cochée : ${task.title}`,
      description: origine?.reason ?? null,
      actor: completedByActor,
      metadata: avecOrigine(
        null,
        origine?.source ? { source: origine.source } : null,
      ),
    });
    return task;
  });
  // Le geste du dirigeant, à la main : la dernière tâche cochée règle le sujet.
  // Relvo, lui, décide de la clôture dans sa lecture (05 §5.5).
  if (completedByActor === Actor.user && task.subjectId) {
    await settleSubjectAfterLastTask(db, task.subjectId, task);
  }
  return task;
}

/**
 * LA DERNIÈRE TÂCHE COCHÉE PAR LE DIRIGEANT RÈGLE LE SUJET — sans IA (04 §10).
 * Quand il coche la dernière tâche ouverte d'un sujet ouvert, plus rien ne
 * reste à faire : ce qu'on attendait d'un tiers est arrivé — c'est le plus
 * souvent cette tâche même, une livraison, une intervention —, l'attente se
 * lève, et Relvo propose la clôture. Journalisé, réversible : rouvrir une
 * tâche retire la suggestion (`reopenTask`). Un jugement du modèle n'y
 * apporterait rien : la tâche est reliée au statut.
 */
export async function settleSubjectAfterLastTask(
  db: TenantDb,
  subjectId: string,
  task: { id: string; title: string },
): Promise<{ waitingLifted: boolean; resolutionSuggested: boolean }> {
  const rien = { waitingLifted: false, resolutionSuggested: false };
  const subject = await db.subject.findFirst({
    where: { id: subjectId, status: SubjectStatus.open },
    select: { waitingForReply: true, resolutionSuggestedAt: true },
  });
  if (!subject) return rien;
  const restantes = await db.task.count({
    where: { subjectId, status: TaskStatus.open },
  });
  if (restantes > 0) return rien;

  let waitingLifted = false;
  if (subject.waitingForReply) {
    await db.subject.updateMany({
      where: { id: subjectId },
      data: { waitingForReply: false },
    });
    await logEvent(db as Tx, {
      entityType: "subject",
      entityId: subjectId,
      subjectId,
      taskId: task.id,
      eventType: EVENT_TYPES.waitingForReplyLifted,
      title: `Plus rien à attendre : « ${task.title} » est cochée`,
      actor: Actor.system,
    });
    waitingLifted = true;
  }
  let resolutionSuggested = false;
  if (!subject.resolutionSuggestedAt) {
    await suggestResolution(db, subjectId, {
      reason: `Plus rien à faire : « ${task.title} » était la dernière tâche.`,
    });
    resolutionSuggested = true;
  }
  return { waitingLifted, resolutionSuggested };
}

/**
 * Rouvre une tâche terminée (done → open) — geste « swipe gauche » symétrique de
 * la complétion. Réinitialise les champs de complétion. Idempotent si déjà open.
 */
export async function reopenTask(db: TenantDb, id: string, origine?: Origine) {
  const task = await db.$transaction(async (tx) => {
    const current = assertFound(
      await tx.task.findFirst({ where: { id } }),
      "Tâche",
    );
    if (current.status === TaskStatus.deleted) {
      throw new DomainError(
        "INVALID_STATE",
        "Une tâche supprimée ne peut pas être rouverte.",
      );
    }
    if (current.status === TaskStatus.open) return current; // no-op idempotent
    const { count } = await tx.task.updateMany({
      where: { id },
      data: {
        status: TaskStatus.open,
        completedAt: null,
        completedByActor: null,
      },
    });
    ensureAffected(count, "Tâche");
    const task = assertFound(
      await tx.task.findFirst({ where: { id } }),
      "Tâche",
    );
    if (task.subjectId) {
      await tx.subject.updateMany({
        where: { id: task.subjectId },
        data: { lastActivityAt: new Date() },
      });
    }
    await logEvent(tx as Tx, {
      entityType: "task",
      entityId: task.id,
      taskId: task.id,
      subjectId: task.subjectId,
      eventType: EVENT_TYPES.taskReopened,
      title: `Tâche rouverte : ${task.title}`,
      actor: Actor.user,
      metadata: avecOrigine(null, origine),
    });
    return task;
  });
  // Une tâche rouverte : il reste à faire, la suggestion de clôture tombe.
  if (task.subjectId) {
    await revokeResolutionSuggestion(db, task.subjectId, {
      by: "user",
      reason: `Tâche rouverte : ${task.title}`,
    });
  }
  return task;
}

/**
 * Suppression DÉFINITIVE d'une tâche (vrai DELETE en base, pas de soft-delete).
 * Les FK `EventLog.taskId` et `Action.taskId` sont en `onDelete: SetNull` : la
 * ligne disparaît sans casser les journaux/actions existants. On consigne d'abord
 * l'évènement de suppression dans le journal du sujet (sans `taskId`, puisque la
 * tâche n'existe plus après le DELETE), pour garder une trace lisible.
 *
 * Le journal conserve la tâche TELLE QU'ELLE AVAIT ÉTÉ PROPOSÉE — source, type,
 * date, raison et provenance (02, EventLog ; 05 §9.1) : c'est ici, et nulle
 * part ailleurs, que l'original d'une tâche de Relvo survit. La fiche de clôture
 * d'un sujet validé y relit les tâches écartées.
 */
/**
 * Relvo RETIRE une tâche devenue sans objet (05 §4.2) — une intervention
 * annulée, une livraison remplacée par une autre. Seulement une tâche OUVERTE
 * que Relvo avait lui-même proposée : une tâche posée par le dirigeant n'est
 * jamais retirée par le modèle. La tâche passe `deleted` (elle disparaît des
 * listes) et le journal dit pourquoi ; rien n'est effacé en base.
 */
export async function retireTaskByAi(
  db: TenantDb,
  id: string,
  meta: { reason: string; messageId?: string | null },
) {
  return db.$transaction(async (tx) => {
    const task = assertFound(
      await tx.task.findFirst({ where: { id } }),
      "Tâche",
    );
    if (task.status !== TaskStatus.open) {
      throw new DomainError("INVALID_STATE", "Cette tâche n'est plus ouverte.");
    }
    if (task.sourceActor !== Actor.ai) {
      throw new DomainError(
        "INVALID_STATE",
        "Relvo ne retire pas une tâche posée par le dirigeant.",
      );
    }
    await tx.task.updateMany({
      where: { id },
      data: { status: TaskStatus.deleted },
    });
    await logEvent(tx as Tx, {
      entityType: "task",
      entityId: task.id,
      taskId: task.id,
      subjectId: task.subjectId,
      messageId: meta.messageId ?? null,
      eventType: EVENT_TYPES.taskRetiredByAi,
      title: `Tâche retirée par Relvo : ${task.title}`,
      description: meta.reason,
      actor: Actor.ai,
      metadata: {
        reason: meta.reason,
        proposal: {
          title: task.title,
          kind: task.kind,
          startDate: task.startDate?.toISOString().slice(0, 10) ?? null,
          metadata: readTaskMetadata(task.metadata),
        },
      },
    });
    return task;
  });
}

export async function deleteTask(db: TenantDb, id: string, origine?: Origine) {
  return db.$transaction(async (tx) => {
    const task = assertFound(
      await tx.task.findFirst({ where: { id } }),
      "Tâche",
    );
    // Ce que l'effacement va détacher d'elle (`SET NULL`) : relevé AVANT, pour
    // qu'une suppression annulée le lui rende.
    const [actions, entrees] = await Promise.all([
      tx.action.findMany({ where: { taskId: id }, select: { id: true } }),
      tx.eventLog.findMany({ where: { taskId: id }, select: { id: true } }),
    ]);
    const snapshot = snapshotOfTask(task, {
      actionIds: actions.map((a) => a.id),
      eventLogIds: entrees.map((e) => e.id),
    });
    const { count } = await tx.task.deleteMany({ where: { id } });
    ensureAffected(count, "Tâche");
    if (task.subjectId) {
      await tx.subject.updateMany({
        where: { id: task.subjectId },
        data: { lastActivityAt: new Date() },
      });
    }
    await logEvent(tx as Tx, {
      entityType: "task",
      entityId: task.id,
      subjectId: task.subjectId,
      eventType: EVENT_TYPES.taskDeleted,
      title: `Tâche supprimée : ${task.title}`,
      actor: "user",
      metadata: avecOrigine(
        {
          proposal: {
            title: task.title,
            sourceActor: task.sourceActor,
            kind: task.kind,
            startDate: task.startDate?.toISOString().slice(0, 10) ?? null,
            metadata: readTaskMetadata(task.metadata),
          },
          snapshot,
        },
        origine,
      ),
    });
    return task;
  });
}

// ─────────────────────────────────────────────────────────────
// Annuler une suppression — la tâche revient telle qu'elle était
// ─────────────────────────────────────────────────────────────

const instant = z.iso.datetime().nullable();

/**
 * L'INSTANTANÉ d'une tâche, gardé par le journal à sa suppression : la ligne
 * entière, et ce que l'effacement a détaché d'elle — ses actions (un brouillon
 * de réponse) et ses entrées de journal. C'est lui que `restoreTask` relit ; il
 * ne quitte jamais la base.
 */
export const taskSnapshotSchema = z.object({
  id: z.uuid(),
  subjectId: z.uuid().nullable(),
  /** Absente des instantanés pris avant les activités. */
  activityId: z.uuid().nullable().optional(),
  messageId: z.uuid().nullable(),
  conversationId: z.uuid().nullable(),
  title: z.string(),
  description: z.string().nullable(),
  sourceActor: actorEnum,
  kind: z.enum(TaskKind),
  status: z.enum(TaskStatus),
  completionMode: z.enum(CompletionMode),
  startDate: instant,
  startTime: instant,
  endDate: instant,
  endTime: instant,
  completedAt: instant,
  completedByActor: actorEnum.nullable(),
  metadata: z.unknown(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  actionIds: z.array(z.uuid()),
  eventLogIds: z.array(z.uuid()),
});

export type TaskSnapshot = z.infer<typeof taskSnapshotSchema>;

function snapshotOfTask(
  task: Prisma.TaskGetPayload<object>,
  detache: { actionIds: string[]; eventLogIds: string[] },
): TaskSnapshot {
  const iso = (d: Date | null) => d?.toISOString() ?? null;
  return {
    id: task.id,
    subjectId: task.subjectId,
    activityId: task.activityId,
    messageId: task.messageId,
    conversationId: task.conversationId,
    title: task.title,
    description: task.description,
    sourceActor: task.sourceActor,
    kind: task.kind,
    status: task.status,
    completionMode: task.completionMode,
    startDate: iso(task.startDate),
    startTime: iso(task.startTime),
    endDate: iso(task.endDate),
    endTime: iso(task.endTime),
    completedAt: iso(task.completedAt),
    completedByActor: task.completedByActor,
    metadata: task.metadata ?? null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    ...detache,
  };
}

/**
 * ANNULE la suppression d'une tâche : elle revient avec l'état exact qu'elle
 * avait — le même identifiant, son sujet, son message et sa conversation, son
 * état (une tâche cochée revient cochée), ses dates, sa source, sa raison et
 * sa provenance, sa date de création — et retrouve ce que l'effacement avait
 * détaché d'elle : ses actions et ses entrées de journal.
 *
 * L'instantané est relu du JOURNAL, jamais reçu de l'appelant. Un message
 * expiré depuis, une conversation disparue ne se réinventent pas : la tâche
 * revient sans eux. Et si son SUJET a été effacé depuis, elle ne revient pas :
 * le journal d'un sujet part avec lui (02, EventLog), instantané compris — un
 * sujet effacé emporte ses tâches. Journalisé.
 */
export async function restoreTask(db: TenantDb, id: string, origine?: Origine) {
  return db.$transaction(async (tx) => {
    if (await tx.task.findFirst({ where: { id }, select: { id: true } })) {
      throw new DomainError(
        "INVALID_STATE",
        "Cette tâche n'est pas supprimée.",
      );
    }
    const suppression = await tx.eventLog.findFirst({
      where: {
        eventType: EVENT_TYPES.taskDeleted,
        entityType: "task",
        entityId: id,
      },
      orderBy: { createdAt: "desc" },
      select: { metadata: true },
    });
    const lu = taskSnapshotSchema.safeParse(
      (suppression?.metadata as { snapshot?: unknown } | null)?.snapshot,
    );
    if (!lu.success || lu.data.id !== id) {
      throw new DomainError(
        "NOT_FOUND",
        "Rien ne permet de rendre cette tâche telle qu'elle était.",
      );
    }
    const s = lu.data;

    // Son message et sa conversation existent-ils encore ? Son sujet, lui,
    // existe : l'entrée de journal qu'on vient de lire serait partie avec lui.
    const [message, conversation] = await Promise.all([
      s.messageId
        ? tx.message.findFirst({
            where: { id: s.messageId },
            select: { id: true },
          })
        : null,
      s.conversationId
        ? tx.conversation.findFirst({
            where: { id: s.conversationId },
            select: { id: true },
          })
        : null,
    ]);
    // Son activité (M36.4) : avec un sujet, la base pose celle du sujet. Sans
    // sujet, la sienne si elle existe encore ; sinon la première du compte —
    // une activité supprimée a envoyé ce qu'elle portait dans une autre.
    const activite = s.subjectId
      ? null
      : ((s.activityId
          ? await tx.activity.findFirst({
              where: { id: s.activityId },
              select: { id: true },
            })
          : null) ??
        (await tx.activity.findFirst({
          orderBy: { position: "asc" },
          select: { id: true },
        })));
    const date = (v: string | null) => (v ? new Date(v) : null);
    const task = await tx.task.create({
      data: {
        id: s.id,
        subjectId: s.subjectId,
        activityId: activite?.id ?? null,
        messageId: message?.id ?? null,
        conversationId: conversation?.id ?? null,
        title: s.title,
        description: s.description,
        sourceActor: s.sourceActor,
        kind: s.kind,
        status: s.status,
        completionMode: s.completionMode,
        startDate: date(s.startDate),
        startTime: date(s.startTime),
        endDate: date(s.endDate),
        endTime: date(s.endTime),
        completedAt: date(s.completedAt),
        completedByActor: s.completedByActor,
        ...(s.metadata != null
          ? { metadata: s.metadata as Prisma.InputJsonValue }
          : {}),
        createdAt: new Date(s.createdAt),
        updatedAt: new Date(s.updatedAt),
      } as Prisma.TaskUncheckedCreateInput,
    });
    // Ce que l'effacement avait détaché — seulement ce qui est resté libre.
    if (s.actionIds.length) {
      await tx.action.updateMany({
        where: { id: { in: s.actionIds }, taskId: null },
        data: { taskId: task.id },
      });
    }
    if (s.eventLogIds.length) {
      await tx.eventLog.updateMany({
        where: { id: { in: s.eventLogIds }, taskId: null },
        data: { taskId: task.id },
      });
    }
    if (task.subjectId) {
      await tx.subject.updateMany({
        where: { id: task.subjectId },
        data: { lastActivityAt: new Date() },
      });
    }
    await logEvent(tx as Tx, {
      entityType: "task",
      entityId: task.id,
      taskId: task.id,
      subjectId: task.subjectId,
      eventType: EVENT_TYPES.taskRestored,
      title: `Suppression annulée : ${task.title}`,
      actor: Actor.user,
      metadata: avecOrigine(null, origine),
    });
    return task;
  });
}
