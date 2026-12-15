import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import {
  Actor,
  ChannelConfigStatus,
  ChannelType,
  ConversationType,
  MessageDirection,
  MessageStatus,
  Priority,
} from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import {
  contactDisplayName,
  contactMatchesAnyEmail,
  contactMatchesEmail,
  contactMatchesPhone,
  createContact,
  splitFullName,
} from "./contacts";
import {
  conversationDuFil,
  cadreEmail,
  emailParticipants,
  findInSetEmailSubject,
  findListeningSubjectForConversation,
  normalizeSubjectLine,
  replySubjectLine,
  resolveConversation,
  resolveWhatsAppChatIdentity,
} from "./conversations";
import { confirmChannelConnected } from "./channels";
import { CHANNEL_PROVIDERS, type ChannelProvider } from "./channels";
import type { EmailSenderPort, OutboundEmail } from "./email-port";
import type {
  WhatsAppChatDirectoryPort,
  WhatsAppSenderPort,
} from "./whatsapp-port";
import { DomainError, assertFound, isDomainError } from "./errors";
import { EVENT_TYPES, logEvent } from "./events";
import { type TenantCreate } from "./helpers";
import {
  attachConversationToSubject,
  sweepConversationIntoSubject,
} from "./subject-conversations";
import { applyIncomingMatch, applyOutgoingMatch } from "./reply-match";
import { createSubject, getSubject, reopenSubject } from "./subjects";

// Domaine Messages (M3.8). Un message reste « Sans sujet » tant que subject_id
// est null. Tri humain : cas M (rattachement), N (ignore), O (réaffectation /
// détachement).
//
// M6bis — `triage_hint` est CADUC et n'est plus jamais alimenté : il expliquait
// pourquoi Relvo n'avait pas su ranger un message, or le rangement en
// conversation est désormais déterministe et infaillible. La colonne survit pour
// l'historique (cf. 02-modele-donnees §7), le code qui l'écrivait a disparu.

export const createMessageSchema = z.object({
  channelId: z.uuid(),
  direction: z.enum(MessageDirection),
  subjectId: z.uuid().optional().nullable(),
  senderContactId: z.uuid().optional().nullable(),
  senderRaw: z.string().trim().max(320).optional().nullable(),
  senderName: z.string().trim().max(200).optional().nullable(),
  recipientContactId: z.uuid().optional().nullable(),
  /**
   * SORTANT sans contact résolu (une réponse envoyée depuis le téléphone du
   * dirigeant, M7 tranche 11) : l'identifiant brut de l'interlocuteur, tel que
   * la conversation le porte — c'est lui qui fait retomber le message dans la
   * MÊME conversation directe. Ignoré sur un entrant.
   */
  interlocutorRaw: z.string().trim().max(320).optional().nullable(),
  /**
   * SORTANT venu de l'extérieur de Relvo — une réponse envoyée depuis le
   * téléphone ou depuis un client e-mail, que l'agrégateur rejoue (05 §4.1) :
   * sans sujet imposé, il rejoint l'écoute encore ouverte sur sa conversation,
   * comme un entrant. Un envoi fait DEPUIS Relvo porte toujours son sujet et
   * n'en a pas besoin. Ignoré sur un entrant, qui rejoint toujours l'écoute.
   */
  joinListening: z.boolean().optional(),
  /** E-MAIL (M6quater) — destinataires To+Cc bruts. Servent à calculer le SET
   *  de la conversation (notre propre adresse retirée), dans les deux sens.
   *  Ignoré hors e-mail. */
  recipients: z.array(z.string().trim().max(320)).optional().nullable(),
  externalId: z.string().trim().max(255).optional().nullable(),
  externalThreadId: z.string().trim().max(255).optional().nullable(),
  // Message reçu dans un GROUPE (WhatsApp) → 1 groupe = 1 sujet, réponse à Tous.
  isGroup: z.boolean().optional(),
  // Nom réel du groupe, quand l'appelant a su le lire (M6bis.7). Purement
  // TRAVERSANT : il ne sert qu'à nommer la conversation, jamais le message.
  groupTitle: z.string().trim().max(200).optional().nullable(),
  subjectLine: z.string().trim().max(500).optional().nullable(),
  content: z.string().optional().nullable(),
  /** Corps HTML d'un e-mail (rendu isolé). Null hors email. */
  contentHtml: z.string().optional().nullable(),
  mentionsSelf: z.boolean().optional(),
  receivedAt: z.date().optional().nullable(),
  sentAt: z.date().optional().nullable(),
  status: z.enum(MessageStatus).optional(),
});

export type CreateMessageInput = z.infer<typeof createMessageSchema>;

export async function getMessage(db: TenantDb, id: string) {
  return assertFound(await db.message.findFirst({ where: { id } }), "Message");
}

/** Les destinataires d'un e-mail tels qu'on les garde : minuscules, sans doublon. */
function destinatairesDe(
  recipients: readonly string[] | null | undefined,
): string[] {
  return Array.from(
    new Set(
      (recipients ?? []).map((r) => r.trim().toLowerCase()).filter(Boolean),
    ),
  );
}

