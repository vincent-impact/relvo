// L'AFFECTATION À LA MAIN (M30.5) — les deux gestes par lesquels le dirigeant
// corrige le rangement d'une conversation : DÉLIER sort d'un sujet les messages
// d'une conversation, ATTACHER fait entrer des messages choisis dans un sujet.
// L'appartenance vit sur le message : ces gestes déplacent des MESSAGES, et
// rien d'autre ne décide.
//
//   · Pièces et tâches suivent leurs messages.
//   · Délier ne crée un sujet que si ce qu'il sort est vivant — l'actualité de
//     la conversation portait ce sujet, ou une tâche est encore ouverte. Le
//     sujet naît dans le dossier de l'ancien ; la lecture le corrigera.
//   · Une conversation déliée d'un sujet n'y revient plus d'elle-même
//     (`Conversation.sujetsDelies`) : la lecture ne le lui propose plus, et
//     refuserait d'y ranger. Seul le dirigeant l'y ramène, en y attachant de
//     nouveau des messages.
//   · Chaque geste est journalisé sur le sujet ; délier se défait
//     (`annulerDeliaison`).
//
// Les deux valent pour toute conversation, e-mail ou messagerie, que le compte
// soit basculé ou non.

import { z } from "zod";
import type { Prisma } from "../generated/prisma/client";
import {
  Actor,
  ConversationType,
  MessageStatus,
  SubjectStatus,
  TaskStatus,
} from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { DomainError, assertFound } from "./errors";
import { EVENT_TYPES, type Origine, avecOrigine, logEvent } from "./events";
import type { TenantCreate } from "./helpers";
import { createSubject, reopenSubject } from "./subjects";

type Date3 = { receivedAt: Date | null; sentAt: Date | null; createdAt: Date };
const dateDe = (m: Date3) => m.receivedAt ?? m.sentAt ?? m.createdAt;

/** Le premier et le dernier d'une liste de messages, dans l'ordre du temps. */
function bornes<M extends Date3 & { id: string }>(messages: readonly M[]) {
  const tries = [...messages].sort(
    (a, b) =>
      dateDe(a).getTime() - dateDe(b).getTime() ||
      a.createdAt.getTime() - b.createdAt.getTime(),
  );
  return {
    premier: tries[0] ?? null,
    dernier: tries[tries.length - 1] ?? null,
  };
}

/**
 * Le lien d'inventaire d'un sujet à une conversation. Sur la messagerie il est
 * posé FERMÉ (début et fin) : attacher des messages choisis n'ouvre pas une
 * écoute. Sur l'e-mail il n'a pas de fin, comme tout lien e-mail.
 */
async function poserLeLien(
  tx: Tx,
  a: {
    subjectId: string;
    conversationId: string;
    type: ConversationType;
    premierId: string | null;
    dernierId: string | null;
  },
) {
  const deja = await tx.subjectConversation.findFirst({
    where: { subjectId: a.subjectId, conversationId: a.conversationId },
    select: { id: true },
  });
  if (deja) return;
  await tx.subjectConversation.create({
    data: {
      subjectId: a.subjectId,
      conversationId: a.conversationId,
      anchorMessageId: a.premierId,
      closingMessageId:
        a.type === ConversationType.email_subject ? null : a.dernierId,
    } satisfies TenantCreate<Prisma.SubjectConversationUncheckedCreateInput> as Prisma.SubjectConversationUncheckedCreateInput,
  });
}

// ─────────────────────────────────────────────────────────────
// Délier
// ─────────────────────────────────────────────────────────────

export const delierConversationSchema = z.object({
  subjectId: z.uuid(),
  conversationId: z.uuid(),
});

export type DelierConversationResult = {
  subjectId: string;
  conversationId: string;
  /** Les messages sortis du sujet, et les tâches qui les ont suivis. */
  messageIds: string[];
  taskIds: string[];
  /** Le sujet né de ce qui sortait vivant — null si rien n'en demandait un. */
  sujetCree: { id: string; reference: string; title: string } | null;
  /** L'actualité de la conversation portait le sujet quitté. */
  actualiteReprise: boolean;
  /** Le lien d'avant, pour le reposer tel quel si le geste s'annule. */
  lien: {
    anchorMessageId: string | null;
    closingMessageId: string | null;
  } | null;
};

