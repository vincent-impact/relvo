import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import {
  Actor,
  ChannelType,
  ConversationStatus,
  ConversationType,
  SubjectStatus,
} from "../generated/prisma/enums";
import { canalPrioritaireDuContact } from "./contacts";
import type { TenantDb, Tx } from "../tenant";
import {
  designerConversation,
  filDirectDuNumero,
  resolveConversation,
} from "./conversations";
import { DomainError, assertFound } from "./errors";
import { EVENT_TYPES, logEvent } from "./events";
import type { TenantCreate } from "./helpers";
import { numeroCanonique } from "./telephone";

// Domaine SubjectConversation — L'INVENTAIRE : « ce sujet tient à cette
// conversation ». Le lien ne porte ni l'appartenance des messages (qui vit sur
// `Message.subjectId`) ni aucune borne : un sujet est EN COURS sur une
// conversation tant qu'il est ouvert, et rien n'y entre par ce lien — la
// lecture, ou le dirigeant, désignent les messages (`./affectation`).
//
// Le cas d'usage de ce fichier est d'écrire depuis un sujet à quelqu'un
// d'autre : un sujet parti d'un fil WhatsApp se poursuit par e-mail, et porte
// alors deux conversations.

// ─────────────────────────────────────────────────────────────
// Lecture
// ─────────────────────────────────────────────────────────────

/**
 * Une conversation portée par un sujet, à plat. On aplatit délibérément le canal
 * et l'interlocuteur : l'appelant (fiche Sujet) en a besoin pour savoir PAR OÙ
 * répondre, et la conversation est désormais la source de vérité de la cible
 * d'envoi — plus fiable que « le dernier message entrant de ce contact », qui
 * n'existe pas encore quand on vient d'étendre le sujet à un nouveau canal.
 */
export type SubjectConversationLink = {
  id: string;
  conversationId: string;
  title: string;
  type: ConversationType;
  status: ConversationStatus;
  channelId: string;
  channelType: ChannelType;
  contactId: string | null;
  interlocutorRaw: string | null;
  externalThreadId: string | null;
  /** E-mail (M6quater) : SET de destinataires externes (clé de la conversation).
   *  Vide en messagerie. ≥ 2 ⇒ « Groupe ». */
  participantsRaw: string[];
  /** E-mail (M6quater) : contacts résolus du set (pour l'affichage nominatif). */
  contactIds: string[];
};

export async function listSubjectConversations(
  db: TenantDb,
  subjectId: string,
): Promise<SubjectConversationLink[]> {
  const rows = await db.subjectConversation.findMany({
    where: { subjectId },
    orderBy: { createdAt: "asc" },
    include: {
      conversation: {
        include: { channel: { select: { type: true } } },
      },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    conversationId: row.conversationId,
    title: row.conversation.title,
    type: row.conversation.type,
    status: row.conversation.status,
    channelId: row.conversation.channelId,
    channelType: row.conversation.channel.type,
    contactId: row.conversation.contactId,
    interlocutorRaw: row.conversation.interlocutorRaw,
    externalThreadId: row.conversation.externalThreadId,
    participantsRaw: row.conversation.participantsRaw,
    contactIds: row.conversation.contactIds,
  }));
}

/**
 * Conversations ENCORE ACTIVES portées par un sujet — l'entrée de la proposition
 * « souhaitez-vous aussi ignorer la conversation ? » enchaînée à une fermeture
 * (cas Q). Fermer un sujet ne tarit pas la source.
 */
export async function listIgnorableConversations(
  db: TenantDb,
  subjectId: string,
): Promise<{ id: string; title: string }[]> {
  const links = await listSubjectConversations(db, subjectId);
  return links
    .filter((l) => l.status === ConversationStatus.active)
    .map((l) => ({ id: l.conversationId, title: l.title }));
}

// ─────────────────────────────────────────────────────────────
// Poser le lien
// ─────────────────────────────────────────────────────────────

export const attachConversationSchema = z.object({
  subjectId: z.uuid(),
  conversationId: z.uuid(),
  /** Qui rattache : l'utilisateur (défaut) ou Relvo. */
  actor: z.enum(Actor).optional(),
});

export type AttachConversationInput = z.infer<typeof attachConversationSchema>;

/**
 * Pose le lien d'un sujet à une conversation (idempotent sur `(subject,
 * conversation)`). Aucun message n'y entre : le lien dit seulement que le sujet
 * tient à cette conversation. Une conversation porte autant de sujets qu'il
 * faut.
 */