export async function createMessage(db: TenantDb, input: CreateMessageInput) {
  const data = createMessageSchema.parse(input);
  const incoming = data.direction === MessageDirection.incoming;

  // M6bis — tout message se range dans une conversation, et c'est ICI que ça se
  // décide, pour TOUS les points d'entrée (ingestion email, ingestion WhatsApp,
  // envoi sortant, seed, tests). Résoudre la conversation dans chaque appelant
  // aurait garanti qu'un appelant finisse par l'oublier — or la colonne est NON
  // NULLABLE, donc l'oubli casserait à l'exécution, pas à la compilation.
  const channel = assertFound(
    await db.channel.findFirst({
      where: { id: data.channelId },
      // `account.email` en plus de `identifier` : la définition de « nous »
      // (adresses à retirer du set e-mail) ne peut pas reposer sur le SEUL
      // identifiant du canal — s'il diffère de la forme exacte reçue en To
      // (placeholder « En attente… », alias, casse), notre propre adresse fuite
      // dans le set des ENTRANTS (jamais des sortants) et le fil se scinde en
      // deux conversations « où l'on se parle tout seul ».
      select: {
        id: true,
        type: true,
        identifier: true,
        account: { select: { email: true, basculeAt: true } },
        config: { select: { provider: true } },
      },
    }),
    "Canal",
  );

  // L'interlocuteur est l'AUTRE, quel que soit le sens du message : l'expéditeur
  // d'un entrant, le destinataire d'un sortant. C'est ce qui range les deux sens
  // de l'échange dans la même conversation.
  const recipient = data.recipientContactId
    ? await db.contact.findFirst({
        where: { id: data.recipientContactId },
        select: { email: true, phone: true, firstName: true, lastName: true },
      })
    : null;
  const interlocutorRaw = incoming
    ? (data.senderRaw ?? null)
    : (data.interlocutorRaw ?? recipient?.email ?? recipient?.phone ?? null);
  const interlocutorName = incoming
    ? (data.senderName ?? null)
    : recipient
      ? contactDisplayName(recipient)
      : null;

  // E-MAIL (M6quater) : la clé se calcule sur le SET de destinataires externes
  // = interlocuteur + To/Cc, NOTRE propre adresse retirée. Un reply-all retombe
  // ainsi sur la même conversation ; une réponse « à nous seuls » (set réduit)
  // en crée une nouvelle. Hors e-mail, pas de set (la messagerie garde un
  // contact unique + interlocutorRaw).
  let participantsRaw: string[] | undefined;
  let bascule = false;
  // Compte basculé sur une boîte dont le fournisseur ne donne pas de fil : ce
  // qu'il envoie à la place ne range pas (`fournisseurDonneLeFil`). Le message
  // le garde, la conversation ne s'en sert pas.
  let filIgnore = false;
  if (channel.type === ChannelType.email) {
    // « Nous » = l'identifiant du canal ET l'e-mail de connexion du compte.
    // Symétrise entrant/sortant : mes adresses n'apparaissent JAMAIS dans le set.
    // Compte BASCULÉ (M30.1) : « nous », ce sont toutes ses boîtes, et la
    // conversation est la personne ou le fil (`./identite-email`).
    const cadre = await cadreEmail(db, channel);
    bascule = cadre.bascule;
    filIgnore = cadre.bascule && !cadre.filDuFournisseur;
    participantsRaw = emailParticipants({
      selfAddresses: cadre.vous,
      interlocutorRaw,
      recipients: data.recipients,
    });
  }

  const conversation = await resolveConversation(db, {
    channelId: channel.id,
    channelType: channel.type,
    interlocutorRaw,
    interlocutorName,
    participantsRaw,
    contactId:
      (incoming ? data.senderContactId : data.recipientContactId) ?? null,
    subjectLine: data.subjectLine ?? null,
    externalThreadId: filIgnore ? null : (data.externalThreadId ?? null),
    isGroup: data.isGroup ?? false,
    groupTitle: data.groupTitle ?? null,
    bascule,
  });

  // Règle d'ancrage (M6ter) : à défaut de sujet imposé par l'appelant, un message
  // ENTRANT rejoint l'écoute encore ouverte sur sa conversation, s'il y en a une.
  // Un sortant envoyé DEPUIS Relvo porte toujours son sujet explicitement (c'est
  // une réponse) ; un sortant que l'agrégateur rejoue — téléphone, client
  // e-mail — ne le connaît pas et rejoint l'écoute de la même façon
  // (`joinListening`) : d'où qu'il parte, ce que le dirigeant envoie compte.
  //
  // COMPTE BASCULÉ (M31.10) : plus d'écoute. Un message se range seul — c'est
  // la lecture en cinq questions qui dit où il va, sur preuve, après son
  // arrivée. Il entre donc sans sujet, sauf celui que l'appelant impose. Un
  // GROUPE de messagerie garde son écoute : il se lit comme avant (M31.11).
  let subjectId = data.subjectId ?? null;
  let reopenSubjectId: string | null = null;
  let inSetSubjectId: string | null = null;
  const parLEcoute =
    !channel.account?.basculeAt ||
    conversation.type === ConversationType.whatsapp_group;
  if (!subjectId && parLEcoute && (incoming || data.joinListening)) {
    const routed = await findListeningSubjectForConversation(
      db,
      conversation.id,
    );
    if (routed) {
      subjectId = routed.subjectId;
      // Écoute permanente d'un sujet email non-ouvert → il ROUVRE (invariant n°7).
      // Un envoi du dirigeant sur un sujet terminé la fait repartir aussi :
      // c'est lui qui relance l'échange.
      if (routed.needsReopen) reopenSubjectId = routed.subjectId;
    } else if (
      incoming &&
      channel.type === ChannelType.email &&
      conversation.normalizedSubject
    ) {
      // Aucune écoute sur CETTE conversation, mais une réponse « à nous seuls »
      // d'un destinataire déjà connu d'un sujet OUVERT (même objet) s'y range
      // automatiquement (M6quater, in-set). Déterministe, pas d'inférence.
      inSetSubjectId = await findInSetEmailSubject(db, {
        conversationId: conversation.id,
        normalizedSubject: conversation.normalizedSubject,
        senderRaw: interlocutorRaw,
      });
      if (inSetSubjectId) subjectId = inSetSubjectId;
    }
  }

  const occurredAt = (incoming ? data.receivedAt : data.sentAt) ?? new Date();

  const message = await db.$transaction(async (tx) => {
    const message = await tx.message.create({
      data: {
        channelId: data.channelId,
        conversationId: conversation.id,
        direction: data.direction,
        subjectId: subjectId ?? null,
        senderContactId: data.senderContactId ?? null,
        senderRaw: data.senderRaw ?? null,
        senderName: data.senderName ?? null,
        recipientContactId: data.recipientContactId ?? null,
        externalId: data.externalId ?? null,
        externalThreadId: data.externalThreadId ?? null,
        isGroup: data.isGroup ?? false,
        subjectLine: data.subjectLine ?? null,
        // À qui il est parti (M30.2) — l'e-mail seulement.
        recipientsRaw:
          channel.type === ChannelType.email
            ? destinatairesDe(data.recipients)
            : [],
        content: data.content ?? null,
        contentHtml: data.contentHtml ?? null,
        mentionsSelf: data.mentionsSelf ?? false,
        receivedAt: data.receivedAt ?? (incoming ? new Date() : null),
        sentAt: data.sentAt ?? (incoming ? null : new Date()),
        status:
          data.status ??
          (subjectId
            ? MessageStatus.linked
            : incoming
              ? MessageStatus.received
              : MessageStatus.sent),
        // `satisfies` plutôt qu'un cast nu : `accountId` est injecté par la
        // couche tenant, mais TOUS les autres champs obligatoires restent
        // vérifiés — dont `conversationId`. L'ancien `as ...UncheckedCreateInput`
        // masquait justement ce genre d'oubli jusqu'à l'exécution.
      } satisfies TenantCreate<Prisma.MessageUncheckedCreateInput> as Prisma.MessageUncheckedCreateInput,
    });
    // Dernier message de la conversation — pilote le tri de la liste ET le KPI
    // « Sans sujet » (cf. Conversation.lastMessageId). Posé ici, dans la même
    // transaction que la création : c'est le seul moment où il change.
    await tx.conversation.updateMany({
      where: { id: conversation.id },
      data: {
        lastMessageId: message.id,
        lastMessageAt: occurredAt,
        // Compte basculé : la conversation d'une personne traverse les boîtes.
        // Elle porte celle de son dernier message REÇU — c'est de là qu'on
        // répond (M30.1).
        ...(bascule && incoming && conversation.channelId !== data.channelId
          ? { channelId: data.channelId }
          : {}),
      },
    });
    await logEvent(tx as Tx, {
      entityType: "message",
      entityId: message.id,
      messageId: message.id,
      subjectId: message.subjectId,
      contactId: incoming ? (message.senderContactId ?? null) : null,
      eventType: incoming
        ? EVENT_TYPES.messageIncomingReceived
        : EVENT_TYPES.messageOutgoingSent,
      title: incoming ? "Message reçu" : "Message envoyé",
      actor: incoming ? "contact" : "user",
    });
    // Correspondance à l'envoi (M7.10) et marqueur « En attente » (04 §9),
    // dans la même transaction : un sortant coche les tâches de réponse et
    // clôt les brouillons ; un entrant lève l'attente. Sans appel au modèle.
    if (message.subjectId) {
      if (incoming) {
        await applyIncomingMatch(tx as Tx, { subjectId: message.subjectId });
      } else {
        await applyOutgoingMatch(tx as Tx, {
          subjectId: message.subjectId,
          messageId: message.id,
        });
      }
    }
    return message;
  });

  // Réouverture HORS transaction de création : `reopenSubject` porte sa propre
  // transaction (statut + journal + reprise des écoutes). Le message est déjà
  // rattaché ; rouvrir ne fait que redonner de la vie au sujet côté fil.
  if (reopenSubjectId) await reopenSubject(db, reopenSubjectId);

  // Rattachement in-set (M6quater) : le message porte déjà son subjectId ; on
  // crée le LIEN d'écoute pour que les prochains messages de cette nouvelle
  // conversation retombent d'eux-mêmes sur le sujet (via findListening…).
  if (inSetSubjectId) {
    await attachConversationToSubject(db, {
      subjectId: inSetSubjectId,
      conversationId: conversation.id,
    });
  }

  return message;
}

