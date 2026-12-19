import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import {
  Actor,
  CompletionMode,
  ContactRole,
  ConversationType,
  MessageStatus,
  Priority,
  RattachementChemin,
  SubjectStatus,
  TaskKind,
  TaskStatus,
  TriageNature,
} from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { assertFound } from "./errors";
import { EVENT_TYPES, logEvent } from "./events";
import {
  actualiteApresLecture,
  ecrireActualite,
  tenirNature,
  type ActualiteTenue,
} from "./fiche-conversation";
import { loadFolderTree, resoudreDossier } from "./folders";
import type { TenantCreate } from "./helpers";
import {
  contactMatchesEmail,
  createContact,
  splitFullName,
  trouverContactParNumero,
} from "./contacts";
import {
  noterActiviteDuContact,
  noterActiviteDuContactParSujet,
} from "./contact-activities";
import { completeContactByRelvo } from "./fiche-sujet";
import { noterAuReleve } from "./releve";
import {
  dossierDansLActivite,
  indicesDActivite,
  trancherActivite,
  type PreuveDActivite,
} from "./rangement-activite";
import {
  createSubject,
  reopenSubject,
  suggestResolution,
  updateSubjectPriority,
} from "./subjects";
import {
  completeTask,
  createTask,
  retireTaskByAi,
  taskDecisionSchema,
  taskMetadataSchema,
} from "./tasks";

// L'ÉCRITURE DE LA LECTURE (M31.9) — le code décide, et garde la preuve.
//
// La lecture en cinq questions rend une décision (application, `deciderLecture`).
// Ici, cette décision s'écrit : où vont les messages lus, les tâches, ce que
// la conversation garde en tête. Trois règles ne vivent qu'ici :
//
//   · UN MESSAGE ENTRE DANS UN SUJET SUR PREUVE. Chaque message rattaché garde
//     son chemin et ce qui le justifie — le lien cité, la chose commune nommée.
//     Un rattachement à un sujet existant sans preuve est refusé.
//   · UN MESSAGE SE RANGE SEUL. Seuls les messages lus entrent, et ceux de
//     l'actualité sans sujet que le sujet reprend ; jamais la conversation
//     entière, jamais un message qu'un autre sujet porte déjà.
//   · DANS UN GROUPE, RELVO DÉSIGNE (M34.4). Parmi les messages lus, seuls
//     ceux qu'il désigne entrent dans le sujet ; les autres restent sans
//     sujet. Chaque tâche suit SON message : elle vit dans le sujet si ce
//     message y est entré, sinon elle est portée par la conversation.
//   · LA MÉMOIRE N'EST RÉCRITE QUE SI ELLE CHANGE : l'actualité de la
//     conversation, le résumé du sujet.
//
// UN SEUL APPEL, UNE SEULE ÉCRITURE (M31.12) : tout ce que Relvo pose sur un
// sujet s'écrit ici, de la même lecture — son activité, tranchée par la règle
// de rangement (`./rangement-activite`, M36.6), le dossier proposé à sa naissance, sa
// priorité, l'attente d'un tiers, son résumé qui tient lieu de « où on en
// est », et la fiche du contact. La prochaine étape et l'échéance ne
// s'écrivent plus : elles se lisent des tâches ouvertes.

/** Deux actualités disent-elles la même chose, date comprise ? */
function memeActualite(a: ActualiteTenue | null, b: ActualiteTenue | null) {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.title === b.title &&
    a.summary === b.summary &&
    a.subjectId === b.subjectId &&
    a.since.getTime() === b.since.getTime() &&
    a.at.getTime() === b.at.getTime()
  );
}

// ─────────────────────────────────────────────────────────────
// L'écriture
// ─────────────────────────────────────────────────────────────

const dateIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const heure = z.string().regex(/^\d{2}:\d{2}$/);
const preuve = z.string().trim().max(500);

/** Par où un message rejoint un sujet EXISTANT. */
export const CHEMINS_VERS_UN_SUJET = [
  RattachementChemin.continuite,
  RattachementChemin.precedent,
  RattachementChemin.fil,
  RattachementChemin.liaison,
] as const;

