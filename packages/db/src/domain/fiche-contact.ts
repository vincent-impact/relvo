import type { Subject } from "../generated/prisma/client";
import {
  type ChannelType,
  MessageDirection,
  SubjectStatus,
} from "../generated/prisma/enums";
import type { TenantDb } from "../tenant";
import { type ActiviteDAnnuaire } from "./annuaire";
import { boiteCourte } from "./channels";
import { memeNumero } from "./telephone";

// LA FICHE D'UN CONTACT (M44.7) — ce que la page lit d'une personne. Elle
// MÈNE à ce qu'on a échangé avec elle, elle ne le montre pas : une ligne par
// conversation qui est LA SIENNE — où elle est seule en face du dirigeant —,
// et ses sujets en cours. Aucun message ne se lit ici, et l'on n'y répond pas :
// l'écran de conversation reste la seule surface d'affichage et de réponse
// (invariant n° 11). L'actualité reste sur la conversation, jamais sur la
// fiche : ce que Relvo dit du contact est sa note d'une ligne (`relvoNote`).

/** Une conversation du contact : de quoi l'ouvrir, et dire d'où elle vient. */
export type ConversationDuContact = {
  id: string;
  canal: ChannelType;
  /** La boîte par où elle arrive, en court : « contact@ », « WhatsApp ». */
  boite: string;
  lastMessageAt: Date | null;
};

export type FicheDuContact = {
  contact: {
    id: string;
    firstName: string | null;
    lastName: string;
    company: string | null;
    email: string | null;
    phone: string | null;
    additionalEmails: string[];
    additionalPhones: string[];
    status: string;
    role: string | null;
    /** La note d'une ligne de Relvo : son rôle pour le dirigeant, son ton, ses habitudes. */
    relvoNote: string | null;
    /** La note du dirigeant. */
    notes: string | null;
  };
  activites: ActiviteDAnnuaire[];
  /** Ses conversations, la plus récente d'abord — une par canal, le plus souvent. */
  conversations: ConversationDuContact[];
  /**
   * LA COORDONNÉE D'OÙ IL ÉCRIT : celle de la fiche qui a envoyé son dernier
   * message (M24.8 — déduit du dernier message reçu, jamais saisi). `null`
   * tant qu'il n'a rien écrit, ou d'une adresse que la fiche ne porte pas.
   */
  ecritDe: string | null;
  /** Ses sujets en cours, celui qui a bougé en dernier d'abord. */
  sujets: Subject[];
};

export async function ficheDuContact(
  db: TenantDb,
  contactId: string,
): Promise<FicheDuContact | null> {
  const [fiche, conversations, dernier, sujets] = await Promise.all([
    db.contact.findFirst({
      where: { id: contactId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        company: true,
        email: true,
        phone: true,
        additionalEmails: true,
        additionalPhones: true,
        status: true,
        role: true,
        relvoNote: true,
        notes: true,
        activities: {
          orderBy: { activity: { position: "asc" } },
          select: {
            activity: { select: { id: true, name: true, color: true } },
          },
        },
      },
    }),
    // La sienne : il en est l'interlocuteur, ou le seul contact du fil.
    db.conversation.findMany({
      where: {
        OR: [{ contactId }, { contactIds: { equals: [contactId] } }],
      },
      orderBy: [
        { lastMessageAt: { sort: "desc", nulls: "last" } },
        { createdAt: "desc" },
      ],
      select: {
        id: true,
        lastMessageAt: true,
        channel: { select: { type: true, identifier: true } },
      },
    }),
    db.message.findFirst({
      where: {
        senderContactId: contactId,
        direction: MessageDirection.incoming,
      },
      orderBy: { receivedAt: "desc" },
      select: { senderRaw: true },
    }),
    db.subject.findMany({
      where: { status: SubjectStatus.open, contactIds: { has: contactId } },
      orderBy: [
        { lastActivityAt: { sort: "desc", nulls: "last" } },
        { openedAt: "desc" },
      ],
    }),
  ]);
  if (!fiche) return null;
  const { activities, ...contact } = fiche;

  const brut = dernier?.senderRaw?.trim() ?? "";
  const ecritDe = brut
    ? ([contact.email, ...contact.additionalEmails].find(
        (e) => e && e.toLowerCase() === brut.toLowerCase(),
      ) ??
      [contact.phone, ...contact.additionalPhones].find(
        (n) => n && memeNumero(n, brut),
      ) ??
      null)
    : null;

  return {
    contact,
    activites: activities.map((a) => a.activity),
    conversations: conversations.map((c) => ({
      id: c.id,
      canal: c.channel.type,
      boite: boiteCourte(c.channel),
      lastMessageAt: c.lastMessageAt,
    })),
    ecritDe,
    sujets,
  };
}