// ─────────────────────────────────────────────────────────────
// Ingestion entrante (M5.3) — un email reçu via le fournisseur d'intégration
// (Unipile) tombe TOUJOURS dans une conversation (M6bis), rattaché à un sujet ou
// non. Le pipeline IA qui en fait un Sujet est M7 ; ici on ne fait que persister
// l'événement brut.
// ─────────────────────────────────────────────────────────────

export const ingestInboundEmailSchema = z.object({
  channelId: z.uuid(),
  // Idempotence : identifiant du message chez le fournisseur (Unipile email_id).
  externalId: z.string().trim().min(1).max(255),
  externalThreadId: z.string().trim().max(255).optional().nullable(),
  senderRaw: z.string().trim().max(320).optional().nullable(),
  senderName: z.string().trim().max(200).optional().nullable(),
  /** Destinataires To+Cc bruts (M6quater) — forment le SET de la conversation
   *  avec l'expéditeur, notre propre adresse retirée dans `createMessage`. */
  recipients: z.array(z.string().trim().max(320)).optional().nullable(),
  subjectLine: z.string().trim().max(500).optional().nullable(),
  content: z.string().optional().nullable(),
  contentHtml: z.string().optional().nullable(),
  receivedAt: z.date().optional().nullable(),
});

export type IngestInboundEmailInput = z.infer<typeof ingestInboundEmailSchema>;

/**
 * Persiste un email entrant, de façon IDEMPOTENTE (même `channelId` +
 * `externalId` → pas de doublon ; double garde applicative + contrainte unique).
 *
 * Le RANGEMENT n'est plus fait ici : `createMessage` résout la conversation
 * (interlocuteur + objet normalisé) et applique la règle d'ancrage. L'ancienne
 * heuristique « même interlocuteur ET même objet qu'un message du sujet »
 * a disparu avec elle — elle cherchait un sujet là où il fallait d'abord
 * chercher une conversation.
 */
export async function ingestInboundEmail(
  db: TenantDb,
  input: IngestInboundEmailInput,
): Promise<{
  message: Awaited<ReturnType<typeof createMessage>>;
  created: boolean;
}> {
  const data = ingestInboundEmailSchema.parse(input);

  const existing = await db.message.findFirst({
    where: { channelId: data.channelId, externalId: data.externalId },
  });
  if (existing) return { message: existing, created: false };

  // Résout l'interlocuteur : contact déjà connu pour ce sender_raw (email vu
  // dans un message précédent), à défaut un contact dont l'email correspond.
  const senderEmail = data.senderRaw?.trim() || null;
  const senderContactId = senderEmail
    ? ((
        await db.message.findFirst({
          where: {
            senderRaw: { equals: senderEmail, mode: "insensitive" },
            senderContactId: { not: null },
          },
          select: { senderContactId: true },
          orderBy: { createdAt: "desc" },
        })
      )?.senderContactId ??
      (
        await db.contact.findFirst({
          // Rattache aussi sur une adresse SECONDAIRE du contact (2026-07-28).
          where: contactMatchesEmail(senderEmail),
          select: { id: true },
        })
      )?.id ??
      null)
    : null;

  try {
    const message = await createMessage(db, {
      channelId: data.channelId,
      direction: MessageDirection.incoming,
      senderContactId,
      senderRaw: data.senderRaw ?? null,
      senderName: data.senderName ?? null,
      recipients: data.recipients ?? null,
      externalId: data.externalId,
      externalThreadId: data.externalThreadId ?? null,
      subjectLine: data.subjectLine ?? null,
      content: data.content ?? null,
      contentHtml: data.contentHtml ?? null,
      receivedAt: data.receivedAt ?? new Date(),
    });
    // Ancré dans une fenêtre ouverte → le sujet refait surface dans le fil des
    // ouverts. Best-effort, hors transaction du message.
    if (message.subjectId) {
      await db.subject.updateMany({
        where: { id: message.subjectId },
        data: { lastActivityAt: new Date() },
      });
    }
    // Recevoir prouve la connexion : un statut « en attente » ou « en erreur »
    // resté en base à tort ne survit pas au premier message (PITFALLS #53).
    await confirmChannelConnected(db, data.channelId);
    return { message, created: true };
  } catch (err) {
    // Course entre deux livraisons concurrentes : la contrainte unique a rejeté
    // le second insert. On relit et on renvoie l'existant — pas un doublon.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      const raced = await db.message.findFirst({
        where: { channelId: data.channelId, externalId: data.externalId },
      });
      if (raced) return { message: raced, created: false };
    }
    throw err;
  }
}

// ─────────────────────────────────────────────────────────────
// Ingestion entrante WhatsApp (M6.4) — même contrat que l'email. WhatsApp n'a
// PAS de ligne d'objet : c'est le `chat_id` (groupe) ou le numéro (direct) qui
// porte l'identité de la conversation. Cette asymétrie est absorbée par
// `conversationIdentity()` — l'ingestion, elle, est identique des deux côtés.
// ─────────────────────────────────────────────────────────────