export const appliquerLectureSchema = z.object({
  conversationId: z.uuid(),
  /** Les messages lus : un e-mail, ou une salve — tous de la conversation. */
  messageIds: z.array(z.uuid()).min(1).max(200),
  /**
   * GROUPE : parmi les messages lus, ceux que Relvo désigne — eux seuls
   * entrent dans le sujet rejoint ou ouvert. Absent ou null : tous les
   * messages lus entrent.
   */
  designatedMessageIds: z.array(z.uuid()).max(200).nullable().optional(),
  /** La nature que la lecture pose ; null, celle que la conversation tient reste. */
  nature: z.enum(TriageNature).nullable(),
  /**
   * BOÎTE PARTAGÉE : l'activité que Relvo nomme en lisant les messages. Un
   * indice parmi d'autres — la règle de rangement tranche (M36.6).
   */
  activite: z.string().trim().max(200).nullable().optional(),
  /** La continuité avec l'actualité est forte ; le lien cité l'accompagne. */
  forte: z.boolean(),
  lienActualite: preuve.nullable(),
  /** Où vont les messages : un sujet existant, un sujet à ouvrir, ou nulle part. */
  rattachement: z
    .discriminatedUnion("vers", [
      z.object({
        vers: z.literal("sujet"),
        subjectId: z.uuid(),
        chemin: z.enum(CHEMINS_VERS_UN_SUJET),
        /** Le lien cité, ou la chose commune nommée — jamais vide. */
        preuve: preuve.min(1, "Un message entre dans un sujet sur preuve."),
        /** Le sujet reprend l'actualité sans sujet : il emporte ses messages. */
        emporteActualite: z.boolean(),
        /** Un sujet validé se rouvre : une tâche y naît. */
        rouvre: z.boolean(),
        /** Plus rien n'y est attendu : Relvo propose de le valider. */
        regle: z.boolean(),
      }),
      z.object({
        vers: z.literal("nouveau"),
        title: z.string().trim().min(1).max(200),
        /** Le dossier par son chemin ou son nom ; ce qui ne se résout pas laisse le sujet sans dossier. */
        folderName: z.string().trim().max(200).nullable(),
        /** Ce qui lui fait mériter un sujet — gardé au journal. */
        critere: z.string().trim().max(40).nullable(),
        /** Le sujet voisin : un lien faible, qui ne rattache pas. */
        procheDeId: z.uuid().nullable(),
        emporteActualite: z.boolean(),
        /** Un nom libre quand aucun dossier ne convient — posé seulement sans dossier. */
        proposedFolder: z.string().trim().max(120).nullable().optional(),
      }),
    ])
    .nullable(),
  /** L'actualité que la lecture a écrite — null pour un message creux. */
  actualite: z
    .object({
      title: z.string().trim().min(1),
      summary: z.string().trim().min(1),
    })
    .nullable(),
  /** Le résumé du sujet, récrit par la lecture — écrit seulement s'il change. */
  resumeSujet: z.string().trim().max(5000).nullable(),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(300),
        kind: z.enum(TaskKind),
        startDate: dateIso.nullable(),
        startTime: heure.nullable(),
        endDate: dateIso.nullable(),
        endTime: heure.nullable(),
        reason: z.string().trim().max(1000),
        decisions: z
          .array(taskDecisionSchema.omit({ reponse: true, repondueLe: true }))
          .max(3)
          .optional(),
        /**
         * GROUPE : le message qui la demande, parmi les messages lus. Absent
         * ou null : le dernier message reçu de ce qui a été lu.
         */
        messageId: z.uuid().nullable().optional(),
      }),
    )
    .max(10),
  /** Les tâches ouvertes que les messages montrent accomplies. */
  completedTaskIds: z.array(z.uuid()).max(20),
  /** Celles qu'ils rendent sans objet — retirées si Relvo les avait proposées. */
  obsoleteTaskIds: z.array(z.uuid()).max(20),
  /** La priorité du sujet rejoint ou ouvert ; null ou absente, on n'y touche pas. */
  priority: z.enum(Priority).nullable().optional(),
  /**
   * Le sujet attend-il un tiers ? Vrai : « En attente » est posé, avec de qui
   * et de quoi. Faux : l'attente est levée. Null ou absent : on n'y touche pas.
   */
  attente: z
    .object({
      enAttente: z.boolean(),
      de: z.string().trim().max(500).nullable(),
    })
    .nullable()
    .optional(),
  /** L'interlocuteur tel que les messages le donnent à lire. */
  contact: z
    .object({
      firstName: z.string().trim().max(120).nullable(),
      lastName: z.string().trim().max(120).nullable(),
      company: z.string().trim().max(200).nullable(),
      role: z.enum(ContactRole),
      phone: z.string().trim().max(60).nullable(),
      email: z.string().trim().max(320).nullable(),
    })
    .nullable()
    .optional(),
  /** Un « rien à faire » de bruit : il allonge la série d'ignorance. */
  rienASur: z.boolean(),
  /** Les réponses du modèle, intégrales, pour régler la lecture. */
  proposal: z.record(z.string(), z.unknown()).nullable(),
});

export type AppliquerLectureInput = z.input<typeof appliquerLectureSchema>;

export type AppliquerLectureResult = {
  /** Le sujet que les messages ont rejoint ou ouvert, ou null. */
  subject: { id: string; reference: string; opened: boolean } | null;
  /** Le rattachement demandé n'a pas eu lieu : le sujet n'existe plus, ou il est fermé. */
  rattachementEcarte: boolean;
  /** Les messages lus qui sont entrés dans le sujet. */
  attachedMessageIds: string[];
  /** Les messages de l'actualité sans sujet que le sujet a emportés. */
  carriedMessageIds: string[];
  taskIds: string[];
  completedTaskIds: string[];
  retiredTaskIds: string[];
  reopened: boolean;
  resolutionSuggested: boolean;
  actualiteEcrite: boolean;
  resumeEcrit: boolean;
  priorityChanged: boolean;
  /** « En attente » posé, levé, ou laissé tel quel. */
  attente: "posee" | "levee" | null;
  /** La fiche du contact : créée, et les champs que Relvo y a écrits. */
  contact: { id: string; created: boolean; fields: string[] } | null;
  /**
   * L'activité de ce qui est né de la lecture — un sujet ouvert, une tâche
   * sans sujet — et la preuve qui a tranché. Null quand rien n'était à
   * décider, ou pour un compte sans activité.
   */
  activite: { id: string; preuve: PreuveDActivite } | null;
  /** La série de « rien à faire » après cette lecture. */
  noiseStreak: number;
};

