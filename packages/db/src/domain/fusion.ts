// DEUX SUJETS PROCHES, ET LEUR FUSION (M32.13, M32.14).
//
// Quand la lecture trouve un lien FAIBLE entre un message et un sujet ouvert,
// elle ne rattache pas : elle ouvre un sujet et le marque « proche de »
// l'autre (`Subject.procheDeId`). Le dirigeant tranche, depuis la fiche :
//
//   · « Ce n'est pas lié » retire la marque (`ecarterProche`) ;
//   · « Fusionner » fait passer les messages, les tâches et les pièces du plus
//     RÉCENT dans le plus ANCIEN, qui garde son titre et son dossier ; le
//     récent disparaît (`fusionnerSujets`). Le geste se fait aussi entre deux
//     sujets que Relvo n'a pas rapprochés.
//
// RELVO NE FUSIONNE JAMAIS SEUL. Le geste est journalisé sur le sujet gardé,
// avec de quoi le défaire (`annulerFusion`) : la ligne entière du sujet
// absorbé, et ce qui en venait.

import { z } from "zod";
import type { Prisma } from "../generated/prisma/client";
import { Actor, SubjectStatus } from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { DomainError, assertFound } from "./errors";
import { EVENT_TYPES, type Origine, avecOrigine, logEvent } from "./events";
import type { TenantCreate } from "./helpers";

const ids = <T extends { id: string }>(rows: readonly T[]) =>
  rows.map((r) => r.id);

const traceFusionSchema = z.object({
  version: z.literal(1),
  garde: z.object({
    id: z.uuid(),
    status: z.enum(SubjectStatus),
    labels: z.array(z.string()),
    contactIds: z.array(z.uuid()),
    procheDeId: z.uuid().nullable(),
    closedAt: z.string().nullable(),
    resolvedAt: z.string().nullable(),
  }),
  /** La ligne entière du sujet absorbé, telle qu'elle était. */
  absorbe: z.looseObject({
    id: z.uuid(),
    reference: z.string(),
    title: z.string(),
    folderId: z.uuid().nullable(),
    sourceChannelId: z.uuid().nullable().optional(),
    procheDeId: z.uuid().nullable(),
  }),
  messages: z.array(z.uuid()),
  taches: z.array(z.uuid()),
  pieces: z.array(z.uuid()),
  actions: z.array(z.uuid()),
  journal: z.array(z.uuid()),
  questions: z.array(z.uuid()),
  questionsNees: z.array(z.uuid()),
  /** Les liens du sujet absorbé à ses conversations, tels qu'ils étaient. */
  liens: z.array(
    z.object({
      conversationId: z.uuid(),
      anchorMessageId: z.uuid().nullable(),
      closingMessageId: z.uuid().nullable(),
      createdAt: z.string(),
      /** Le sujet gardé n'avait pas de lien à cette conversation : la fusion lui en a donné un. */
      donne: z.boolean(),
    }),
  ),
  /** Les conversations dont l'actualité portait le sujet absorbé. */
  actualites: z.array(z.uuid()),
  /** Les sujets marqués « proches de » lui. */
  proches: z.array(z.uuid()),
});
type TraceFusion = z.infer<typeof traceFusionSchema>;

export const fusionnerSujetsSchema = z
  .object({ subjectId: z.uuid(), autreId: z.uuid() })
  .refine((d) => d.subjectId !== d.autreId, {
    message: "Un sujet ne se fusionne pas avec lui-même.",
    path: ["autreId"],
  });

export type FusionResult = {
  /** Le plus ancien : il garde son titre et son dossier. */
  garde: { id: string; reference: string; title: string };
  /** Le plus récent : il a disparu. */
  absorbe: { id: string; title: string };
  /** L'entrée de journal de la fusion : c'est par elle qu'elle s'annule. */
  eventId: string;
  messages: number;
  taches: number;
};

/**
 * FUSIONNE deux sujets : tout ce que porte le plus récent passe dans le plus
 * ancien, puis le récent disparaît. Un sujet fermé ne se fusionne pas. Un
 * sujet validé qui absorbe un sujet ouvert se rouvre : il a de nouveau du
 * travail.
 */