export const ingestInboundWhatsAppSchema = z.object({
  channelId: z.uuid(),
  // Idempotence : identifiant du message chez Unipile (messaging `message_id`).
  externalId: z.string().trim().min(1).max(255),
  // Le `chat_id` WhatsApp = le fil de discussion. Sert au rattachement ET à la
  // réponse (le composer répond dans ce chat). Toujours présent en pratique.
  externalThreadId: z.string().trim().max(255).optional().nullable(),
  // Numéro / identifiant WhatsApp brut de l'expéditeur (cf. modèle : « adresse
  // email ou numéro »). Peut être absent pour un événement système.
  senderRaw: z.string().trim().max(320).optional().nullable(),
  // Nom de profil WhatsApp (« Leroy Frederique ») — label lisible avant contact.
  senderName: z.string().trim().max(200).optional().nullable(),
  // Message reçu dans un GROUPE WhatsApp (`is_group` du webhook). Marque le sujet
  // comme « de groupe » → réponse par défaut à Tous (cf. composer fiche sujet).
  isGroup: z.boolean().optional().nullable(),
  content: z.string().optional().nullable(),
  receivedAt: z.date().optional().nullable(),
  /** Ce message mentionne le dirigeant (M29.2) — jugé par l'appelant, d'après l'annuaire. */
  mentionsSelf: z.boolean().optional(),
});

export type IngestInboundWhatsAppInput = z.infer<
  typeof ingestInboundWhatsAppSchema
>;

/**
 * Persiste un message WhatsApp entrant, de façon IDEMPOTENTE. Comme pour
 * l'email, le rangement est délégué à `createMessage` (conversation + règle
 * d'ancrage) : il n'y a plus de résolution de sujet propre à WhatsApp.
 */
export async function ingestInboundWhatsApp(
  db: TenantDb,
  input: IngestInboundWhatsAppInput,
  /**
   * Annuaire des fils (M6bis.7) — OPTIONNEL : sans lui, l'ingestion se comporte
   * exactement comme avant (type d'après `is_group`, groupe nommé « Groupe
   * WhatsApp »). C'est ce qui laisse les tests et les seeds sans dépendance
   * réseau.
   */
  chats?: WhatsAppChatDirectoryPort | null,
): Promise<{
  message: Awaited<ReturnType<typeof createMessage>>;
  created: boolean;
}> {
  const data = ingestInboundWhatsAppSchema.parse(input);

  const existing = await db.message.findFirst({
    where: { channelId: data.channelId, externalId: data.externalId },
  });
  if (existing) return { message: existing, created: false };

  // Résout l'interlocuteur : contact déjà vu pour ce numéro (senderRaw dans un
  // message précédent), à défaut un contact dont le téléphone correspond.
  const senderNumber = data.senderRaw?.trim() || null;
  const senderContactId = senderNumber
    ? ((
        await db.message.findFirst({
          where: {
            senderRaw: { equals: senderNumber, mode: "insensitive" },
            senderContactId: { not: null },
          },
          select: { senderContactId: true },
          orderBy: { createdAt: "desc" },
        })
      )?.senderContactId ??
      (
        await db.contact.findFirst({
          // Rattache aussi sur un numéro SECONDAIRE du contact (2026-07-28).
          where: contactMatchesPhone(senderNumber),
          select: { id: true },
        })
      )?.id ??
      null)
    : null;

  // Nom et type réels du fil. Placé APRÈS le court-circuit d'idempotence : une
  // re-livraison du même webhook ne doit rien coûter en réseau. En régime établi
  // (fil déjà connu et nommé) la résolution se fait par une simple lecture en base.
  const chat = await resolveWhatsAppChatIdentity(
    db,
    { chatId: data.externalThreadId, isGroupHint: data.isGroup },
    chats,
  );

  try {
    const message = await createMessage(db, {
      channelId: data.channelId,
      direction: MessageDirection.incoming,
      senderContactId,
      senderRaw: data.senderRaw ?? null,
      senderName: data.senderName ?? null,
      externalId: data.externalId,
      externalThreadId: data.externalThreadId ?? null,
      isGroup: chat.isGroup,
      groupTitle: chat.groupTitle,
      // WhatsApp n'a pas d'objet → subjectLine reste null.
      content: data.content ?? null,
      mentionsSelf: data.mentionsSelf ?? false,
      receivedAt: data.receivedAt ?? new Date(),
    });
    if (message.subjectId) {
      await db.subject.updateMany({
        where: { id: message.subjectId },
        data: { lastActivityAt: new Date() },
      });
    }
    // Même règle que l'e-mail : recevoir prouve la connexion (PITFALLS #53).
    await confirmChannelConnected(db, data.channelId);
    return { message, created: true };
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      const raced = await db.message.findFirst({
        where: { channelId: data.channelId, externalId: data.externalId },
      });
      if (raced) return { message: raced, created: false };
    }
    throw err;
  }
}

export const ingestOutboundWhatsAppSchema = z.object({
  channelId: z.uuid(),
  /** Idempotence : identifiant du message chez Unipile — nos propres envois le portent déjà. */
  externalId: z.string().trim().min(1).max(255),
  /** Le `chat_id` : c'est lui qui retrouve la conversation directe. */
  externalThreadId: z.string().trim().min(1).max(255),
  content: z.string().optional().nullable(),
  sentAt: z.date().optional().nullable(),
});

export type IngestOutboundWhatsAppInput = z.infer<
  typeof ingestOutboundWhatsAppSchema
>;

/**
 * Une réponse que le dirigeant a envoyée DEPUIS SON TÉLÉPHONE (M7 tranche 11) :
 * l'agrégateur la rejoue en « message reçu » marqué `is_sender`. Nos propres
 * envois, déjà en base sous le même identifiant, retombent sur l'idempotence
 * — rien n'est dupliqué. Une réponse inconnue entre comme un envoi ordinaire :
 * dans la conversation que le fil désigne — un fil direct COMME UN GROUPE, où
 * ce que le dirigeant écrit est la moitié de l'échange —, rattachée au sujet
 * qui l'écoute, et `createMessage` coche la tâche de réponse par
 * correspondance et pose « En attente » comme pour un envoi depuis Relvo
 * (05 §4.1). Un fil que Relvo ne connaît pas (le dirigeant écrit le premier à
 * un numéro, ou dans un groupe où personne n'a encore écrit) n'est pas rangé :
 * `message: null`, rien n'est inventé.
 */