export async function attachConversationToSubject(
  db: TenantDb,
  input: AttachConversationInput,
) {
  const data = attachConversationSchema.parse(input);

  const subject = assertFound(
    await db.subject.findFirst({ where: { id: data.subjectId } }),
    "Sujet",
  );
  const conversation = assertFound(
    await db.conversation.findFirst({ where: { id: data.conversationId } }),
    "Conversation",
  );

  const existing = await db.subjectConversation.findFirst({
    where: { subjectId: data.subjectId, conversationId: data.conversationId },
  });
  if (existing) return existing; // no-op idempotent : aucun événement en double

  return db.$transaction(async (tx) => {
    const link = await tx.subjectConversation.create({
      data: {
        subjectId: data.subjectId,
        conversationId: data.conversationId,
      } satisfies TenantCreate<Prisma.SubjectConversationUncheckedCreateInput> as Prisma.SubjectConversationUncheckedCreateInput,
    });
    // Rattacher une conversation IGNORÉE la réactive (M25.9) : un sujet ne
    // peut pas tenir à un fil dont plus rien n'est importé. C'est le second
    // geste, avec « Réactiver », qui remet le fil à jour. Le compte de ce qui
    // n'a pas été importé reste : c'est le trou à relire (M25.10).
    if (conversation.status === ConversationStatus.ignored) {
      await tx.conversation.updateMany({
        where: { id: conversation.id },
        data: {
          status: ConversationStatus.active,
          ignoreReason: null,
          ignoreNote: null,
          ignoredByActor: null,
          noiseStreak: 0,
        },
      });
      await logEvent(tx as Tx, {
        entityType: "system",
        entityId: conversation.id,
        eventType: EVENT_TYPES.conversationReactivated,
        title: `Conversation réactivée — ${conversation.title}`,
        description: "Rattachée à un sujet.",
        actor: data.actor ?? Actor.user,
        metadata: {
          wasIgnoredBy: conversation.ignoredByActor,
          reason: conversation.ignoreReason,
          unimportedCount: conversation.unimportedCount,
          unimportedSince: conversation.unimportedSince?.toISOString() ?? null,
          bySubjectId: subject.id,
        },
      });
    }
    await logEvent(tx as Tx, {
      entityType: "subject",
      entityId: subject.id,
      subjectId: subject.id,
      eventType: EVENT_TYPES.conversationAttached,
      title: `Conversation rattachée — ${conversation.title}`,
      actor: data.actor ?? Actor.user,
      metadata: { conversationId: conversation.id, type: conversation.type },
    });
    return link;
  });
}

// ─────────────────────────────────────────────────────────────
// Cas S — étendre un sujet à une seconde conversation
// ─────────────────────────────────────────────────────────────

export const extendSubjectSchema = z.object({
  subjectId: z.uuid(),
  /** L'interlocuteur qu'on veut ajouter au sujet (contact existant). */
  contactId: z.uuid(),
  /** Canal par lequel on veut le joindre. */
  channelType: z.enum(ChannelType),
  /**
   * La BOÎTE d'émission (M24.8), quand le compte en a plusieurs. Par défaut,
   * celle par laquelle le contact nous joint (`canalPrioritaireDuContact`),
   * sinon la plus ancienne du type.
   */
  channelId: z.uuid().optional(),
  /**
   * Objet de la conversation email (clé + « Re: »). Par défaut = titre du sujet ;
   * un objet saisi par l'utilisateur le remplace (dialog « Ajouter une
   * conversation » de la fiche sujet, 2026-07-24). Sans effet en WhatsApp.
   */
  subjectLine: z.string().trim().min(1).optional(),
  /**
   * WhatsApp uniquement : n'ATTACHE qu'un fil DÉJÀ existant avec le contact ;
   * refuse de démarrer un nouveau fil (startNewChat reporté, plan M6). Sans
   * effet en email, où l'on crée toujours une vraie nouvelle conversation.
   */
  openExistingOnly: z.boolean().optional(),
});

export type ExtendSubjectInput = z.infer<typeof extendSubjectSchema>;

/**
 * Étend un sujet à une seconde conversation (cas S) — « parti d'un fil WhatsApp,
 * j'écris par email au fournisseur pour le même sujet ».
 *
 * ⚠️ MÊME GESTE CÔTÉ INTERFACE, DEUX MÉCANIQUES DESSOUS. C'est l'asymétrie
 * structurante du modèle, et c'est ici qu'elle est absorbée :
 *
 *   • email          → une VRAIE nouvelle conversation est créée. La clé
 *     contient l'objet, donc un nouvel objet = une nouvelle clé. L'objet est
 *     PRÉ-REMPLI par le titre du sujet : c'est ce qui garantit que la réponse du
 *     fournisseur (« Re: <titre> ») retombera sur la même clé, donc dans cette
 *     conversation, donc dans ce sujet — sans qu'aucune IA n'ait à s'en mêler.
 *
 *   • WhatsApp direct → la clé ne contient QUE l'interlocuteur : il ne peut
 *     exister qu'une seule conversation directe par contact, pour toujours. On
 *     RATTACHE donc l'existante.
 *
 * On recherche le fil direct existant par `contactId` AVANT de tomber sur le
 * calcul de clé : l'identifiant WhatsApp stocké à l'ingestion (`sender_raw`,
 * souvent un identifiant fournisseur) n'est pas forcément le numéro tel que
 * l'utilisateur l'a saisi dans sa fiche contact. Se fier à la seule clé
 * risquerait de créer un SECOND fil direct pour le même contact — exactement ce
 * que le modèle interdit.
 *
 * Retourne `created` pour information (journal, tests) ; l'UI, elle, ne doit
 * surtout pas s'en servir pour dire deux choses différentes à l'utilisateur.
 */