export async function fusionnerSujets(
  db: TenantDb,
  input: z.input<typeof fusionnerSujetsSchema>,
  origine?: Origine,
): Promise<FusionResult> {
  const data = fusionnerSujetsSchema.parse(input);
  return db.$transaction(
    async (tx) => {
      const [a, b] = await Promise.all([
        tx.subject.findFirst({ where: { id: data.subjectId } }),
        tx.subject.findFirst({ where: { id: data.autreId } }),
      ]);
      const un = assertFound(a, "Sujet");
      const deux = assertFound(b, "Sujet");
      if (
        un.status === SubjectStatus.closed ||
        deux.status === SubjectStatus.closed
      ) {
        throw new DomainError(
          "INVALID_STATE",
          "Un sujet fermé ne se fusionne pas.",
        );
      }
      const plusAncien =
        un.openedAt.getTime() - deux.openedAt.getTime() ||
        un.createdAt.getTime() - deux.createdAt.getTime();
      const [garde, absorbe] = plusAncien <= 0 ? [un, deux] : [deux, un];
      const deLui = { subjectId: absorbe.id };

      const [
        messages,
        taches,
        pieces,
        actions,
        journal,
        questions,
        questionsNees,
        liens,
        liensGardes,
        actualites,
        proches,
      ] = await Promise.all([
        tx.message.findMany({ where: deLui, select: { id: true } }),
        tx.task.findMany({ where: deLui, select: { id: true } }),
        tx.attachment.findMany({ where: deLui, select: { id: true } }),
        tx.action.findMany({ where: deLui, select: { id: true } }),
        tx.eventLog.findMany({ where: deLui, select: { id: true } }),
        tx.relvoQuestion.findMany({ where: deLui, select: { id: true } }),
        tx.relvoQuestion.findMany({
          where: { originSubjectId: absorbe.id },
          select: { id: true },
        }),
        tx.subjectConversation.findMany({ where: deLui }),
        tx.subjectConversation.findMany({
          where: { subjectId: garde.id },
          select: { conversationId: true },
        }),
        tx.conversation.findMany({
          where: { actualiteSubjectId: absorbe.id },
          select: { id: true },
        }),
        tx.subject.findMany({
          where: { procheDeId: absorbe.id, id: { not: garde.id } },
          select: { id: true },
        }),
      ]);
      const dejaLiees = new Set(liensGardes.map((l) => l.conversationId));

      // Les pièces d'abord, comme partout où un message change de sujet.
      await tx.attachment.updateMany({
        where: deLui,
        data: { subjectId: garde.id },
      });
      await tx.message.updateMany({
        where: deLui,
        data: { subjectId: garde.id },
      });
      await tx.task.updateMany({ where: deLui, data: { subjectId: garde.id } });
      await tx.action.updateMany({
        where: deLui,
        data: { subjectId: garde.id },
      });
      await tx.eventLog.updateMany({
        where: deLui,
        data: { subjectId: garde.id },
      });
      await tx.relvoQuestion.updateMany({
        where: deLui,
        data: { subjectId: garde.id },
      });
      await tx.relvoQuestion.updateMany({
        where: { originSubjectId: absorbe.id },
        data: { originSubjectId: garde.id },
      });
      // Les liens aux conversations : ceux que le sujet gardé n'avait pas lui
      // reviennent ; les doublons partent avec le sujet absorbé.
      for (const l of liens) {
        if (dejaLiees.has(l.conversationId)) continue;
        await tx.subjectConversation.updateMany({
          where: { id: l.id },
          data: { subjectId: garde.id },
        });
      }
      await tx.conversation.updateMany({
        where: { actualiteSubjectId: absorbe.id },
        data: { actualiteSubjectId: garde.id },
      });
      await tx.subject.updateMany({
        where: { procheDeId: absorbe.id, id: { not: garde.id } },
        data: { procheDeId: garde.id },
      });

      const rouvre =
        garde.status === SubjectStatus.validated &&
        absorbe.status === SubjectStatus.open;
      await tx.subject.updateMany({
        where: { id: garde.id },
        data: {
          labels: [...new Set([...garde.labels, ...absorbe.labels])],
          contactIds: [
            ...new Set([...garde.contactIds, ...absorbe.contactIds]),
          ],
          procheDeId: garde.procheDeId === absorbe.id ? null : garde.procheDeId,
          lastActivityAt: new Date(),
          ...(rouvre
            ? { status: SubjectStatus.open, closedAt: null, resolvedAt: null }
            : {}),
        },
      });
      await tx.subject.deleteMany({ where: { id: absorbe.id } });

      const trace: TraceFusion = {
        version: 1,
        garde: {
          id: garde.id,
          status: garde.status,
          labels: garde.labels,
          contactIds: garde.contactIds,
          procheDeId: garde.procheDeId,
          closedAt: garde.closedAt?.toISOString() ?? null,
          resolvedAt: garde.resolvedAt?.toISOString() ?? null,
        },
        absorbe: JSON.parse(JSON.stringify(absorbe)) as TraceFusion["absorbe"],
        messages: ids(messages),
        taches: ids(taches),
        pieces: ids(pieces),
        actions: ids(actions),
        journal: ids(journal),
        questions: ids(questions),
        questionsNees: ids(questionsNees),
        liens: liens.map((l) => ({
          conversationId: l.conversationId,
          anchorMessageId: l.anchorMessageId,
          closingMessageId: l.closingMessageId,
          createdAt: l.createdAt.toISOString(),
          donne: !dejaLiees.has(l.conversationId),
        })),
        actualites: ids(actualites),
        proches: ids(proches),
      };
      const evenement = await logEvent(tx as Tx, {
        entityType: "subject",
        entityId: garde.id,
        subjectId: garde.id,
        eventType: EVENT_TYPES.subjectsMerged,
        title: `Sujet fusionné — « ${absorbe.title} » rejoint ce sujet`,
        actor: Actor.user,
        metadata: avecOrigine(trace, origine),
      });
      return {
        garde: {
          id: garde.id,
          reference: garde.reference,
          title: garde.title,
        },
        absorbe: { id: absorbe.id, title: absorbe.title },
        eventId: evenement.id,
        messages: messages.length,
        taches: taches.length,
      };
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

/**
 * ANNULE une fusion — le toast du geste : le sujet absorbé renaît tel qu'il
 * était, et ce qui venait de lui lui revient. Ne ramène que ce qui est encore
 * dans le sujet gardé. Une fusion déjà annulée ne s'annule pas deux fois.
 */
export async function annulerFusion(
  db: TenantDb,
  eventId: string,
): Promise<{ subjectId: string; messages: number }> {
  return db.$transaction(
    async (tx) => {
      const evenement = assertFound(
        await tx.eventLog.findFirst({
          where: { id: eventId, eventType: EVENT_TYPES.subjectsMerged },
          select: { id: true, subjectId: true, metadata: true },
        }),
        "Fusion",
      );
      const trace = traceFusionSchema.parse(evenement.metadata);
      const garde = assertFound(
        await tx.subject.findFirst({
          where: { id: trace.garde.id },
          select: { id: true },
        }),
        "Sujet",
      );
      if (
        await tx.subject.findFirst({
          where: { id: trace.absorbe.id },
          select: { id: true },
        })
      ) {
        throw new DomainError("CONFLICT", "Cette fusion est déjà annulée.");
      }
      const existe = async (
        table: "folder" | "channel" | "subject",
        id: string | null | undefined,
      ) => {
        if (!id) return null;
        const trouve =
          table === "folder"
            ? await tx.folder.findFirst({ where: { id }, select: { id: true } })
            : table === "channel"
              ? await tx.channel.findFirst({
                  where: { id },
                  select: { id: true },
                })
              : await tx.subject.findFirst({
                  where: { id },
                  select: { id: true },
                });
        return trouve?.id ?? null;
      };
      const { accountId: _compte, ...ligne } =
        trace.absorbe as typeof trace.absorbe & {
          accountId?: string;
        };
      await tx.subject.create({
        data: {
          ...ligne,
          folderId: await existe("folder", trace.absorbe.folderId),
          sourceChannelId: await existe(
            "channel",
            trace.absorbe.sourceChannelId,
          ),
          procheDeId: await existe("subject", trace.absorbe.procheDeId),
        } as unknown as Prisma.SubjectUncheckedCreateInput,
      });
      const duGarde = { subjectId: garde.id };
      const versLui = { subjectId: trace.absorbe.id };
      await tx.attachment.updateMany({
        where: { id: { in: trace.pieces }, ...duGarde },
        data: versLui,
      });
      const { count: messages } = await tx.message.updateMany({
        where: { id: { in: trace.messages }, ...duGarde },
        data: versLui,
      });
      await tx.task.updateMany({
        where: { id: { in: trace.taches }, ...duGarde },
        data: versLui,
      });
      await tx.action.updateMany({
        where: { id: { in: trace.actions }, ...duGarde },
        data: versLui,
      });
      await tx.eventLog.updateMany({
        where: { id: { in: trace.journal }, ...duGarde },
        data: versLui,
      });
      await tx.relvoQuestion.updateMany({
        where: { id: { in: trace.questions }, ...duGarde },
        data: versLui,
      });
      await tx.relvoQuestion.updateMany({
        where: { id: { in: trace.questionsNees }, originSubjectId: garde.id },
        data: { originSubjectId: trace.absorbe.id },
      });
      for (const l of trace.liens) {
        if (l.donne) {
          await tx.subjectConversation.deleteMany({
            where: { subjectId: garde.id, conversationId: l.conversationId },
          });
        }
        const conversation = await tx.conversation.findFirst({
          where: { id: l.conversationId },
          select: { id: true },
        });
        if (!conversation) continue;
        const bornes = [l.anchorMessageId, l.closingMessageId].filter(
          (id): id is string => !!id,
        );
        const presents = new Set(
          bornes.length
            ? ids(
                await tx.message.findMany({
                  where: { id: { in: bornes } },
                  select: { id: true },
                }),
              )
            : [],
        );
        await tx.subjectConversation.create({
          data: {
            subjectId: trace.absorbe.id,
            conversationId: l.conversationId,
            anchorMessageId:
              l.anchorMessageId && presents.has(l.anchorMessageId)
                ? l.anchorMessageId
                : null,
            closingMessageId:
              l.closingMessageId && presents.has(l.closingMessageId)
                ? l.closingMessageId
                : null,
            createdAt: new Date(l.createdAt),
          } satisfies TenantCreate<Prisma.SubjectConversationUncheckedCreateInput> & {
            createdAt: Date;
          } as Prisma.SubjectConversationUncheckedCreateInput,
        });
      }
      await tx.conversation.updateMany({
        where: { id: { in: trace.actualites }, actualiteSubjectId: garde.id },
        data: { actualiteSubjectId: trace.absorbe.id },
      });
      await tx.subject.updateMany({
        where: { id: { in: trace.proches }, procheDeId: garde.id },
        data: { procheDeId: trace.absorbe.id },
      });
      await tx.subject.updateMany({
        where: { id: garde.id },
        data: {
          status: trace.garde.status,
          labels: trace.garde.labels,
          contactIds: trace.garde.contactIds,
          procheDeId: trace.garde.procheDeId,
          closedAt: trace.garde.closedAt
            ? new Date(trace.garde.closedAt)
            : null,
          resolvedAt: trace.garde.resolvedAt
            ? new Date(trace.garde.resolvedAt)
            : null,
        },
      });
      await logEvent(tx as Tx, {
        entityType: "subject",
        entityId: garde.id,
        subjectId: garde.id,
        eventType: EVENT_TYPES.subjectsMergeUndone,
        title: `Fusion annulée — « ${trace.absorbe.title} » redevient un sujet`,
        actor: Actor.user,
        metadata: { fusion: evenement.id, absorbe: trace.absorbe.id },
      });
      return { subjectId: trace.absorbe.id, messages };
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

/**
 * « CE N'EST PAS LIÉ » : la marque « proche de » d'un sujet est retirée. Rien
 * d'autre ne bouge ; le journal le dit — c'est une correction de la liaison.
 */
export async function ecarterProche(
  db: TenantDb,
  subjectId: string,
): Promise<{ ecarte: boolean }> {
  return db.$transaction(async (tx) => {
    const sujet = assertFound(
      await tx.subject.findFirst({
        where: { id: subjectId },
        select: { id: true, procheDeId: true },
      }),
      "Sujet",
    );
    if (!sujet.procheDeId) return { ecarte: false };
    await tx.subject.updateMany({
      where: { id: subjectId },
      data: { procheDeId: null },
    });
    await logEvent(tx as Tx, {
      entityType: "subject",
      entityId: subjectId,
      subjectId,
      eventType: EVENT_TYPES.proximiteEcartee,
      title: "« Proche de » écarté : ce n'est pas lié",
      actor: Actor.user,
      metadata: { procheDeId: sujet.procheDeId },
    });
    return { ecarte: true };
  });
}

/** Le sujet dont celui-ci est marqué proche, s'il est encore là et pas fermé. */
export async function getProcheDe(
  db: TenantDb,
  subjectId: string,
): Promise<{ id: string; title: string; folderId: string | null } | null> {
  const sujet = await db.subject.findFirst({
    where: { id: subjectId },
    select: {
      procheDe: {
        select: { id: true, title: true, folderId: true, status: true },
      },
    },
  });
  const p = sujet?.procheDe;
  if (!p || p.status === SubjectStatus.closed) return null;
  return { id: p.id, title: p.title, folderId: p.folderId };
}