export async function ingestOutboundWhatsApp(
  db: TenantDb,
  input: IngestOutboundWhatsAppInput,
): Promise<{
  message: Awaited<ReturnType<typeof createMessage>> | null;
  created: boolean;
}> {
  const data = ingestOutboundWhatsAppSchema.parse(input);

  const existing = await db.message.findFirst({
    where: { channelId: data.channelId, externalId: data.externalId },
  });
  if (existing) return { message: existing, created: false };

  // La conversation du fil — la vraie, jamais un fantôme (PITFALLS #75) —,
  // directe ou de groupe : c'est à elle qu'on demande la nature du fil, comme
  // pour un envoi depuis Relvo (`sendWhatsAppReply`).
  const conversation = await conversationDuFil(db, {
    channelId: data.channelId,
    externalThreadId: data.externalThreadId,
  });
  if (!conversation) return { message: null, created: false };
  const groupe = conversation.type === ConversationType.whatsapp_group;

  try {
    const message = await createMessage(db, {
      channelId: data.channelId,
      direction: MessageDirection.outgoing,
      joinListening: true,
      recipientContactId: conversation.contactId,
      interlocutorRaw: groupe ? null : conversation.interlocutorRaw,
      isGroup: groupe,
      groupTitle: groupe ? conversation.title : null,
      externalId: data.externalId,
      externalThreadId: data.externalThreadId,
      content: data.content ?? null,
      sentAt: data.sentAt ?? new Date(),
      status: MessageStatus.sent,
    });
    if (message.subjectId) {
      await db.subject.updateMany({
        where: { id: message.subjectId },
        data: { lastActivityAt: new Date() },
      });
    }
    return { message, created: true };
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      const raced = await db.message.findFirst({
        where: { channelId: data.channelId, externalId: data.externalId },
      });
      if (raced) return { message: raced, created: false };
    }
    throw err;
  }
}

// ─────────────────────────────────────────────────────────────
// Un e-mail envoyé DEPUIS UN CLIENT DE MESSAGERIE (Gmail, Outlook, le
// téléphone) — l'agrégateur le rejoue en `mail_sent`. Tant que le dirigeant ne
// répond pas toujours depuis Relvo, ces envois comptent autant que les autres.
// ─────────────────────────────────────────────────────────────

export const ingestOutboundEmailSchema = z.object({
  channelId: z.uuid(),
  /** Idempotence : l'identifiant de l'e-mail chez l'agrégateur. */
  externalId: z.string().trim().min(1).max(255),
  /** La référence de suivi que l'agrégateur donne à un envoi fait PAR LUI —
   *  c'est sous elle que nos propres envois sont en base. */
  trackingId: z.string().trim().max(255).optional().nullable(),
  /** `unipile` quand l'e-mail est parti par l'agrégateur (donc par Relvo),
   *  `external` quand il est parti d'un client de messagerie. */
  origin: z.string().trim().max(40).optional().nullable(),
  externalThreadId: z.string().trim().max(255).optional().nullable(),
  /** Destinataires To+Cc : le premier To est l'interlocuteur, l'ensemble forme
   *  le SET de la conversation (notre propre adresse retirée). */
  recipients: z.array(z.string().trim().max(320)).min(1),
  subjectLine: z.string().trim().max(500).optional().nullable(),
  content: z.string().optional().nullable(),
  contentHtml: z.string().optional().nullable(),
  sentAt: z.date().optional().nullable(),
});

export type IngestOutboundEmailInput = z.infer<
  typeof ingestOutboundEmailSchema
>;

/**
 * Persiste un e-mail que le dirigeant a envoyé depuis un client de messagerie,
 * de façon IDEMPOTENTE. Un envoi fait depuis Relvo est déjà en base sous sa
 * référence de suivi : l'agrégateur le rejoue avec cette référence et l'origine
 * « unipile », et rien n'est dupliqué — ni sur une seconde livraison du même
 * webhook. Un envoi venu d'ailleurs entre comme un envoi ordinaire : dans la
 * conversation que l'objet et les destinataires désignent — créée s'il écrit le
 * premier —, rattaché à le sujet qui l'écoute s'il y en a une, la tâche de
 * réponse cochée par correspondance et « En attente » posé (05 §4.1). Sans
 * écoute, le message reste orphelin dans sa conversation : la réponse qui
 * viendra se triera avec lui sous les yeux.
 */
export async function ingestOutboundEmail(
  db: TenantDb,
  input: IngestOutboundEmailInput,
): Promise<{
  message: Awaited<ReturnType<typeof createMessage>> | null;
  created: boolean;
}> {
  const data = ingestOutboundEmailSchema.parse(input);

  const existing = await db.message.findFirst({
    where: {
      channelId: data.channelId,
      externalId: {
        in: [data.externalId, data.trackingId ?? ""].filter(Boolean),
      },
    },
  });
  if (existing) return { message: existing, created: false };
  // Parti par l'agrégateur sans que Relvo le connaisse : ce n'est pas un envoi
  // du dirigeant depuis son client — on n'invente rien.
  if (data.origin?.toLowerCase() === "unipile") {
    return { message: null, created: false };
  }

  const recipients = data.recipients
    .map((r) => r.trim())
    .filter((r) => r.length > 0);
  if (recipients.length === 0) return { message: null, created: false };
  const recipientContactId =
    (
      await db.contact.findFirst({
        where: contactMatchesAnyEmail(recipients),
        select: { id: true },
      })
    )?.id ?? null;

  try {
    const message = await createMessage(db, {
      channelId: data.channelId,
      direction: MessageDirection.outgoing,
      joinListening: true,
      recipientContactId,
      interlocutorRaw: recipients[0],
      recipients,
      externalId: data.externalId,
      externalThreadId: data.externalThreadId ?? null,
      subjectLine: data.subjectLine ?? null,
      content: data.content ?? null,
      contentHtml: data.contentHtml ?? null,
      sentAt: data.sentAt ?? new Date(),
      status: MessageStatus.sent,
    });
    if (message.subjectId) {
      await db.subject.updateMany({
        where: { id: message.subjectId },
        data: { lastActivityAt: new Date() },
      });
    }
    return { message, created: true };
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      const raced = await db.message.findFirst({
        where: { channelId: data.channelId, externalId: data.externalId },
      });
      if (raced) return { message: raced, created: false };
    }
    throw err;
  }
}

// ─────────────────────────────────────────────────────────────
// Envoi sortant (M5.6) — répondre DEPUIS la vraie adresse de l'utilisateur via
// le port d'envoi injecté (Unipile côté web). Le brouillon du composer ne part
// JAMAIS tout seul : c'est cette fonction, déclenchée par l'utilisateur, qui
// envoie puis journalise un Message sortant rattaché au sujet.
// ─────────────────────────────────────────────────────────────