/**
 * DÉLIE une conversation d'un sujet : ses messages en sortent, leurs pièces et
 * leurs tâches avec eux, le lien d'inventaire disparaît, et la conversation
 * retient qu'elle n'y revient plus d'elle-même. Si ce qui sort est vivant, un
 * sujet naît pour le porter.
 */
export async function delierConversation(
  db: TenantDb,
  input: z.input<typeof delierConversationSchema>,
  origine?: Origine,
): Promise<DelierConversationResult> {
  const { subjectId, conversationId } = delierConversationSchema.parse(input);
  const [sujet, conversation, messages, lien] = await Promise.all([
    db.subject.findFirst({
      where: { id: subjectId },
      select: { id: true, title: true, folderId: true },
    }),
    db.conversation.findFirst({
      where: { id: conversationId },
      select: {
        id: true,
        title: true,
        type: true,
        contactId: true,
        sujetsDelies: true,
        actualiteTitle: true,
        actualiteSummary: true,
        actualiteSubjectId: true,
      },
    }),
    db.message.findMany({
      where: { conversationId, subjectId },
      select: { id: true, receivedAt: true, sentAt: true, createdAt: true },
    }),
    db.subjectConversation.findFirst({
      where: { subjectId, conversationId },
      select: { id: true, anchorMessageId: true, closingMessageId: true },
    }),
  ]);
  assertFound(sujet, "Sujet");
  const conv = assertFound(conversation, "Conversation");
  if (messages.length === 0 && !lien) {
    throw new DomainError(
      "NOT_FOUND",
      "Cette conversation n'est pas dans ce sujet.",
    );
  }
  const messageIds = messages.map((m) => m.id);
  const taches = messageIds.length
    ? await db.task.findMany({
        where: { subjectId, messageId: { in: messageIds } },
        select: { id: true, title: true, status: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      })
    : [];
  const ouvertes = taches.filter((t) => t.status === TaskStatus.open);
  const actualiteReprise =
    conv.actualiteSubjectId === subjectId && !!conv.actualiteTitle;

  // Ce qui sort est-il vivant ? Alors un sujet naît pour le porter.
  const sujetCree =
    messageIds.length > 0 && (actualiteReprise || ouvertes.length > 0)
      ? await createSubject(db, {
          title: (actualiteReprise
            ? conv.actualiteTitle!
            : ouvertes[0]!.title
          ).slice(0, 200),
          summary: actualiteReprise ? conv.actualiteSummary : null,
          folderId: sujet!.folderId,
          contactIds: conv.contactId ? [conv.contactId] : [],
          createdByActor: Actor.ai,
        })
      : null;
  const vers = sujetCree?.id ?? null;
  const { premier, dernier } = bornes(messages);

  await db.$transaction(async (tx) => {
    // Les pièces d'abord, tant que leurs messages désignent encore le sujet.
    await tx.attachment.updateMany({
      where: { message: { is: { conversationId, subjectId } } },
      data: { subjectId: vers },
    });
    await tx.message.updateMany({
      where: { conversationId, subjectId },
      data: {
        subjectId: vers,
        status: vers ? MessageStatus.linked : MessageStatus.received,
      },
    });
    if (taches.length > 0) {
      await tx.task.updateMany({
        where: { id: { in: taches.map((t) => t.id) } },
        data: { subjectId: vers },
      });
    }
    await tx.subjectConversation.deleteMany({
      where: { subjectId, conversationId },
    });
    if (vers) {
      await poserLeLien(tx as Tx, {
        subjectId: vers,
        conversationId,
        type: conv.type,
        premierId: premier?.id ?? null,
        dernierId: dernier?.id ?? null,
      });
    }
    await tx.conversation.updateMany({
      where: { id: conversationId },
      data: {
        sujetsDelies: [...new Set([...conv.sujetsDelies, subjectId])],
        ...(actualiteReprise ? { actualiteSubjectId: vers } : {}),
      },
    });
    await logEvent(tx as Tx, {
      entityType: "subject",
      entityId: subjectId,
      subjectId,
      eventType: EVENT_TYPES.conversationDetached,
      title: `Conversation détachée — ${conv.title}`,
      actor: Actor.user,
      metadata: avecOrigine(
        {
          conversationId,
          messages: messageIds.length,
          taches: taches.length,
          sujetCree: vers,
        },
        origine,
      ),
    });
  });

  return {
    subjectId,
    conversationId,
    messageIds,
    taskIds: taches.map((t) => t.id),
    sujetCree: sujetCree
      ? {
          id: sujetCree.id,
          reference: sujetCree.reference,
          title: sujetCree.title,
        }
      : null,
    actualiteReprise,
    lien: lien
      ? {
          anchorMessageId: lien.anchorMessageId,
          closingMessageId: lien.closingMessageId,
        }
      : null,
  };
}

export const annulerDeliaisonSchema = z.object({
  subjectId: z.uuid(),
  conversationId: z.uuid(),
  messageIds: z.array(z.uuid()).max(5_000),
  taskIds: z.array(z.uuid()).max(5_000),
  sujetCreeId: z.uuid().nullable(),
  actualiteReprise: z.boolean(),
  lien: z
    .object({
      anchorMessageId: z.uuid().nullable(),
      closingMessageId: z.uuid().nullable(),
    })
    .nullable(),
});

/**
 * ANNULE une déliaison — le toast du geste : les messages retournent dans le
 * sujet, leurs pièces et leurs tâches avec eux, le lien d'avant est reposé, la
 * conversation oublie qu'elle avait été déliée, et le sujet né du geste
 * disparaît s'il ne porte plus rien. Ne ramène que ce qui est resté là où le
 * geste l'avait mis.
 */
export async function annulerDeliaison(
  db: TenantDb,
  input: z.input<typeof annulerDeliaisonSchema>,
): Promise<{ messages: number }> {
  const data = annulerDeliaisonSchema.parse(input);
  const { subjectId, conversationId } = data;
  const [sujet, conversation] = await Promise.all([
    db.subject.findFirst({ where: { id: subjectId }, select: { id: true } }),
    db.conversation.findFirst({
      where: { id: conversationId },
      select: {
        id: true,
        title: true,
        sujetsDelies: true,
        actualiteSubjectId: true,
      },
    }),
  ]);
  assertFound(sujet, "Sujet");
  const conv = assertFound(conversation, "Conversation");
  // Là où le geste les avait mis : dans le sujet né de lui, ou sans sujet.
  const laOuIlsSont = {
    id: { in: data.messageIds },
    conversationId,
    subjectId: data.sujetCreeId,
  } satisfies Prisma.MessageWhereInput;

  return db.$transaction(async (tx) => {
    const revenus = await tx.message.findMany({
      where: laOuIlsSont,
      select: { id: true },
    });
    const ids = revenus.map((m) => m.id);
    if (ids.length > 0) {
      await tx.attachment.updateMany({
        where: { messageId: { in: ids } },
        data: { subjectId },
      });
      await tx.message.updateMany({
        where: { id: { in: ids } },
        data: { subjectId, status: MessageStatus.linked },
      });
      await tx.task.updateMany({
        where: {
          id: { in: data.taskIds },
          messageId: { in: ids },
          subjectId: data.sujetCreeId,
        },
        data: { subjectId },
      });
    }
    const deja = await tx.subjectConversation.findFirst({
      where: { subjectId, conversationId },
      select: { id: true },
    });
    if (!deja && (data.lien || ids.length > 0)) {
      const bornesLa = [
        data.lien?.anchorMessageId,
        data.lien?.closingMessageId,
      ].filter((id): id is string => !!id);
      const presents = new Set(
        bornesLa.length
          ? (
              await tx.message.findMany({
                where: { id: { in: bornesLa } },
                select: { id: true },
              })
            ).map((m) => m.id)
          : [],
      );
      const garde = (id: string | null | undefined) =>
        id && presents.has(id) ? id : null;
      await tx.subjectConversation.create({
        data: {
          subjectId,
          conversationId,
          anchorMessageId: garde(data.lien?.anchorMessageId),
          closingMessageId: garde(data.lien?.closingMessageId),
        } satisfies TenantCreate<Prisma.SubjectConversationUncheckedCreateInput> as Prisma.SubjectConversationUncheckedCreateInput,
      });
    }
    await tx.conversation.updateMany({
      where: { id: conversationId },
      data: {
        sujetsDelies: conv.sujetsDelies.filter((id) => id !== subjectId),
        ...(data.actualiteReprise &&
        conv.actualiteSubjectId === data.sujetCreeId
          ? { actualiteSubjectId: subjectId }
          : {}),
      },
    });
    // Le sujet né du geste ne reste que s'il porte encore quelque chose.
    if (data.sujetCreeId) {
      await tx.subject.deleteMany({
        where: {
          id: data.sujetCreeId,
          messages: { none: {} },
          tasks: { none: {} },
        },
      });
    }
    await logEvent(tx as Tx, {
      entityType: "subject",
      entityId: subjectId,
      subjectId,
      eventType: EVENT_TYPES.conversationAttached,
      title: `Détachement annulé — ${conv.title}`,
      actor: Actor.user,
      metadata: { conversationId, messages: ids.length, annulation: true },
    });
    return { messages: ids.length };
  });
}

// ─────────────────────────────────────────────────────────────
// Attacher
// ─────────────────────────────────────────────────────────────

export const attacherMessagesSchema = z
  .object({
    conversationId: z.uuid(),
    messageIds: z
      .array(z.uuid())
      .min(1, "Choisir au moins un message")
      .max(500),
    /** Un sujet existant… */
    subjectId: z.uuid().optional().nullable(),
    /** … ou un sujet à ouvrir. */
    nouveau: z
      .object({
        title: z.string().trim().min(1, "Titre requis").max(200),
        folderId: z.uuid().optional().nullable(),
      })
      .optional()
      .nullable(),
  })
  .refine((d) => !!d.subjectId !== !!d.nouveau, {
    message: "Un sujet existant, ou un sujet à ouvrir.",
    path: ["subjectId"],
  });

export type AttacherMessagesResult = {
  subjectId: string;
  reference: string;
  title: string;
  /** Le sujet est né du geste. */
  cree: boolean;
  /** Messages entrés dans le sujet (ceux qui y étaient déjà ne comptent pas). */
  messages: number;
  taches: number;
};

/**
 * ATTACHE des messages choisis d'une conversation à un sujet — existant, ou
 * ouvert pour l'occasion. Un message qui portait un autre sujet le quitte.
 * Pièces et tâches suivent. Un sujet fermé ne reçoit rien ; un sujet validé se
 * rouvre si une tâche ouverte y entre. La conversation n'est plus « déliée »
 * de ce sujet, et son actualité le prend si elle n'en avait pas et que son
 * dernier message y entre.
 */
export async function attacherMessages(
  db: TenantDb,
  input: z.input<typeof attacherMessagesSchema>,
  origine?: Origine,
): Promise<AttacherMessagesResult> {
  const data = attacherMessagesSchema.parse(input);
  const { conversationId } = data;
  const [conversation, choisis] = await Promise.all([
    db.conversation.findFirst({
      where: { id: conversationId },
      select: {
        id: true,
        title: true,
        type: true,
        contactId: true,
        lastMessageId: true,
        sujetsDelies: true,
        actualiteTitle: true,
        actualiteSubjectId: true,
      },
    }),
    db.message.findMany({
      where: {
        id: { in: data.messageIds },
        conversationId,
        status: { not: MessageStatus.ignored },
      },
      select: {
        id: true,
        subjectId: true,
        receivedAt: true,
        sentAt: true,
        createdAt: true,
      },
    }),
  ]);
  const conv = assertFound(conversation, "Conversation");
  if (choisis.length === 0) {
    throw new DomainError(
      "VALIDATION",
      "Aucun de ces messages n'est dans cette conversation.",
    );
  }

  const existant = data.subjectId
    ? assertFound(
        await db.subject.findFirst({
          where: { id: data.subjectId },
          select: {
            id: true,
            reference: true,
            title: true,
            status: true,
            contactIds: true,
          },
        }),
        "Sujet",
      )
    : null;
  if (existant?.status === SubjectStatus.closed) {
    throw new DomainError(
      "INVALID_STATE",
      "Un sujet fermé ne reçoit plus de messages.",
    );
  }
  const sujet =
    existant ??
    (await createSubject(
      db,
      {
        title: data.nouveau!.title,
        folderId: data.nouveau!.folderId ?? null,
        contactIds: conv.contactId ? [conv.contactId] : [],
        createdByActor: Actor.user,
      },
      origine,
    ));
  const entrants = choisis.filter((m) => m.subjectId !== sujet.id);
  const ids = entrants.map((m) => m.id);
  const quittes = [
    ...new Set(
      entrants.map((m) => m.subjectId).filter((id): id is string => !!id),
    ),
  ];
  const taches = ids.length
    ? await db.task.findMany({
        where: { messageId: { in: ids } },
        select: { id: true, status: true },
      })
    : [];
  const { premier, dernier } = bornes(choisis);

  await db.$transaction(async (tx) => {
    if (ids.length > 0) {
      await tx.attachment.updateMany({
        where: { messageId: { in: ids } },
        data: { subjectId: sujet.id },
      });
      await tx.message.updateMany({
        where: { id: { in: ids } },
        data: { subjectId: sujet.id, status: MessageStatus.linked },
      });
      if (taches.length > 0) {
        await tx.task.updateMany({
          where: { id: { in: taches.map((t) => t.id) } },
          data: { subjectId: sujet.id },
        });
      }
    }
    await poserLeLien(tx as Tx, {
      subjectId: sujet.id,
      conversationId,
      type: conv.type,
      premierId: premier?.id ?? null,
      dernierId: dernier?.id ?? null,
    });
    // Un sujet quitté qui ne porte plus aucun message d'ici n'y est plus lié.
    for (const quitte of quittes) {
      const reste = await tx.message.findFirst({
        where: { conversationId, subjectId: quitte },
        select: { id: true },
      });
      if (!reste) {
        await tx.subjectConversation.deleteMany({
          where: { subjectId: quitte, conversationId },
        });
      }
    }
    const prendLActualite =
      !!conv.actualiteTitle &&
      (conv.actualiteSubjectId === null ||
        quittes.includes(conv.actualiteSubjectId)) &&
      !!conv.lastMessageId &&
      choisis.some((m) => m.id === conv.lastMessageId);
    await tx.conversation.updateMany({
      where: { id: conversationId },
      data: {
        sujetsDelies: conv.sujetsDelies.filter((id) => id !== sujet.id),
        ...(prendLActualite ? { actualiteSubjectId: sujet.id } : {}),
      },
    });
    const contactIds =
      existant &&
      conv.contactId &&
      !existant.contactIds.includes(conv.contactId)
        ? [...existant.contactIds, conv.contactId]
        : null;
    await tx.subject.updateMany({
      where: { id: sujet.id },
      data: {
        lastActivityAt: new Date(),
        ...(contactIds ? { contactIds } : {}),
      },
    });
    await logEvent(tx as Tx, {
      entityType: "subject",
      entityId: sujet.id,
      subjectId: sujet.id,
      eventType: EVENT_TYPES.conversationAttached,
      title: `Messages attachés — ${conv.title}`,
      actor: Actor.user,
      metadata: avecOrigine(
        {
          conversationId,
          messages: ids.length,
          taches: taches.length,
          depuis: quittes,
        },
        origine,
      ),
    });
  });

  // Un sujet validé se rouvre si une tâche ouverte y entre.
  if (
    existant?.status === SubjectStatus.validated &&
    taches.some((t) => t.status === TaskStatus.open)
  ) {
    await reopenSubject(db, sujet.id, Actor.user);
  }

  return {
    subjectId: sujet.id,
    reference: sujet.reference,
    title: sujet.title,
    cree: !existant,
    messages: ids.length,
    taches: taches.length,
  };
}
