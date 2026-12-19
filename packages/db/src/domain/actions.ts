import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import { ActionStatus, ActionType } from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { assertFound } from "./errors";
import { avecOrigine, EVENT_TYPES, logEvent, type Origine } from "./events";
import { ensureAffected } from "./helpers";
import { noterAuReleve } from "./releve";
import { taskProvenanceSchema } from "./tasks";

// Domaine Actions (M3.11). Une Action trace une opération concrète (typiquement
// l'envoi d'un message). Le brouillon préparé par Relvo vit dans `payload`
// (destinataire, canal, contenu) avec status=open ; il n'est pas un message tant
// qu'il n'est pas envoyé (cf. invariant n°9).

/** Payload d'un brouillon de réponse send_message. */
export const draftReplySchema = z.object({
  /** Le sujet de la tâche ; aucun quand elle n'en a pas (M32.7). */
  subjectId: z.uuid().optional().nullable(),
  taskId: z.uuid().optional().nullable(),
  to: z.string().trim().min(1).max(320),
  channel: z.string().trim().max(40).optional(),
  content: z.string(),
  title: z.string().trim().max(300).optional(),
  /** La conversation dans laquelle le brouillon se répond (M7.7). */
  conversationId: z.uuid().optional().nullable(),
  /**
   * Les CITATIONS du brouillon (05 §10.4) : les instructions, documents ou
   * précédents sur lesquels Relvo s'est appuyé — même forme que la provenance
   * d'une tâche, résolue par le pipeline contre ce que le modèle a lu. Vide
   * quand le texte ne s'appuie sur rien de connu.
   */
  sources: z.array(taskProvenanceSchema).max(5).optional(),
});

export type DraftReplyInput = z.infer<typeof draftReplySchema>;

/**
 * Prépare un brouillon de réponse (Action send_message, status=open). Le
 * brouillon atterrit ensuite dans le composer ; il n'est jamais envoyé d'office.
 */
export async function createDraftReply(
  db: TenantDb,
  input: DraftReplyInput,
  origine?: Origine,
) {
  const data = draftReplySchema.parse(input);
  return db.$transaction(async (tx) => {
    if (data.subjectId) {
      assertFound(
        await tx.subject.findFirst({ where: { id: data.subjectId } }),
        "Sujet",
      );
    }
    const action = await tx.action.create({
      data: {
        subjectId: data.subjectId ?? null,
        taskId: data.taskId ?? null,
        type: ActionType.send_message,
        title: data.title ?? "Réponse préparée",
        status: ActionStatus.open,
        payload: {
          to: data.to,
          channel: data.channel ?? null,
          content: data.content,
          conversationId: data.conversationId ?? null,
          sources: data.sources ?? [],
        } as Prisma.InputJsonValue,
      } as Prisma.ActionUncheckedCreateInput,
    });
    await logEvent(tx as Tx, {
      entityType: "action",
      entityId: action.id,
      actionId: action.id,
      subjectId: action.subjectId,
      taskId: action.taskId,
      eventType: EVENT_TYPES.actionDraftPrepared,
      title: "Réponse préparée",
      description: data.sources?.length
        ? `D'après ${data.sources.map((x) => x.libelle).join(", ")}`
        : undefined,
      actor: "ai",
      metadata: avecOrigine({ sources: data.sources ?? [] }, origine),
    });
    // Le relevé du jour (M47.1) : une réponse préparée de plus.
    await noterAuReleve(tx as Tx, { reponsesPreparees: 1 });
    return action;
  });
}

export async function cancelAction(
  db: TenantDb,
  id: string,
  origine?: Origine,
) {
  return db.$transaction(async (tx) => {
    const { count } = await tx.action.updateMany({
      where: { id },
      data: { status: ActionStatus.cancelled },
    });
    ensureAffected(count, "Action");
    const action = assertFound(
      await tx.action.findFirst({ where: { id } }),
      "Action",
    );
    await logEvent(tx as Tx, {
      entityType: "action",
      entityId: action.id,
      actionId: action.id,
      subjectId: action.subjectId,
      eventType: EVENT_TYPES.actionCancelled,
      title: `Action annulée : ${action.title}`,
      actor: "user",
      metadata: avecOrigine(null, origine),
    });
    return action;
  });
}

/** Les sources d'un brouillon, lues depuis son payload sans lui faire confiance (un brouillon d'avant la tranche 8 n'en a pas). */
export function readDraftSources(payload: unknown) {
  const parsed = z
    .object({ sources: z.array(taskProvenanceSchema) })
    .safeParse(payload);
  return parsed.success ? parsed.data.sources : [];
}