export const sendEmailReplySchema = z
  .object({
    /** Le sujet que la réponse porte ; aucun quand elle part d'une conversation
     *  que nul sujet ne porte — c'est la lecture qui la rangera (M32.10). */
    subjectId: z.uuid().optional().nullable(),
    /** DANS QUEL OBJET répondre (M32.11) : l'objet normalisé d'un échange de la
     *  conversation. La réponse reprend son intitulé (« Re: … ») et son fil. */
    objet: z.string().trim().max(500).optional().nullable(),
    /** UN NOUVEL OBJET (M32.11) : un nouvel e-mail à cette personne, dans la
     *  même conversation — il ne répond à aucun message. */
    nouvelObjet: z.string().trim().min(1).max(500).optional().nullable(),
    channelId: z.uuid(),
    // SET de destinataires (M6quater) : une conversation e-mail groupe TOUT son set
    // (« reply-all »). Répondre à un seul romprait le groupe ET, surtout, ferait
    // retomber le message sortant sur une clé de conversation différente
    // (`email:<objet>:<set réduit>`) → un fil fantôme hors du sujet. On renvoie donc
    // au set complet, et on le passe à `createMessage` (`recipients`) pour que la
    // clé recalculée coïncide avec celle de la conversation d'origine.
    to: z
      .array(
        z.object({
          identifier: z.email(),
          displayName: z.string().trim().max(200).optional(),
        }),
      )
      .min(1),
    // Interlocuteur PRINCIPAL destinataire (contact du composer). Sert à rattacher
    // le message sortant à un contact ; facultatif pour un groupe sans contact
    // unique (le rattachement de la conversation, lui, tient par `conversationId`).
    recipientContactId: z.uuid().optional().nullable(),
    // Conversation de DÉPART : l'objet de la réponse en est dérivé (« Re: » +
    // l'objet du fil). ⚠️ JAMAIS le titre du sujet : la clé d'une conversation
    // e-mail contient l'objet normalisé, un autre objet ouvre un fil fantôme
    // (PITFALLS.md #50). `subject` explicite reste possible pour un appelant qui
    // sait ce qu'il fait (tests, envoi hors fil).
    conversationId: z.uuid().optional(),
    subject: z.string().trim().min(1).max(500).optional(),
    body: z.string().min(1),
  })
  .refine((d) => Boolean(d.subject || d.conversationId), {
    message: "L'objet de la réponse ou la conversation de départ est requis.",
    path: ["subject"],
  });

export type SendEmailReplyInput = z.infer<typeof sendEmailReplySchema>;

/**
 * Un envoi qui échoue sur des identifiants invalides (port marqué
 * `channelUnhealthy`) bascule le canal en « erreur » : la pastille des Réglages
 * cesse d'afficher « Connecté » à tort et le bouton Reconnecter apparaît. On ne
 * touche PAS au statut sur un échec transitoire (réseau) — seul le signal
 * explicite du port compte. Best-effort : ne jamais masquer l'erreur d'origine.
 */
async function markChannelUnhealthyIfNeeded(
  db: TenantDb,
  channelId: string,
  error: unknown,
): Promise<void> {
  if (
    !isDomainError(error) ||
    (error.details as { channelUnhealthy?: boolean } | undefined)
      ?.channelUnhealthy !== true
  ) {
    return;
  }
  try {
    await db.channelConfig.updateMany({
      where: { channelId },
      data: { status: ChannelConfigStatus.error },
    });
  } catch {
    // On ne fait pas échouer davantage l'envoi pour une écriture de statut.
  }
}

/** Le fournisseur d'un canal, tel que la base le garde (contrainte de vérification). */
function providerOf(raw: string | null | undefined): ChannelProvider {
  return CHANNEL_PROVIDERS.includes(raw as ChannelProvider)
    ? (raw as ChannelProvider)
    : "unipile";
}

export async function sendEmailReply(
  db: TenantDb,
  sender: EmailSenderPort,
  input: SendEmailReplyInput,
) {
  const data = sendEmailReplySchema.parse(input);

  if (data.subjectId) {
    assertFound(
      await db.subject.findFirst({ where: { id: data.subjectId } }),
      "Sujet",
    );
  }
  const channel = assertFound(
    await db.channel.findFirst({
      where: { id: data.channelId },
      include: { config: true, account: { select: { basculeAt: true } } },
    }),
    "Canal",
  );
  const externalAccountId = channel.config?.externalAccountId;
  if (!externalAccountId) {
    throw new DomainError(
      "INVALID_STATE",
      "Ce canal n'est pas connecté : impossible d'envoyer un email.",
    );
  }

  const identifiers = data.to.map((t) => t.identifier);

  // L'objet : celui du FIL de départ quand on l'a (« Re: <objet> »), sinon
  // celui que l'appelant impose.
  let subjectLine = data.subject ?? "Re:";
  // Le message auquel on répond : le dernier reçu de la conversation sur ce
  // canal — c'est par lui que le fournisseur met la réponse dans le fil.
  let enReponseA: OutboundEmail["enReponseA"] = null;
  if (data.conversationId) {
    const conversation = assertFound(
      await db.conversation.findFirst({
        where: { id: data.conversationId },
        select: { title: true },
      }),
      "Conversation",
    );
    subjectLine = replySubjectLine(conversation.title);
    // Avec une personne, plusieurs objets s'enchaînent dans la conversation :
    // la réponse part dans celui qui est choisi — son dernier e-mail reçu
    // donne l'intitulé et le fil. Un NOUVEL objet n'en reprend aucun.
    const recus = data.nouvelObjet
      ? []
      : await db.message.findMany({
          where: {
            conversationId: data.conversationId,
            channelId: data.channelId,
            direction: MessageDirection.incoming,
            externalId: { not: null },
          },
          orderBy: { receivedAt: "desc" },
          take: data.objet ? 200 : 1,
          select: {
            externalId: true,
            externalThreadId: true,
            subjectLine: true,
          },
        });
    const dernierRecu = data.objet
      ? recus.find(
          (m) => normalizeSubjectLine(m.subjectLine ?? "") === data.objet,
        )
      : recus[0];
    if (data.nouvelObjet) subjectLine = data.nouvelObjet;
    else if (data.objet && dernierRecu?.subjectLine)
      subjectLine = replySubjectLine(dernierRecu.subjectLine);
    else if (data.objet) subjectLine = replySubjectLine(data.objet);
    if (dernierRecu?.externalId) {
      enReponseA = {
        externalId: dernierRecu.externalId,
        externalThreadId: dernierRecu.externalThreadId ?? null,
      };
    }
  }

  let emailId: string | null;
  try {
    ({ emailId } = await sender.sendEmail({
      provider: providerOf(channel.config?.provider),
      externalAccountId,
      to: data.to.map((t) => ({
        identifier: t.identifier,
        display_name: t.displayName,
      })),
      subject: subjectLine,
      body: data.body,
      enReponseA,
    }));
  } catch (error) {
    await markChannelUnhealthyIfNeeded(db, data.channelId, error);
    throw error;
  }

  // Destinataire principal : celui passé par l'appelant (interlocuteur
  // sélectionné) ; à défaut, on retombe sur le premier contact reconnu du set.
  const recipientContactId =
    data.recipientContactId ??
    (
      await db.contact.findFirst({
        // Reconnaît un contact du set même sur une adresse secondaire.
        where: contactMatchesAnyEmail(identifiers),
        select: { id: true },
      })
    )?.id ??
    null;

  try {
    return await createMessage(db, {
      channelId: data.channelId,
      direction: MessageDirection.outgoing,
      subjectId: data.subjectId ?? undefined,
      recipientContactId,
      // Le SET complet → `participantsRaw` recalculé = celui de la conversation
      // d'origine → le sortant retombe dans LA MÊME conversation e-mail.
      recipients: identifiers,
      externalId: emailId,
      // Compte basculé : la réponse garde le fil du message auquel elle
      // répond — c'est lui qui la laisse dans le fil même quand elle ne part
      // qu'à une personne (M30.2, « le fil décide »).
      ...(channel.account?.basculeAt && enReponseA?.externalThreadId
        ? { externalThreadId: enReponseA.externalThreadId }
        : {}),
      subjectLine,
      content: data.body,
      status: MessageStatus.sent,
    });
  } catch (err) {
    // L'écho de notre envoi a pu entrer AVANT nous (le relais Gmail notifie en
    // quelques secondes, M24.5) : le message est en base sous le même
    // identifiant, c'est lui qu'on rend — jamais un doublon, jamais une
    // erreur sur un e-mail parti.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002" &&
      emailId
    ) {
      const echo = await db.message.findFirst({
        where: { channelId: data.channelId, externalId: emailId },
      });
      if (echo) return echo;
    }
    throw err;
  }
}