export async function extendSubjectToConversation(
  db: TenantDb,
  input: ExtendSubjectInput,
) {
  const data = extendSubjectSchema.parse(input);

  const subject = assertFound(
    await db.subject.findFirst({ where: { id: data.subjectId } }),
    "Sujet",
  );
  // On n'écrit pas à quelqu'un d'autre à propos d'un sujet qui n'est plus en
  // cours : il se rouvre d'abord.
  if (subject.status !== SubjectStatus.open) {
    throw new DomainError(
      "INVALID_STATE",
      "Seule un sujet ouvert peut être étendue à une nouvelle conversation.",
    );
  }

  const contact = assertFound(
    await db.contact.findFirst({ where: { id: data.contactId } }),
    "Contact",
  );

  const identifier =
    data.channelType === ChannelType.email ? contact.email : contact.phone;
  if (!identifier) {
    throw new DomainError(
      "VALIDATION",
      data.channelType === ChannelType.email
        ? "Ce contact n'a pas d'adresse email."
        : "Ce contact n'a pas de numéro de téléphone.",
    );
  }

  // La boîte d'émission : celle choisie ; sinon celle par laquelle le contact
  // nous joint, si elle est du bon type ; sinon la plus ancienne du type.
  const prioritaire = data.channelId
    ? null
    : await canalPrioritaireDuContact(db, contact.id);
  const channel = assertFound(
    await db.channel.findFirst({
      where: {
        type: data.channelType,
        ...(data.channelId
          ? { id: data.channelId }
          : prioritaire?.type === data.channelType
            ? { id: prioritaire.channelId }
            : {}),
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        type: true,
        identifier: true,
        account: { select: { email: true } },
      },
    }),
    "Messagerie",
  );

  // Objet de la conversation email : celui saisi, sinon le titre du sujet (c'est
  // lui qui garantit que « Re: <objet> » retombera dans cette conversation).
  const emailSubjectLine =
    data.channelType === ChannelType.email
      ? (data.subjectLine ?? subject.title)
      : null;

  // 1) WhatsApp direct : on cherche le fil du contact AVANT tout calcul de
  //    clé — par la fiche, sinon par le numéro, quelle que soit son écriture.
  let conversation: Awaited<ReturnType<typeof resolveConversation>> | null =
    null;
  if (data.channelType === ChannelType.whatsapp) {
    conversation = await db.conversation.findFirst({
      where: { type: ConversationType.whatsapp_direct, contactId: contact.id },
    });
    if (!conversation) {
      const fil = await filDirectDuNumero(db, identifier);
      conversation = fil
        ? await db.conversation.findFirst({ where: { id: fil.id } })
        : null;
    }
  }
  let created = false;

  // WhatsApp « ouvrir l'existant seulement » : sans fil déjà établi, on refuse —
  // démarrer un nouveau fil WhatsApp (startNewChat) est reporté (plan M6).
  if (
    !conversation &&
    data.channelType === ChannelType.whatsapp &&
    data.openExistingOnly
  ) {
    throw new DomainError(
      "NOT_FOUND",
      "Aucune conversation WhatsApp en cours avec ce contact. Démarrer un nouveau fil n'est pas encore disponible.",
    );
  }

  // 2) Sinon : find-or-create par clé canonique. Pour l'email, l'objet donne la
  //    clé → objet neuf = vraie nouvelle conversation.
  if (!conversation) {
    // E-mail (M30.1) : la conversation est celle de la PERSONNE, quel que soit
    // l'objet — elle existe le plus souvent déjà.
    const designe = {
      channelId: channel.id,
      channelType: channel.type,
      // Un numéro s'écrit comme la messagerie l'écrira en répondant : sinon
      // la réponse ouvrirait un second fil pour la même personne.
      interlocutorRaw:
        data.channelType === ChannelType.whatsapp
          ? (numeroCanonique(identifier) ?? identifier)
          : identifier,
      contactId: contact.id,
      subjectLine: emailSubjectLine,
    };
    created = !(await designerConversation(db, designe)).existante;
    conversation = await resolveConversation(db as Tx, designe);
  }

  const link = await attachConversationToSubject(db, {
    subjectId: subject.id,
    conversationId: conversation.id,
  });

  // Le nouvel interlocuteur devient un contact DU SUJET : c'est ce qui le fait
  // apparaître dans le select du composer, donc ce qui rend l'extension utile.
  if (!subject.contactIds.includes(contact.id)) {
    await db.subject.updateMany({
      where: { id: subject.id },
      data: {
        contactIds: [...subject.contactIds, contact.id],
        lastActivityAt: new Date(),
      },
    });
  }

  return { conversation, link, created };
}