/** Deux titres se valent à la casse, aux accents et à la ponctuation près. */
function titreNorme(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function utcDate(d: string | null): Date | null {
  return d ? new Date(`${d}T00:00:00.000Z`) : null;
}
function utcTime(d: string | null, t: string | null): Date | null {
  return d && t ? new Date(`${d}T${t}:00.000Z`) : null;
}

const LIBELLE_DU_CHEMIN: Record<RattachementChemin, string> = {
  continuite: "il continue l'échange en cours",
  precedent: "il reprend un sujet de la conversation",
  fil: "son fil d'e-mails y est déjà",
  liaison: "il parle de la même chose",
  ouverture: "il ouvre le sujet",
  actualite: "il était dans l'échange que le sujet reprend",
};

/**
 * Applique la décision d'une lecture. Rend ce qui a été écrit.
 *
 * Écrit en plusieurs requêtes, pas en une transaction : chaque primitive du
 * domaine transige, et un échec au milieu laisse un état cohérent — le
 * journal dit ce qui a été fait. Le rangement des messages, lui, est d'un
 * seul tenant : pièces, messages et tâches emportées bougent ensemble.
 *
 * Un sujet désigné qui n'existe plus, ou qui a été fermé entre la lecture et
 * l'écriture, n'est pas une erreur : les messages restent sans sujet, et le
 * résultat le dit.
 */
export async function appliquerLecture(
  db: TenantDb,
  input: AppliquerLectureInput,
): Promise<AppliquerLectureResult> {
  const data = appliquerLectureSchema.parse(input);

  const conversation = assertFound(
    await db.conversation.findFirst({
      where: { id: data.conversationId },
      select: {
        id: true,
        channelId: true,
        contactId: true,
        type: true,
        participantsRaw: true,
        nature: true,
        noiseStreak: true,
        lectureUntil: true,
        actualiteTitle: true,
        actualiteSummary: true,
        actualiteSubjectId: true,
        actualiteSince: true,
        sujetsDelies: true,
        actualiteAt: true,
      },
    }),
    "Conversation",
  );
  const lus = await db.message.findMany({
    where: {
      id: { in: data.messageIds },
      conversationId: conversation.id,
    },
    select: {
      id: true,
      subjectId: true,
      direction: true,
      senderRaw: true,
      senderName: true,
      senderContactId: true,
      channelId: true,
      createdAt: true,
      receivedAt: true,
      sentAt: true,
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  if (lus.length !== new Set(data.messageIds).size) {
    assertFound(null, "Message");
  }
  const premier = lus[0]!;
  const dernier = lus[lus.length - 1]!;
  const debut = premier.createdAt;
  const at = new Date(
    Math.max(
      ...lus.map(
        (m) =>
          (m.receivedAt ?? m.sentAt ?? m.createdAt).getTime() ||
          m.createdAt.getTime(),
      ),
    ),
  );
  // La tâche suit SON message : le dernier reçu de ce qui a été lu, sinon le dernier.
  const messageDesTaches =
    [...lus].reverse().find((m) => m.direction === "incoming") ?? dernier;

  // La nature tenue : posée seulement si elle change.
  if (data.nature && data.nature !== conversation.nature) {
    await tenirNature(db, {
      conversationId: conversation.id,
      nature: data.nature,
    });
  }

  const courante: ActualiteTenue | null =
    conversation.actualiteTitle !== null && conversation.actualiteAt !== null
      ? {
          title: conversation.actualiteTitle,
          summary: conversation.actualiteSummary ?? "",
          subjectId: conversation.actualiteSubjectId,
          since: conversation.actualiteSince ?? conversation.actualiteAt,
          at: conversation.actualiteAt,
        }
      : null;

  // ── Le sujet : celui qu'ils rejoignent, ou celui qui s'ouvre ──
  type Cible = {
    id: string;
    reference: string;
    title: string;
    summary: string;
    status: SubjectStatus;
    contactIds: string[];
    waitingForReply: boolean;
    activityId: string | null;
    opened: boolean;
  };
  let cible: Cible | null = null;
  let rattachementEcarte = false;
  // UN MESSAGE DÉJÀ RANGÉ NE BOUGE PAS : une réponse envoyée depuis un sujet
  // porte ce sujet. La lecture n'y range rien — ses tâches y vont.
  const dejaRange = lus.every((m) => m.subjectId !== null)
    ? await db.subject.findFirst({
        where: {
          id: dernier.subjectId!,
          status: { in: [SubjectStatus.open, SubjectStatus.validated] },
        },
        select: {
          id: true,
          reference: true,
          title: true,
          summary: true,
          status: true,
          contactIds: true,
          waitingForReply: true,
          activityId: true,
        },
      })
    : null;
  const tousRanges = lus.every((m) => m.subjectId !== null);
  // DANS UN GROUPE, seuls les messages désignés entrent ; si aucun d'eux n'est
  // à ranger — rien de désigné, ou tous déjà portés par un sujet —, aucun
  // sujet n'est rejoint ni ouvert : pas de message désigné, pas de rattachement.
  const designes = data.designatedMessageIds
    ? new Set(data.designatedMessageIds)
    : null;
  const aRanger = lus.filter(
    (m) => !m.subjectId && (!designes || designes.has(m.id)),
  );
  const r =
    tousRanges || (designes && aRanger.length === 0) ? null : data.rattachement;

  // L'ACTIVITÉ de ce qui naît de ces messages (M36.6) — lue à la demande, une
  // fois : un sujet qui s'ouvre, une tâche sans sujet. Ce que Relvo nomme est
  // un indice : son champ, sinon l'activité en tête du chemin du dossier.
  let rangement: ReturnType<typeof lireLeRangement> | null = null;
  async function lireLeRangement() {
    const indices = await indicesDActivite(db, {
      conversationId: conversation.id,
      messageIds: lus.map((m) => m.id),
    });
    const chemin = r?.vers === "nouveau" ? r.folderName : null;
    const choix = trancherActivite({
      ...indices,
      nommee:
        data.activite || (chemin && /[›>/»]/.test(chemin) ? chemin : null),
    });
    return { indices, choix };
  }
  const leRangement = () => (rangement ??= lireLeRangement());
  let activite: AppliquerLectureResult["activite"] = null;
  if (dejaRange) {
    cible = { ...dejaRange, summary: dejaRange.summary ?? "", opened: false };
  } else if (
    r?.vers === "sujet" &&
    conversation.sujetsDelies.includes(r.subjectId)
  ) {
    // Le dirigeant a délié cette conversation de ce sujet : elle n'y revient
    // pas d'elle-même (M30.5).
    rattachementEcarte = true;
  } else if (r?.vers === "sujet") {
    const existant = await db.subject.findFirst({
      where: {
        id: r.subjectId,
        // Un sujet fermé ne se rouvre pas.
        status: { in: [SubjectStatus.open, SubjectStatus.validated] },
      },
      select: {
        id: true,
        reference: true,
        title: true,
        summary: true,
        status: true,
        contactIds: true,
        waitingForReply: true,
        activityId: true,
      },
    });
    if (existant) {
      cible = { ...existant, summary: existant.summary ?? "", opened: false };
    } else rattachementEcarte = true;
  } else if (r?.vers === "nouveau") {
    const { indices, choix } = await leRangement();
    // Dans une activité, le dossier se cherche parmi les siens ; sans
    // activité, dans l'ancien arbre — « Général » ne range rien, un dossier
    // retiré non plus.
    let folderId: string | null = null;
    if (choix) {
      activite = { id: choix.activityId, preuve: choix.preuve };
      folderId =
        dossierDansLActivite(
          indices.candidates.find((a) => a.id === choix.activityId)?.dossiers ??
            [],
          r.folderName,
        )?.id ?? null;
    } else if (r.folderName) {
      const dossier = resoudreDossier(
        await loadFolderTree(db),
        r.folderName,
      ).dossier;
      folderId =
        dossier && dossier.isActive && !dossier.isDefault ? dossier.id : null;
    }
    const proche = r.procheDeId
      ? await db.subject.findFirst({
          where: {
            id: r.procheDeId,
            status: { in: [SubjectStatus.open, SubjectStatus.validated] },
          },
          select: { id: true },
        })
      : null;
    const summary = data.resumeSujet || data.actualite?.summary || null;
    const cree = await createSubject(db, {
      title: r.title,
      summary,
      folderId,
      ...(choix ? { activityId: choix.activityId } : {}),
      contactIds: conversation.contactId ? [conversation.contactId] : [],
      sourceChannelId: conversation.channelId,
      createdByActor: Actor.ai,
    });
    // À la naissance du sujet, une fois : le dossier proposé quand aucun ne
    // convient. Son texte est écrit, une fois, dans `summary` — nulle part
    // ailleurs (M40.2).
    const proposedFolder = !cree.folderId ? (r.proposedFolder ?? null) : null;
    if (proche || proposedFolder) {
      await db.subject.updateMany({
        where: { id: cree.id },
        data: {
          ...(proche ? { procheDeId: proche.id } : {}),
          ...(proposedFolder ? { proposedFolder } : {}),
        },
      });
    }
    cible = {
      id: cree.id,
      reference: cree.reference,
      title: cree.title,
      summary: summary ?? "",
      status: cree.status,
      contactIds: cree.contactIds,
      waitingForReply: false,
      activityId: cree.activityId,
      opened: true,
    };
  }

  // ── Le rangement : les messages lus, et l'actualité que le sujet reprend ──
  let attachedMessageIds: string[] = [];
  let carriedMessageIds: string[] = [];
  if (cible && r) {
    const sujetId = cible.id;
    attachedMessageIds = aRanger.map((m) => m.id);
    // L'actualité sans sujet que le sujet reprend : ses messages, arrivés
    // depuis son début et avant ceux qu'on vient de lire.
    if (
      r.emporteActualite &&
      data.forte &&
      courante &&
      courante.subjectId === null
    ) {
      const emportes = await db.message.findMany({
        where: {
          conversationId: conversation.id,
          subjectId: null,
          status: { not: MessageStatus.ignored },
          id: { notIn: lus.map((m) => m.id) },
          createdAt: { gte: courante.since, lte: dernier.createdAt },
        },
        select: { id: true },
      });
      carriedMessageIds = emportes.map((m) => m.id);
    }
    const chemin = r.vers === "sujet" ? r.chemin : RattachementChemin.ouverture;
    const preuveDesLus = r.vers === "sujet" ? r.preuve : data.lienActualite;
    const tous = [...attachedMessageIds, ...carriedMessageIds];
    if (tous.length) {
      // ⚠️ LES PIÈCES D'ABORD, puis les messages, puis les tâches des messages
      // emportés : tout suit son message.
      await db.$transaction([
        db.attachment.updateMany({
          where: { messageId: { in: tous } },
          data: { subjectId: sujetId },
        }),
        db.message.updateMany({
          where: { id: { in: attachedMessageIds }, subjectId: null },
          data: {
            subjectId: sujetId,
            status: MessageStatus.linked,
            rattachementChemin: chemin,
            rattachementPreuve: preuveDesLus || null,
          },
        }),
        db.message.updateMany({
          where: { id: { in: carriedMessageIds }, subjectId: null },
          data: {
            subjectId: sujetId,
            status: MessageStatus.linked,
            rattachementChemin: RattachementChemin.actualite,
            rattachementPreuve: data.lienActualite || null,
          },
        }),
        db.task.updateMany({
          where: { messageId: { in: carriedMessageIds }, subjectId: null },
          data: { subjectId: sujetId },
        }),
      ]);
      // Le sujet porte désormais cette conversation : la fiche la liste.
      const lien = await db.subjectConversation.findFirst({
        where: { subjectId: sujetId, conversationId: conversation.id },
        select: { id: true },
      });
      if (!lien) {
        await db.subjectConversation.create({
          data: {
            subjectId: sujetId,
            conversationId: conversation.id,
          } satisfies TenantCreate<Prisma.SubjectConversationUncheckedCreateInput> as Prisma.SubjectConversationUncheckedCreateInput,
        });
      }
    }
    const contactIds =
      conversation.contactId &&
      !cible.contactIds.includes(conversation.contactId)
        ? [...cible.contactIds, conversation.contactId]
        : null;
    await db.subject.updateMany({
      where: { id: sujetId },
      data: {
        lastActivityAt: new Date(),
        ...(contactIds ? { contactIds } : {}),
      },
    });
  }

  // ── Le résumé du sujet rejoint : récrit seulement s'il change ──
  let resumeEcrit = false;
  if (
    cible &&
    r &&
    !cible.opened &&
    data.resumeSujet &&
    data.resumeSujet !== cible.summary
  ) {
    await db.subject.updateMany({
      where: { id: cible.id },
      // Le texte de Relvo, et lui seul : ce que l'utilisateur a écrit du
      // sujet (`description`) ne se touche pas (M40.2).
      data: { summary: data.resumeSujet },
    });
    cible.summary = data.resumeSujet;
    resumeEcrit = true;
  }

  // ── La priorité, et l'attente d'un tiers — sur le sujet que la lecture a
  //    rangé elle-même, jamais sur celui qu'un message portait déjà ──
  let priorityChanged = false;
  let attente: AppliquerLectureResult["attente"] = null;
  if (cible && r) {
    if (data.priority) {
      const avant = await db.subject.findFirst({
        where: { id: cible.id },
        select: { priority: true },
      });
      if (avant && avant.priority !== data.priority) {
        await updateSubjectPriority(db, cible.id, data.priority, Actor.ai, {
          messageId: dernier.id,
        });
        priorityChanged = true;
      }
    }
    if (data.attente?.enAttente && data.attente.de) {
      await db.subject.updateMany({
        where: { id: cible.id },
        data: {
          waitingForReply: true,
          situationWaitingFor: data.attente.de,
        },
      });
      if (!cible.waitingForReply) {
        await logEvent(db as Tx, {
          entityType: "subject",
          entityId: cible.id,
          subjectId: cible.id,
          messageId: dernier.id,
          eventType: EVENT_TYPES.waitingForReplySet,
          title: `En attente : ${data.attente.de}`,
          actor: Actor.ai,
        });
        attente = "posee";
      }
    } else if (
      data.attente &&
      !data.attente.enAttente &&
      cible.waitingForReply
    ) {
      await db.subject.updateMany({
        where: { id: cible.id },
        data: { waitingForReply: false, situationWaitingFor: null },
      });
      await logEvent(db as Tx, {
        entityType: "subject",
        entityId: cible.id,
        subjectId: cible.id,
        messageId: dernier.id,
        eventType: EVENT_TYPES.waitingForReplyLifted,
        title: "Plus rien à attendre d'un tiers",
        actor: Actor.ai,
      });
      attente = "levee";
    }
  }

  // ── La fiche du contact. Elle naît quand un sujet s'ouvre sur une
  //    conversation avec UNE personne qui n'en a pas ; elle se complète tant
  //    que le dirigeant ne l'a pas vérifiée — sujet ou non. ──
  let contact: AppliquerLectureResult["contact"] = null;
  const unePersonne =
    conversation.type !== ConversationType.whatsapp_group &&
    conversation.participantsRaw.length < 2;
  /** L'interlocuteur d'une conversation avec une personne, une fois sa fiche connue. */
  let interlocuteur: string | null = null;
  if (unePersonne) {
    let contactId = conversation.contactId;
    let created = false;
    const entrant = [...lus].reverse().find((m) => m.direction === "incoming");
    if (!contactId && cible?.opened && entrant) {
      if (entrant.senderContactId) {
        contactId = entrant.senderContactId;
      } else if (entrant.senderName || entrant.senderRaw) {
        // Sans nom d'affichage, l'adresse tient lieu de nom, provisoire.
        const brut = entrant.senderRaw?.trim() || null;
        const nom = entrant.senderName?.trim() || brut || "";
        const adresse = brut ?? (nom.includes("@") ? nom : null);
        const estEmail = adresse?.includes("@") ?? false;
        // Une fiche a pu naître APRÈS le message — le dirigeant l'a saisie
        // entre-temps, avec le numéro écrit à sa façon : c'est elle, jamais
        // une seconde fiche pour la même personne (PITFALLS #89).
        const connue = !adresse
          ? null
          : estEmail
            ? await db.contact.findFirst({
                where: contactMatchesEmail(adresse),
                orderBy: { createdAt: "asc" },
                select: { id: true },
              })
            : await trouverContactParNumero(db, adresse);
        if (connue) {
          contactId = connue.id;
        } else {
          const cree = await createContact(db, {
            ...splitFullName(nom),
            email: estEmail ? adresse : null,
            phone: adresse && !estEmail ? adresse : null,
            sourceActor: Actor.ai,
          });
          contactId = cree.id;
          created = true;
        }
        await db.message.updateMany({
          where: { id: entrant.id, senderContactId: null },
          data: { senderContactId: contactId },
        });
      }
      if (contactId) {
        await db.conversation.updateMany({
          where: { id: conversation.id, contactId: null },
          data: { contactId },
        });
        if (!cible.contactIds.includes(contactId)) {
          await db.subject.updateMany({
            where: { id: cible.id },
            data: { contactIds: [...cible.contactIds, contactId] },
          });
        }
        // Sa fiche n'existait pas à l'entrée du message : la boîte qui sert
        // une seule activité la lui donne maintenant (M36.7).
        await noterActiviteDuContact(db as Tx, contactId, entrant.channelId);
      }
    }
    interlocuteur = contactId;
    if (contactId) {
      const complete = data.contact
        ? await completeContactByRelvo(db, contactId, data.contact)
        : null;
      if (created || complete) {
        contact = { id: contactId, created, fields: complete?.fields ?? [] };
      }
    }
  }

  // ── Le contact prend l'activité du sujet où son message est rangé (M36.6) :
  //    quand la boîte ne la dit pas à elle seule, et sur preuve — jamais
  //    d'après un rangement par défaut, qui ne prouve rien. ──
  if (cible?.activityId && r && attachedMessageIds.length) {
    const { indices, choix } = await leRangement();
    const surPreuve = !cible.opened || (!!choix && choix.preuve !== "ordre");
    if (
      (indices.boite === "partagee" || indices.boite === "sans") &&
      surPreuve
    ) {
      const auteurs = await db.message.findMany({
        where: {
          id: { in: attachedMessageIds },
          direction: "incoming",
          senderContactId: { not: null },
        },
        select: { senderContactId: true },
      });
      const contacts = new Set(
        [interlocuteur, ...auteurs.map((m) => m.senderContactId)].filter(
          (id): id is string => !!id,
        ),
      );
      for (const id of contacts) {
        await noterActiviteDuContactParSujet(db as Tx, id, {
          activityId: cible.activityId,
          subjectId: cible.id,
        });
      }
    }
  }

  // ── Un sujet validé se rouvre : une tâche y naît ──
  let reopened = false;
  if (
    cible &&
    r?.vers === "sujet" &&
    r.rouvre &&
    cible.status === SubjectStatus.validated &&
    data.tasks.length > 0
  ) {
    await reopenSubject(db, cible.id, Actor.ai);
    cible.status = SubjectStatus.open;
    reopened = true;
  }

  // ── Résolution, puis action. Les tâches ouvertes de la conversation et du
  //    sujet : ce sont elles que la lecture a pu voir, et aucune autre. ──
  const ouvertes = await db.task.findMany({
    where: {
      status: TaskStatus.open,
      OR: [
        { conversationId: conversation.id },
        ...(cible ? [{ subjectId: cible.id }] : []),
      ],
    },
    select: { id: true, title: true, sourceActor: true },
  });
  const parId = new Map(ouvertes.map((t) => [t.id, t]));
  const completedTaskIds: string[] = [];
  for (const id of new Set(data.completedTaskIds)) {
    if (!parId.has(id)) continue;
    await completeTask(db, id, Actor.ai, CompletionMode.message_match, {
      reason: "Ce message dit qu'elle est faite.",
      messageId: dernier.id,
    });
    completedTaskIds.push(id);
  }
  const retiredTaskIds: string[] = [];
  for (const id of new Set(data.obsoleteTaskIds)) {
    const t = parId.get(id);
    // Une tâche du dirigeant n'est jamais retirée par le modèle ; une tâche
    // dite à la fois accomplie et sans objet est cochée — le geste réversible.
    if (!t || t.sourceActor !== Actor.ai || completedTaskIds.includes(id)) {
      continue;
    }
    await retireTaskByAi(db, id, {
      reason: "Ce message la rend sans objet.",
      messageId: dernier.id,
    });
    retiredTaskIds.push(id);
  }

  // Jamais une tâche déjà ouverte : tenu ici une seconde fois, après la décision.
  const dejaLa = new Set(
    ouvertes
      .filter(
        (t) =>
          !completedTaskIds.includes(t.id) && !retiredTaskIds.includes(t.id),
      )
      .map((t) => titreNorme(t.title)),
  );
  const taskIds: string[] = [];
  /** Les messages dont une tâche est née : les autres ne demandaient rien. */
  const messagesAvecTache = new Set<string>();
  /** Les tâches nées DANS le sujet — celles qui comptent pour dire qu'il reste à faire. */
  let tachesDuSujet = 0;
  const parMessage = new Map(lus.map((m) => [m.id, m]));
  for (const t of data.tasks) {
    const cle = titreNorme(t.title);
    if (!cle || dejaLa.has(cle)) continue;
    dejaLa.add(cle);
    // Le message de la tâche : celui qu'elle désigne parmi les messages lus,
    // sinon le dernier reçu. Dans un groupe, c'est lui qui dit si elle vit
    // dans le sujet — il y est entré, ou ce sujet le portait déjà.
    const sien = t.messageId ? (parMessage.get(t.messageId) ?? null) : null;
    const dansLeSujet =
      !!cible &&
      (!designes ||
        (!!sien &&
          (attachedMessageIds.includes(sien.id) ||
            sien.subjectId === cible.id)));
    if (dansLeSujet) tachesDuSujet += 1;
    // Une tâche sans sujet a l'activité que la règle de rangement tranche.
    const sienne = dansLeSujet ? null : (await leRangement()).choix;
    if (sienne) activite ??= { id: sienne.activityId, preuve: sienne.preuve };
    const task = await createTask(db, {
      subjectId: dansLeSujet ? cible!.id : null,
      ...(sienne ? { activityId: sienne.activityId } : {}),
      messageId: (sien ?? messageDesTaches).id,
      title: t.title,
      sourceActor: Actor.ai,
      kind: t.kind,
      startDate: utcDate(t.startDate),
      startTime: utcTime(t.startDate, t.startTime),
      endDate: utcDate(t.endDate),
      endTime: utcTime(t.endDate ?? t.startDate, t.endTime),
      metadata: taskMetadataSchema.parse({
        raison: t.reason,
        provenance: null,
        ...(t.decisions?.length
          ? {
              decisions: t.decisions.map((d) => ({
                ...d,
                reponse: null,
                repondueLe: null,
              })),
            }
          : {}),
      }),
    });
    taskIds.push(task.id);
    messagesAvecTache.add((sien ?? messageDesTaches).id);
  }

  // ── Relvo propose, le dirigeant valide : seulement quand plus rien n'est ouvert ──
  let resolutionSuggested = false;
  if (
    cible &&
    r?.vers === "sujet" &&
    r.regle &&
    cible.status === SubjectStatus.open &&
    tachesDuSujet === 0
  ) {
    const restantes = await db.task.count({
      where: { subjectId: cible.id, status: TaskStatus.open },
    });
    if (restantes === 0) {
      await suggestResolution(db, cible.id, {
        messageId: dernier.id,
        reason: "Plus rien n'est attendu sur ce sujet.",
      });
      resolutionSuggested = true;
    }
  }

  // ── La mémoire courte : récrite seulement si elle change ──
  const apres = actualiteApresLecture({
    courante,
    ecrite: data.actualite,
    sujet: cible
      ? { id: cible.id, title: cible.title, summary: cible.summary }
      : null,
    forte: data.forte,
    debut,
    at,
  });
  const actualiteEcrite = apres !== null && !memeActualite(courante, apres);
  if (apres && actualiteEcrite) {
    await ecrireActualite(db, {
      conversationId: conversation.id,
      title: apres.title,
      summary: apres.summary || apres.title,
      subjectId: apres.subjectId,
      since: apres.since,
      at: apres.at,
    });
  }

  // ── La série de « rien à faire », et jusqu'où la lecture a lu ──
  let noiseStreak = conversation.noiseStreak;
  const avance =
    !conversation.lectureUntil || conversation.lectureUntil < dernier.createdAt;
  if (data.rienASur || noiseStreak !== 0 || avance) {
    await db.conversation.updateMany({
      where: { id: conversation.id },
      data: {
        ...(data.rienASur || noiseStreak !== 0
          ? { noiseStreak: data.rienASur ? { increment: 1 } : 0 }
          : {}),
        ...(avance ? { lectureUntil: dernier.createdAt } : {}),
      },
    });
    noiseStreak = data.rienASur ? noiseStreak + 1 : 0;
  }

  // ── Le journal : une entrée par lecture, avec la preuve ──
  const chemin =
    !cible || !r
      ? null
      : r.vers === "sujet"
        ? r.chemin
        : RattachementChemin.ouverture;
  const preuveGardee =
    cible && r?.vers === "sujet" ? r.preuve : (data.lienActualite ?? null);
  const suites = [
    taskIds.length
      ? `${taskIds.length} tâche${taskIds.length > 1 ? "s" : ""}`
      : null,
    completedTaskIds.length
      ? `${completedTaskIds.length} cochée${completedTaskIds.length > 1 ? "s" : ""}`
      : null,
    retiredTaskIds.length
      ? `${retiredTaskIds.length} retirée${retiredTaskIds.length > 1 ? "s" : ""}`
      : null,
  ].filter(Boolean);
  await logEvent(db as Tx, {
    entityType: "message",
    entityId: dernier.id,
    messageId: dernier.id,
    subjectId: cible?.id ?? null,
    eventType: EVENT_TYPES.lectureAppliquee,
    title: `${
      !cible
        ? "Lecture : sans sujet"
        : cible.opened
          ? `Lecture : ouvre ${cible.reference}`
          : chemin
            ? `Lecture : entre dans ${cible.reference} — ${LIBELLE_DU_CHEMIN[chemin]}`
            : `Lecture : déjà dans ${cible.reference}`
    }${suites.length ? ` · ${suites.join(", ")}` : ""}`,
    description: cible ? preuveGardee : null,
    actor: Actor.ai,
    metadata: {
      conversationId: conversation.id,
      messageIds: lus.map((m) => m.id),
      designatedMessageIds: designes ? [...designes] : null,
      chemin,
      preuve: cible ? preuveGardee : null,
      forte: data.forte,
      critere: r?.vers === "nouveau" ? r.critere : null,
      procheDeId: r?.vers === "nouveau" ? r.procheDeId : null,
      rattachementEcarte,
      attachedMessageIds,
      carriedMessageIds,
      taskIds,
      completedTaskIds,
      retiredTaskIds,
      reopened,
      resolutionSuggested,
      actualiteEcrite,
      resumeEcrit,
      priorityChanged,
      attente,
      contact,
      // L'activité tranchée, sa preuve, et les faits que la règle avait en main.
      activite: activite
        ? {
            ...activite,
            duContact: (await leRangement()).indices.duContact,
            desSujets: (await leRangement()).indices.desSujets,
          }
        : null,
      nature: data.nature,
      rienASur: data.rienASur,
      proposal: (data.proposal ?? null) as Prisma.InputJsonValue | null,
    },
  });

  // ── Le relevé du jour (M47.1) : ce que Relvo vient de lire à la place du
  // dirigeant — les messages REÇUS —, et ceux qui ne demandaient rien de lui.
  const recus = lus.filter((m) => m.direction === "incoming");
  await noterAuReleve(db, {
    messagesLus: recus.length,
    messagesSansTache: recus.filter((m) => !messagesAvecTache.has(m.id)).length,
  });

  return {
    subject: cible
      ? { id: cible.id, reference: cible.reference, opened: cible.opened }
      : null,
    rattachementEcarte,
    attachedMessageIds,
    carriedMessageIds,
    taskIds,
    completedTaskIds,
    retiredTaskIds,
    reopened,
    resolutionSuggested,
    actualiteEcrite,
    resumeEcrit,
    priorityChanged,
    attente,
    contact,
    activite,
    noiseStreak,
  };
}

/**
 * La lecture a échoué — modèle injoignable, sortie non conforme, erreur en
 * base : les messages restent rangés dans leur conversation, sans sujet, et
 * rien n'est inventé. Journalisé pour qu'on le voie ; le repère de lecture
 * n'avance pas, la lecture suivante les reprendra.
 */
export async function logLectureFailure(
  db: TenantDb,
  input: {
    conversationId: string;
    messageId: string;
    error: string;
    /** Le motif quand l'échec est prévu — plafond de sortie, sortie non conforme. */
    cause?: string | null;
  },
) {
  return logEvent(db as Tx, {
    entityType: "message",
    entityId: input.messageId,
    messageId: input.messageId,
    eventType: EVENT_TYPES.lectureEchouee,
    title: "Lecture interrompue — les messages restent sans sujet",
    description: input.error.slice(0, 500),
    actor: Actor.system,
    metadata: {
      conversationId: input.conversationId,
      cause: input.cause ?? null,
    },
  });
}