// ─────────────────────────────────────────────────────────────
// Envoi sortant WhatsApp (M6.5) — répondre DANS un fil existant. Le `chatId`
// vient d'un message entrant du même contact (stocké en `externalThreadId`).
// Comme l'email, le brouillon ne part jamais seul : c'est cette fonction,
// déclenchée par l'utilisateur, qui envoie puis journalise le Message sortant.
// ─────────────────────────────────────────────────────────────

export const sendWhatsAppReplySchema = z.object({
  /** Le sujet que la réponse porte ; aucun quand nul sujet ne porte la conversation (M32.10). */
  subjectId: z.uuid().optional().nullable(),
  channelId: z.uuid(),
  // Fil WhatsApp cible (chat_id Unipile), connu via un message entrant.
  chatId: z.string().trim().min(1).max(255),
  // La conversation que l'écran a ouverte : quand elle est là, c'est elle qui
  // reçoit la réponse — sans la chercher par le fil (PITFALLS #75).
  conversationId: z.uuid().optional().nullable(),
  // Interlocuteur destinataire (contact sélectionné dans le composer) : sans lui
  // le message sortant ne serait rattaché à personne et disparaîtrait du fil
  // filtré par interlocuteur.
  recipientContactId: z.uuid().optional().nullable(),
  body: z.string().min(1),
});

export type SendWhatsAppReplyInput = z.infer<typeof sendWhatsAppReplySchema>;

export async function sendWhatsAppReply(
  db: TenantDb,
  sender: WhatsAppSenderPort,
  input: SendWhatsAppReplyInput,
) {
  const data = sendWhatsAppReplySchema.parse(input);

  if (data.subjectId) {
    assertFound(
      await db.subject.findFirst({ where: { id: data.subjectId } }),
      "Sujet",
    );
  }
  const channel = assertFound(
    await db.channel.findFirst({
      where: { id: data.channelId },
      include: { config: true },
    }),
    "Canal",
  );
  if (!channel.config?.externalAccountId) {
    throw new DomainError(
      "INVALID_STATE",
      "Ce canal n'est pas connecté : impossible d'envoyer un message.",
    );
  }

  let messageId: string | null;
  try {
    ({ messageId } = await sender.sendMessage({
      chatId: data.chatId,
      text: data.body,
    }));
  } catch (error) {
    await markChannelUnhealthyIfNeeded(db, data.channelId, error);
    throw error;
  }

  // La conversation CIBLE est celle du fil (`chat_id`), connue par un message
  // reçu. Son identité est l'INTERLOCUTEUR pour un fil direct (`wa-direct:
  // <numéro brut>`) et le fil pour un groupe (`wa-group:<chat_id>`) : c'est à
  // elle qu'on demande l'interlocuteur, le contact et la nature du fil, pour
  // que la réponse retombe dans LA MÊME conversation. Sans cela, le sortant
  // se rangeait sous `wa-direct:thread:<chat_id>` — une conversation fantôme
  // que personne n'ouvre, et la réponse « disparaissait » du fil (PITFALLS
  // #75). Un fil qui porte encore un fantôme ne doit pas le rendre : c'est
  // `conversationDuFil` qui tranche — la conversation que l'écran désigne
  // d'abord. Le même chemin que l'écho d'une réponse écrite depuis le
  // téléphone (`ingestOutboundWhatsApp`).
  const fil = await conversationDuFil(db, {
    channelId: data.channelId,
    externalThreadId: data.chatId,
    conversationId: data.conversationId,
  });
  const groupe = fil?.type === ConversationType.whatsapp_group;

  return createMessage(db, {
    channelId: data.channelId,
    direction: MessageDirection.outgoing,
    subjectId: data.subjectId ?? undefined,
    recipientContactId: data.recipientContactId ?? fil?.contactId ?? null,
    interlocutorRaw: groupe ? null : (fil?.interlocutorRaw ?? null),
    isGroup: groupe,
    groupTitle: groupe ? (fil?.title ?? null) : null,
    externalId: messageId,
    // On garde le fil pour recoller l'écho entrant (anti-loop) et filtrer la
    // conversation par interlocuteur.
    externalThreadId: data.chatId,
    content: data.body,
    status: MessageStatus.sent,
  });
}

/** Intitulé de sujet dérivé d'un message : objet d'email, sinon extrait du corps. */
function deriveSubjectTitle(
  subjectLine: string | null,
  content: string | null,
): string {
  const fromLine = subjectLine?.trim();
  if (fromLine) return fromLine.slice(0, 200);
  const fromContent = content?.replace(/\s+/g, " ").trim();
  if (fromContent) return fromContent.slice(0, 80);
  return "Nouveau sujet";
}

/**
 * Crée un Sujet À PARTIR d'un message reçu (le réflexe « Relvo aurait dû m'en
 * faire un sujet »). Crée le contact si l'expéditeur n'était qu'un `sender_raw`
 * (invariant n°12 : un contact naît à la création d'un sujet), rattache le
 * message au nouveau sujet (`linked`) et journalise. Retourne le sujet créé.
 */
export const openSubjectOnConversationSchema = z.object({
  conversationId: z.uuid(),
  /**
   * DÉBUT de l'écoute. **null → tout le fil** (cas email : le sujet EST le fil,
   * amont compris). **posée → à partir de ce message** (cas WhatsApp). La logique
   * de balayage teste CETTE ancre, jamais le canal (invariant n°13bis).
   */
  anchorMessageId: z.uuid().optional().nullable(),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(5000).optional().nullable(),
  folderId: z.uuid().optional().nullable(),
  createdByActor: z.enum(Actor).optional(),
  /** Posée par le tri quand le fil est urgent (05 §5.4) ; normale sinon. */
  priority: z.enum(Priority).optional(),
});

export type OpenSubjectOnConversationInput = z.infer<
  typeof openSubjectOnConversationSchema
>;

/**
 * PRIMITIVE UNIQUE de M6ter — ouvrir un sujet EN ÉCOUTE sur une conversation,
 * avec une ancre OPTIONNELLE. C'est le seul geste qui ouvre une écoute ; qui
 * l'appelle ne fait que choisir l'ancre. Le balayage
 * (`sweepConversationIntoSubject`) teste l'ancre, pas le canal : ancre nulle =
 * tout le fil, ancre posée = à partir d'elle.
 *
 * ⚠️ GARDE V1 : une conversation ne porte qu'UNE écoute active à la fois — un
 * lien dont la borne de fin n'est pas posée (`closingMessageId == null`). Cette
 * seule condition couvre les deux régimes sans tester le canal : email (lien
 * permanent, toujours actif → 1:1 permanent) et WhatsApp (borne posée à la
 * clôture → un nouveau sujet peut rouvrir une écoute sur le même fil).
 */
export async function openSubjectOnConversation(
  db: TenantDb,
  input: OpenSubjectOnConversationInput,
) {
  const data = openSubjectOnConversationSchema.parse(input);

  const conversation = assertFound(
    await db.conversation.findFirst({ where: { id: data.conversationId } }),
    "Conversation",
  );

  // ⚠️ La garde « au plus un sujet ouvert par conversation » est LEVÉE
  // (2026-07-24, demande produit) : ouvrir un nouveau sujet sur une conversation
  // déjà écoutée par un autre sujet est désormais permis (0/1/n sujets par fil).
  //
  // Message « graine » : l'ancre si fournie, sinon le PLUS ANCIEN message du fil
  // (cas email — on lit l'objet et l'interlocuteur du fil au démarrage).
  const seed = await db.message.findFirst({
    where: data.anchorMessageId
      ? { id: data.anchorMessageId }
      : { conversationId: conversation.id },
    orderBy: data.anchorMessageId
      ? undefined
      : [{ createdAt: "asc" }, { id: "asc" }],
  });

  // Groupe : le sujet représente le GROUPE, pas un membre → aucun contact
  // matérialisé en masse (invariant n°12). On lit le TYPE sur la conversation,
  // plus fiable que le `isGroup` d'un message isolé.
  const isGroup = conversation.type === ConversationType.whatsapp_group;

  // Contact : le fil s'il en porte un, sinon l'expéditeur de la graine réutilisé
  // ou matérialisé depuis son `sender_raw` (nom de profil privilégié).
  // L'acteur du contact suit celui du sujet : ouvert par Relvo, le contact naît
  // `auto` — « à compléter » tant que l'utilisateur ne l'a pas vérifié (04 §10).
  let contactId = isGroup
    ? null
    : (conversation.contactId ?? seed?.senderContactId ?? null);
  if (!isGroup && !contactId && seed && (seed.senderName || seed.senderRaw)) {
    // Sans nom d'affichage, l'adresse tient lieu de nom (provisoire, jusqu'à
    // ce que Relvo lise la signature) — et elle est AUSSI l'e-mail de la fiche.
    const rawId = seed.senderRaw?.trim() || null;
    const nom = seed.senderName?.trim() || rawId || "";
    const adresse = rawId ?? (nom.includes("@") ? nom : null);
    const isEmail = adresse?.includes("@") ?? false;
    const contact = await createContact(db, {
      ...splitFullName(nom),
      email: isEmail ? adresse : null,
      phone: adresse && !isEmail ? adresse : null,
      sourceActor: data.createdByActor ?? Actor.user,
    });
    contactId = contact.id;
    if (seed.senderContactId == null) {
      await db.message.updateMany({
        where: { id: seed.id },
        data: { senderContactId: contactId },
      });
    }
    if (!conversation.contactId) {
      await db.conversation.updateMany({
        where: { id: conversation.id },
        data: { contactId },
      });
    }
  }

  // Titre : avec ancre, on le dérive du message d'ancre ; sans ancre (email),
  // l'objet du fil EST le titre (c'est le titre de la conversation).
  const title =
    data.title ??
    (data.anchorMessageId && seed
      ? deriveSubjectTitle(seed.subjectLine, seed.content)
      : conversation.title);

  const subject = await createSubject(db, {
    title,
    description: data.description ?? null,
    folderId: data.folderId ?? seed?.folderId ?? null,
    contactIds: contactId ? [contactId] : [],
    createdByActor: data.createdByActor ?? Actor.user,
    priority: data.priority,
  });

  await db.subjectConversation.create({
    data: {
      subjectId: subject.id,
      conversationId: conversation.id,
      anchorMessageId: data.anchorMessageId ?? null,
    } satisfies TenantCreate<Prisma.SubjectConversationUncheckedCreateInput> as Prisma.SubjectConversationUncheckedCreateInput,
  });

  const { swept } = await sweepConversationIntoSubject(db, {
    conversationId: conversation.id,
    subjectId: subject.id,
    anchorMessageId: data.anchorMessageId ?? null,
  });

  await db.subject.updateMany({
    where: { id: subject.id },
    data: { lastActivityAt: new Date() },
  });

  // Un SEUL événement de synthèse si l'écoute a emporté d'autres messages.
  if (swept > 1) {
    const others = swept - 1;
    const plural = others > 1 ? "s" : "";
    await logEvent(db, {
      entityType: "subject",
      entityId: subject.id,
      subjectId: subject.id,
      eventType: EVENT_TYPES.messageLinked,
      title: `${others} message${plural} de la conversation couvert${plural} par le sujet`,
      actor: "system",
    });
  }

  return getSubject(db, subject.id);
}

// ─────────────────────────────────────────────────────────────
// Pile d'événements (page Messages) — Relvo n'est pas un gestionnaire de
// conversation : les messages reçus sont une PILE d'événements, jamais une
// timeline d'échanges. On ne sert donc que l'`incoming` (aucun envoyé), et le
// seul moyen d'interagir reste le Sujet. Deux vues : « Tous » et « Sans sujet ».
// ─────────────────────────────────────────────────────────────
