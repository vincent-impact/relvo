import { z } from "zod";
import { loadFolderTree, presentationDe } from "./folders";
import {
  Actor,
  ChannelType,
  ConversationStatus,
  ConversationType,
  IgnoreReason,
  MessageDirection,
  SubjectStatus,
  TaskStatus,
  TriageConfidence,
  TriageNature,
  TriageVerdict,
} from "../generated/prisma/enums";
import { Prisma } from "../generated/prisma/client";
import type { TenantDb, Tx } from "../tenant";
import { contactDisplayName } from "./contacts";
import { avecLaCitation, resoudreMentions } from "./annuaire-messagerie";
import {
  PIECE_DE_FIL_SELECT,
  type PieceDeFil,
  pieceDeFil,
} from "./attachments";
import { assertFound } from "./errors";
import { EVENT_TYPES, logEvent } from "./events";
import {
  ADRESSE_SOI,
  CLE_FIL,
  type RangementEmail,
  cleDuFil,
  fournisseurDonneLeFil,
  prefixeDesFils,
  rangerEmail,
} from "./identite-email";
import type { TenantCreate } from "./helpers";
import { type Page, cursorArgs, paginationSchema, toPage } from "./pagination";
import type { WhatsAppChatDirectoryPort } from "./whatsapp-port";

// Domaine Conversations (M6bis) — la couche de TRANSPORT entre Message et
// Subject. Tout ici est DÉTERMINISTE et sans IA : à la réception, on calcule une
// clé canonique, on cherche la conversation correspondante, on la crée si elle
// n'existe pas. Ce calcul ne peut pas échouer — c'est ce qui fait disparaître la
// notion de « message orphelin ».
//
// Ce qui reste au niveau du MESSAGE (`Message.subjectId`), et pas ici :
// l'appartenance à un sujet. Une conversation n'est jamais découpée par thème,
// sinon il faudrait inférer le sujet à la réception et l'identité du fil
// deviendrait instable.

/**
 * Normalise un objet d'email pour le comparer d'un message à l'autre : retire
 * les préfixes de réponse/transfert (Re, Ré, Rép, Fwd, Tr, Aw, Answer…, y
 * compris répétés « Re: Re: »), écrase les espaces, passe en minuscules.
 *
 * ⚠️ La migration `20260720140000_m6bis_conversations` réimplémente cette règle
 * en SQL pour le backfill. Les deux doivent rester d'accord : si l'une dérive,
 * une réponse cesserait de rejoindre la conversation de son message de départ.
 */
/** Titre d'une conversation e-mail dont le message n'avait pas d'objet. */
export const EMAIL_NO_SUBJECT_TITLE = "(sans objet)";

/**
 * L'objet d'une RÉPONSE dans une conversation e-mail : « Re: » + l'objet du
 * fil, tel quel s'il porte déjà un préfixe de réponse. C'est le SEUL objet qui
 * ramène le message sortant dans la même conversation (la clé contient
 * l'objet normalisé) — jamais le titre du sujet, qui peut différer.
 */
export function replySubjectLine(conversationTitle: string): string {
  const title = conversationTitle.trim();
  if (!title || title === EMAIL_NO_SUBJECT_TITLE) return "Re:";
  return /^\s*(re|ré|rep|rép)\s*[:：]/i.test(title) ? title : `Re: ${title}`;
}

export function normalizeSubjectLine(raw: string): string {
  return raw
    .replace(
      /^(\s*(re|ré|rep|rép|répondre|réf|ref|fw|fwd|tr|aw|antw|answer|rv)\s*(\[\d+\])?\s*[:：]\s*)+/i,
      "",
    )
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Le SET de destinataires externes d'un e-mail (M6quater) : l'interlocuteur et
 * les To/Cc, NOS propres adresses retirées, en minuscules, dédupliqué, trié.
 * Fonction pure, partagée par le rangement (`createMessage`) et par la garde
 * des conversations ignorées (`./reception`) : les deux doivent retomber sur la
 * MÊME clé, sinon un fil ignoré se rouvrirait sous une clé voisine.
 */
export function emailParticipants(args: {
  /** « Nous » : l'identifiant du canal et l'e-mail de connexion du compte. */
  selfAddresses: readonly (string | null | undefined)[];
  interlocutorRaw: string | null | undefined;
  recipients: readonly string[] | null | undefined;
}): string[] {
  const selfSet = new Set(
    args.selfAddresses
      .filter((a): a is string => Boolean(a))
      .map((a) => a.trim().toLowerCase()),
  );
  const raw = [args.interlocutorRaw, ...(args.recipients ?? [])]
    .filter((a): a is string => Boolean(a))
    .map((a) => a.trim().toLowerCase())
    .filter((a) => a && !selfSet.has(a));
  return Array.from(new Set(raw)).sort();
}

export const resolveConversationSchema = z.object({
  channelId: z.uuid(),
  channelType: z.enum(ChannelType),
  /** Email ou numéro de l'INTERLOCUTEUR — jamais celui de l'utilisateur, quel
   *  que soit le sens du message. */
  interlocutorRaw: z.string().trim().max(320).optional().nullable(),
  /** Label lisible (nom de profil WhatsApp, display-name email). */
  interlocutorName: z.string().trim().max(200).optional().nullable(),
  /** E-MAIL (M6quater) — set de destinataires EXTERNES (adresses brutes, notre
   *  propre adresse déjà retirée par l'appelant). Trié + dédupliqué ici, il forme
   *  la clé avec l'objet normalisé. Vide/absent pour la messagerie. */
  participantsRaw: z.array(z.string().trim().max(320)).optional().nullable(),
  contactId: z.uuid().optional().nullable(),
  subjectLine: z.string().trim().max(500).optional().nullable(),
  /** `chat_id` WhatsApp. */
  externalThreadId: z.string().trim().max(255).optional().nullable(),
  isGroup: z.boolean().optional().nullable(),
  /** Nom du groupe quand il est connu (Unipile `getChat`). */
  groupTitle: z.string().trim().max(200).optional().nullable(),
  /** E-MAIL — le compte est BASCULÉ (M30.1) : la conversation est la personne
   *  ou le fil (`./identite-email`), plus l'objet et ses destinataires.
   *  `participantsRaw` porte alors les adresses qui ne sont aucune des boîtes
   *  du compte (`cadreEmail`). */
  bascule: z.boolean().optional().nullable(),
});

export type ResolveConversationInput = z.infer<
  typeof resolveConversationSchema
>;

export type ConversationIdentity = {
  type: ConversationType;
  key: string;
  title: string;
  interlocutorRaw: string | null;
  /** E-MAIL — le set de destinataires trié/dédupliqué qui a formé la clé. Vide
   *  pour la messagerie. */
  participantsRaw: string[];
  externalThreadId: string | null;
  normalizedSubject: string | null;
};

/**
 * Calcule l'identité de la conversation d'un message — fonction PURE, cœur du
 * tri déterministe. Chaque type porte son propre discriminant :
 *
 *   email    → `email:<interlocuteur>:<objet normalisé>`
 *   groupe   → `wa-group:<chat_id>`
 *   direct   → `wa-direct:<numéro>`
 *
 * Aucune entrée ne peut faire échouer le calcul : un interlocuteur inconnu
 * donne une chaîne vide, ce qui range le message dans un seau commun plutôt
 * que de le laisser sans conversation. Ne jamais lever d'exception ici — un
 * message qu'on ne saurait pas ranger serait un message perdu à la réception.
 */
export function conversationIdentity(
  input: ResolveConversationInput,
): ConversationIdentity {
  const interlocutor = input.interlocutorRaw?.trim().toLowerCase() || "";
  const thread = input.externalThreadId?.trim() || "";

  if (input.channelType === ChannelType.whatsapp) {
    // Groupe : le fil EST l'identité. Sans `chat_id` on DÉGRADE en conversation
    // directe plutôt que de fusionner des groupes distincts sous une clé
    // commune — au pire le groupe se présente comme un fil direct, au mieux on
    // n'a rien perdu.
    if (input.isGroup && thread) {
      return {
        type: ConversationType.whatsapp_group,
        key: `wa-group:${thread}`,
        // Le nom de l'expéditeur ne fait JAMAIS le titre d'un groupe : il le
        // ferait passer pour une conversation directe avec cette personne.
        title: input.groupTitle?.trim() || WHATSAPP_GROUP_PLACEHOLDER,
        interlocutorRaw: null,
        participantsRaw: [],
        externalThreadId: thread,
        normalizedSubject: null,
      };
    }
    // Direct : l'interlocuteur EST l'identité — d'où une SEULE conversation
    // directe par contact, pour toujours (cf. asymétrie email/WhatsApp).
    const directKey = interlocutor || (thread ? `thread:${thread}` : "");
    return {
      type: ConversationType.whatsapp_direct,
      key: `wa-direct:${directKey}`,
      title:
        input.interlocutorName?.trim() ||
        interlocutor ||
        "Conversation WhatsApp",
      interlocutorRaw: interlocutor || null,
      participantsRaw: [],
      externalThreadId: thread || null,
      normalizedSubject: null,
    };
  }

  const normalized = input.subjectLine
    ? normalizeSubjectLine(input.subjectLine)
    : "";
  // Le SET de destinataires externes forme la clé avec l'objet (M6quater) :
  // `email:<objet>:<set trié>`. Un reply-all de n'importe quel participant
  // retombe ainsi sur la MÊME clé (le set trié est identique) ; une réponse « à
  // nous seuls » (set réduit) crée une conversation distincte. Repli sur
  // l'interlocuteur seul quand l'appelant ne fournit pas de set (tests, points
  // d'entrée historiques).
  const rawSet =
    input.participantsRaw && input.participantsRaw.length > 0
      ? input.participantsRaw
      : interlocutor
        ? [interlocutor]
        : [];
  const participantsRaw = Array.from(
    new Set(rawSet.map((p) => p.trim().toLowerCase()).filter(Boolean)),
  ).sort();
  return {
    type: ConversationType.email_subject,
    key: `email:${normalized}:${participantsRaw.join(",")}`,
    title: input.subjectLine?.trim() || EMAIL_NO_SUBJECT_TITLE,
    // Valeur d'affichage historique conservée : l'interlocuteur passé, sinon le
    // premier du set. L'UI lira désormais le set (participantsRaw) — étape 4.
    interlocutorRaw: interlocutor || participantsRaw[0] || null,
    participantsRaw,
    externalThreadId: thread || null,
    normalizedSubject: normalized,
  };
}

/**
 * Find-or-create de la conversation d'un message entrant/sortant. Idempotent
 * sur `(accountId, key)`.
 *
 * Enrichit au passage une conversation déjà connue : le contact et le nom de
 * groupe arrivent souvent APRÈS la création (contact créé à l'ouverture d'un
 * sujet, nom de groupe récupéré via `getChat`). On complète alors les trous,
 * sans jamais écraser une valeur déjà renseignée.
 */
export async function resolveConversation(
  db: Tx,
  input: ResolveConversationInput,
) {
  const data = resolveConversationSchema.parse(input);
  if (data.channelType === ChannelType.email && data.bascule) {
    return resoudreEmailBascule(db, data);
  }
  const identity = conversationIdentity(data);

  const existing = await db.conversation.findFirst({
    where: { key: identity.key },
  });

  if (!existing) {
    return db.conversation.create({
      data: {
        channelId: data.channelId,
        type: identity.type,
        key: identity.key,
        title: identity.title,
        // Un groupe n'a JAMAIS de contact : il n'a pas d'interlocuteur unique,
        // il EST l'interlocuteur.
        contactId:
          identity.type === ConversationType.whatsapp_group
            ? null
            : (data.contactId ?? null),
        interlocutorRaw: identity.interlocutorRaw,
        participantsRaw: identity.participantsRaw,
        externalThreadId: identity.externalThreadId,
        normalizedSubject: identity.normalizedSubject,
      } satisfies TenantCreate<Prisma.ConversationUncheckedCreateInput> as Prisma.ConversationUncheckedCreateInput,
    });
  }

  const patch: Record<string, unknown> = {};
  if (
    !existing.contactId &&
    data.contactId &&
    identity.type !== ConversationType.whatsapp_group
  ) {
    patch.contactId = data.contactId;
  }
  if (!existing.externalThreadId && identity.externalThreadId) {
    patch.externalThreadId = identity.externalThreadId;
  }
  // Le vrai nom d'un groupe remplace le placeholder — mais jamais un nom déjà
  // obtenu (l'utilisateur pourrait l'avoir vu s'afficher).
  if (
    identity.type === ConversationType.whatsapp_group &&
    data.groupTitle?.trim() &&
    existing.title === WHATSAPP_GROUP_PLACEHOLDER
  ) {
    patch.title = data.groupTitle.trim();
  }
  if (Object.keys(patch).length === 0) return existing;

  await db.conversation.updateMany({ where: { id: existing.id }, data: patch });
  return { ...existing, ...patch } as typeof existing;
}

// ─────────────────────────────────────────────────────────────
// Une conversation par personne (M30.1, M30.2) — le compte BASCULÉ
// ─────────────────────────────────────────────────────────────

/** Ce qu'il faut savoir d'un compte pour ranger un e-mail. */
export type CadreEmail = {
  /** Le compte est basculé dans le modèle « une conversation par personne ». */
  bascule: boolean;
  /** La boîte a un fournisseur qui donne un identifiant de fil
   *  (`fournisseurDonneLeFil`) ; sinon l'objet en tient lieu. */
  filDuFournisseur: boolean;
  /** « VOUS » : les adresses à retirer des participants. Avant la bascule,
   *  l'identifiant de la boîte et l'e-mail de connexion ; après, TOUTES les
   *  boîtes e-mail du compte. */
  vous: string[];
};

/**
 * Le cadre dans lequel un e-mail de cette boîte se range. Une requête de plus
 * pour un compte basculé seulement — les autres gardent leur chemin tel quel.
 */
export async function cadreEmail(
  db: TenantDb | Tx,
  canal: {
    identifier: string | null;
    account?: { email: string; basculeAt?: Date | null } | null;
    config?: { provider: string | null } | null;
  },
): Promise<CadreEmail> {
  const filDuFournisseur = fournisseurDonneLeFil(canal.config?.provider);
  const propres = [canal.identifier, canal.account?.email].filter(
    (a): a is string => Boolean(a),
  );
  if (!canal.account?.basculeAt) {
    return { bascule: false, filDuFournisseur, vous: propres };
  }
  const boites = await db.channel.findMany({
    where: { type: ChannelType.email },
    select: { identifier: true },
  });
  return {
    bascule: true,
    filDuFournisseur,
    vous: [
      ...propres,
      ...boites.map((b) => b.identifier).filter((a): a is string => Boolean(a)),
    ],
  };
}

type ConversationRow = NonNullable<
  Awaited<ReturnType<Tx["conversation"]["findFirst"]>>
>;

/**
 * Où un e-mail se range pour un compte basculé — LECTURE SEULE. Rend la
 * conversation qu'il rejoint si elle existe, et l'identité de celle qu'il
 * ouvrirait sinon. La réception, sa garde et la résolution passent toutes par
 * ici : elles ne peuvent pas ranger différemment.
 */
async function designerEmailBascule(
  db: TenantDb | Tx,
  data: ResolveConversationInput,
): Promise<{
  rangement: RangementEmail<string>;
  existante: ConversationRow | null;
  identite: ConversationIdentity;
}> {
  const interlocuteur = data.interlocutorRaw?.trim().toLowerCase() || null;
  // Sans ensemble fourni (un envoi à un contact), l'interlocuteur est le seul
  // autre ; un ensemble VIDE, lui, dit qu'il n'y a que le dirigeant.
  const brut = data.participantsRaw ?? (interlocuteur ? [interlocuteur] : []);
  const autres = Array.from(
    new Set(brut.map((p) => p.trim().toLowerCase()).filter(Boolean)),
  ).sort();
  const thread = data.externalThreadId?.trim() || null;
  const objet = data.subjectLine ? normalizeSubjectLine(data.subjectLine) : "";

  const duThread = thread
    ? await db.conversation.findFirst({
        where: { key: cleDuFil(data.channelId, thread) },
      })
    : null;
  // L'objet ne tient lieu d'identifiant que si rien de plus sûr n'a tranché.
  const parObjet =
    !duThread && objet && (!thread || autres.length >= 2)
      ? await db.conversation.findMany({
          where: {
            key: { startsWith: prefixeDesFils(data.channelId) },
            normalizedSubject: objet,
          },
          orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
          take: 20,
        })
      : [];

  const rangement = rangerEmail(
    { channelId: data.channelId, autres, interlocuteur, thread, objet },
    {
      filDuThread: duThread
        ? {
            ref: duThread.id,
            thread: duThread.externalThreadId,
            participants: duThread.participantsRaw,
          }
        : null,
      filsDeLObjet: parObjet.map((c) => ({
        ref: c.id,
        thread: c.externalThreadId,
        participants: c.participantsRaw,
      })),
    },
  );

  if (rangement.genre === "personne") {
    const adresse =
      rangement.adresse === ADRESSE_SOI ? null : rangement.adresse;
    return {
      rangement,
      existante: await db.conversation.findFirst({
        where: { key: rangement.key },
      }),
      identite: {
        type: ConversationType.email_subject,
        key: rangement.key,
        title: data.interlocutorName?.trim() || adresse || "Vous",
        interlocutorRaw: adresse,
        participantsRaw: adresse ? [adresse] : [],
        externalThreadId: null,
        normalizedSubject: null,
      },
    };
  }

  const existante = rangement.rejoint
    ? ([duThread, ...parObjet].find((c) => c?.id === rangement.rejoint.ref) ??
      null)
    : null;
  return {
    rangement,
    existante,
    identite: {
      type: ConversationType.email_subject,
      key: existante?.key ?? (rangement.rejoint ? "" : rangement.key),
      title: data.subjectLine?.trim() || EMAIL_NO_SUBJECT_TITLE,
      interlocutorRaw: interlocuteur ?? autres[0] ?? null,
      participantsRaw: rangement.rejoint
        ? [...rangement.rejoint.participants]
        : rangement.participants,
      externalThreadId: rangement.rejoint
        ? (existante?.externalThreadId ?? null)
        : rangement.thread,
      normalizedSubject: objet,
    },
  };
}

/** Find-or-create de la conversation d'un e-mail, compte basculé. */
async function resoudreEmailBascule(db: Tx, data: ResolveConversationInput) {
  const { rangement, existante, identite } = await designerEmailBascule(
    db,
    data,
  );

  if (!existante) {
    return db.conversation.create({
      data: {
        channelId: data.channelId,
        type: identite.type,
        key: identite.key,
        title: identite.title,
        contactId: data.contactId ?? null,
        interlocutorRaw: identite.interlocutorRaw,
        participantsRaw: identite.participantsRaw,
        externalThreadId: identite.externalThreadId,
        normalizedSubject: identite.normalizedSubject,
      } satisfies TenantCreate<Prisma.ConversationUncheckedCreateInput> as Prisma.ConversationUncheckedCreateInput,
    });
  }

  const patch: Record<string, unknown> = {};
  if (rangement.genre === "personne") {
    if (!existante.contactId && data.contactId) {
      patch.contactId = data.contactId;
    }
    // Le nom remplace l'adresse posée faute de mieux — jamais un nom déjà là.
    const nom = data.interlocutorName?.trim();
    if (nom && existante.title === rangement.adresse) patch.title = nom;
  } else {
    // Les participants d'un fil peuvent changer : il garde tous ceux qu'il a
    // vus. ⚠️ Son identifiant de fil, lui, ne se complète JAMAIS après coup :
    // un fil tenu par son objet le reste, c'est ce qui laisse les messages
    // suivants le rejoindre (`rangerEmail`, règle 2).
    const venus = (data.participantsRaw ?? [])
      .map((p) => p.trim().toLowerCase())
      .filter((p) => p && !existante.participantsRaw.includes(p));
    if (venus.length > 0) {
      patch.participantsRaw = [...existante.participantsRaw, ...venus].sort();
    }
  }
  if (Object.keys(patch).length === 0) return existante;

  await db.conversation.updateMany({
    where: { id: existante.id },
    data: patch,
  });
  return { ...existante, ...patch } as typeof existante;
}

/**
 * La conversation qu'un message DÉSIGNE, sans rien écrire : celle qui existe
 * déjà (`existante`), et la clé sous laquelle il se rangerait (`key`). Sert à
 * la garde des conversations ignorées, à qui relit un trou chez le
 * fournisseur, et à qui veut savoir si une conversation va naître.
 */
export async function designerConversation(
  db: TenantDb | Tx,
  input: ResolveConversationInput,
): Promise<{ key: string; existante: ConversationRow | null }> {
  const data = resolveConversationSchema.parse(input);
  if (data.channelType === ChannelType.email && data.bascule) {
    const { existante, identite } = await designerEmailBascule(db, data);
    return { key: existante?.key ?? identite.key, existante };
  }
  const { key } = conversationIdentity(data);
  return {
    key,
    existante: await db.conversation.findFirst({ where: { key } }),
  };
}

// ─────────────────────────────────────────────────────────────
// Nom & type d'un fil WhatsApp (M6bis.7)
// ─────────────────────────────────────────────────────────────

/** Titre posé tant qu'on ne connaît pas le vrai nom du groupe. */
export const WHATSAPP_GROUP_PLACEHOLDER = "Groupe WhatsApp";

export const whatsAppChatLookupSchema = z.object({
  /** `chat_id` Unipile — l'identité du fil côté fournisseur. */
  chatId: z.string().trim().max(255).optional().nullable(),
  /** `is_group` du webhook : simple INDICE, écrasé par le port s'il répond. */
  isGroupHint: z.boolean().optional().nullable(),
});

export type WhatsAppChatLookupInput = z.infer<typeof whatsAppChatLookupSchema>;

/**
 * Complète l'identité d'un fil WhatsApp entrant : son TYPE (groupe ou direct) et,
 * pour un groupe, son NOM — deux informations que le webhook ne donne pas de
 * façon fiable, et qu'il faut donc aller lire chez le fournisseur.
 *
 * ⚠️ Le point de tout ce code est de N'APPELER LE PORT QUE QUAND C'EST UTILE.
 * On est dans un webhook : un aller-retour réseau par message reçu serait un coût
 * permanent pour une donnée qui ne change quasiment jamais. La conversation
 * existante sert donc de CACHE — c'est le point d'accroche le plus simple, parce
 * qu'il est déjà persistant, déjà scopé au tenant, et déjà indexé par le fil.
 * Trois cas, un seul appelle le réseau :
 *
 *   - aucune conversation pour ce fil          → APPEL (on ne sait rien) ;
 *   - groupe connu, titre encore placeholder   → APPEL (on retente le nom) ;
 *   - groupe nommé, ou conversation directe    → RIEN (on sait déjà).
 *
 * On ne re-classe JAMAIS un fil déjà connu : la clé de conversation dérive du
 * type, la changer scinderait un fil en deux. Le type autoritaire s'applique donc
 * là où il compte — à la création.
 *
 * Best-effort de bout en bout : port absent, réponse `null` ou exception, on
 * retombe sur l'indice du webhook et le titre placeholder.
 */
export async function resolveWhatsAppChatIdentity(
  db: Tx,
  input: WhatsAppChatLookupInput,
  directory?: WhatsAppChatDirectoryPort | null,
): Promise<{ isGroup: boolean; groupTitle: string | null }> {
  const data = whatsAppChatLookupSchema.parse(input);
  const fallback = { isGroup: data.isGroupHint ?? false, groupTitle: null };

  const chatId = data.chatId?.trim();
  if (!chatId || !directory) return fallback;

  const known = await db.conversation.findFirst({
    where: { externalThreadId: chatId },
    select: { type: true, title: true },
  });

  if (known) {
    if (known.type !== ConversationType.whatsapp_group) {
      // Fil direct déjà établi : rien à nommer, rien à demander.
      return { isGroup: false, groupTitle: null };
    }
    if (known.title !== WHATSAPP_GROUP_PLACEHOLDER) {
      // Groupe déjà nommé : le cas de très loin le plus fréquent — zéro réseau.
      return { isGroup: true, groupTitle: null };
    }
  }

  try {
    const identity = await directory.getChatIdentity(chatId);
    if (!identity)
      return known ? { isGroup: true, groupTitle: null } : fallback;
    return {
      // Le type de l'API fait autorité sur `is_group`… sauf pour un fil déjà
      // connu comme groupe, qu'on ne rétrograde pas (cf. supra).
      isGroup: identity.isGroup || Boolean(known),
      groupTitle: identity.name,
    };
  } catch (err) {
    // Une identité illisible ne coûte qu'une étiquette ; l'ingestion continue.
    console.warn("[conversations] identité de fil WhatsApp illisible", err);
    return known ? { isGroup: true, groupTitle: null } : fallback;
  }
}

/**
 * RÈGLE D'ANCRAGE (M6bis.4, révisée M6ter) — destination d'un message qui arrive.
 * On cherche l'ÉCOUTE encore ouverte sur la conversation : un lien
 * `SubjectConversation` dont la BORNE DE FIN n'est pas posée
 * (`closingMessageId == null`). Cette seule condition tient les DEUX régimes sans
 * jamais tester le canal (invariant n°13bis) :
 *
 *   • email    → le lien permanent n'a jamais de borne → toujours à l'écoute →
 *     le message rejoint le sujet, et s'il était validé/fermé il ROUVRE (n°7).
 *   • WhatsApp → après validation/fermeture la borne est posée → plus d'écoute →
 *     le message retombe orphelin (la conversation redevient « Sans sujet »).
 *
 * `needsReopen` distingue les deux sans que l'appelant ait à connaître le canal :
 * il vaut `true` quand l'écoute couvre le message mais que le sujet n'est plus
 * ouvert — cas qui, structurellement, ne survient que pour l'email (un lien
 * WhatsApp d'un sujet fermé porterait une borne, donc ne serait pas trouvé ici).
 *
 * ⚠️ Une conversation IGNORÉE ne capte rien : ses messages ne sont plus
 * importés du tout (`./reception`). La garde ci-dessous reste, pour ce qui
 * entrerait autrement que par une réception (une graine, un test).
 */
export async function findListeningSubjectForConversation(
  db: Tx,
  conversationId: string,
): Promise<{ subjectId: string; needsReopen: boolean } | null> {
  const conversation = await db.conversation.findFirst({
    where: { id: conversationId },
    select: { status: true },
  });
  if (!conversation || conversation.status === ConversationStatus.ignored) {
    return null; // pause : rien ne capte tant que la source est en sourdine
  }
  const link = await db.subjectConversation.findFirst({
    where: { conversationId, closingMessageId: null },
    select: { subjectId: true, subject: { select: { status: true } } },
    orderBy: { createdAt: "desc" },
  });
  if (!link) return null;
  return {
    subjectId: link.subjectId,
    needsReopen: link.subject.status !== SubjectStatus.open,
  };
}

/**
 * Rattachement AUTOMATIQUE IN-SET (M6quater) — une réponse « à nous seuls » d'un
 * destinataire déjà connu du sujet crée une NOUVELLE conversation e-mail (set
 * réduit → clé différente), qu'on range automatiquement dans le sujet existant.
 *
 * DÉTERMINISTE, PAS de l'inférence : objet normalisé identique (comparaison
 * exacte d'une valeur calculée par fonction pure) + expéditeur ∈ set du sujet
 * (test d'appartenance exact sur `participantsRaw`). Hors-set (adresse inconnue)
 * → aucun résultat : la conversation reste orpheline et l'utilisateur la rattache
 * à la main (Cas X, manuel).
 *
 * Ne cible QUE les sujets OUVERTS : un reply-to-us-only ne rouvre pas un sujet
 * terminé — la réouverture e-mail automatique est réservée au MÊME fil (Cas W).
 */
export async function findInSetEmailSubject(
  db: Tx,
  input: {
    conversationId: string;
    normalizedSubject: string | null;
    senderRaw: string | null;
  },
): Promise<string | null> {
  const sender = input.senderRaw?.trim().toLowerCase() || "";
  if (!sender || !input.normalizedSubject) return null;
  const link = await db.subjectConversation.findFirst({
    where: {
      subject: { status: SubjectStatus.open },
      // On ne se rattache jamais à soi-même (la conversation qu'on vient de créer).
      conversationId: { not: input.conversationId },
      conversation: {
        type: ConversationType.email_subject,
        normalizedSubject: input.normalizedSubject,
        participantsRaw: { has: sender },
      },
    },
    select: { subjectId: true },
    orderBy: { createdAt: "desc" },
  });
  return link?.subjectId ?? null;
}

export async function getConversation(db: TenantDb, id: string) {
  return assertFound(
    await db.conversation.findFirst({ where: { id } }),
    "Conversation",
  );
}

/** Les trois filtres de la surface de tri (cf. 02-modele-donnees §5bis). */
/**
 * Les filtres de la liste. Les trois RANGS de la page Conversations (M32.1) :
 * `a_traiter` — la conversation porte une tâche ouverte —, `a_classer` —
 * toutes les autres conversations actives —, `ignored`. `unsorted` et
 * `followed` sont les filtres d'avant : le compteur « sans sujet » et
 * l'échange s'en servent encore.
 */
export type ConversationFilter =
  | "a_traiter"
  | "a_classer"
  | "unsorted"
  | "followed"
  | "ignored";

/**
 * Liste des conversations, plus récente en tête.
 *
 * `unsorted` — le défaut, et la définition du KPI « Sans sujet » : conversations
 * ACTIVES dont le DERNIER message n'est rattaché à aucun sujet, c'est-à-dire
 * celles dont l'activité récente n'est couverte par aucune fenêtre et qui
 * peuvent donc solliciter l'utilisateur. On interroge `lastMessage` (dénormalisé)
 * et non `messages: { some: ... }` : les messages antérieurs à une ancre restent
 * sans sujet par conception, et un `some` ferait rester ces conversations dans
 * le KPI pour toujours.
 */
function conversationFilterWhere(
  filter: ConversationFilter,
): Prisma.ConversationWhereInput {
  if (filter === "ignored") {
    return { status: ConversationStatus.ignored };
  }
  // LE RANG SE DÉDUIT (M30.3, M32.1) : « à traiter » dès qu'une tâche ouverte
  // tient à la conversation, « à classer » sinon. Rien n'est jugé à part.
  if (filter === "a_traiter") {
    return {
      status: ConversationStatus.active,
      tasks: { some: { status: TaskStatus.open } },
    };
  }
  if (filter === "a_classer") {
    return {
      status: ConversationStatus.active,
      tasks: { none: { status: TaskStatus.open } },
      // Un fil de messagerie vidé sort des listes jusqu'à son prochain message.
      lastMessageId: { not: null },
    };
  }
  // « Suivies » : conversations actives dont le dernier message EST couvert par
  // un sujet (le complément exact de « Sans sujet »).
  if (filter === "followed") {
    return {
      status: ConversationStatus.active,
      lastMessage: { is: { subjectId: { not: null } } },
    };
  }
  // « Sans sujet » (défaut) : actives dont le dernier message n'a aucun sujet.
  return {
    status: ConversationStatus.active,
    lastMessage: { is: { subjectId: null } },
  };
}

export async function listConversations(
  db: TenantDb,
  opts: {
    filter?: ConversationFilter;
    channelType?: ChannelType;
    cursor?: string;
    limit?: number;
  } = {},
): Promise<Page<Awaited<ReturnType<typeof getConversation>>>> {
  const { limit } = paginationSchema.parse(opts);
  const { _limit, ...args } = cursorArgs(opts);
  const rows = await db.conversation.findMany({
    ...args,
    where: {
      ...conversationFilterWhere(opts.filter ?? "unsorted"),
      ...(opts.channelType
        ? { channel: { is: { type: opts.channelType } } }
        : {}),
    },
    orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
  });
  return toPage(rows, limit);
}

// ─────────────────────────────────────────────────────────────
// Surface de tri (M6bis.8/.9) — ce que la page /conversations affiche.
// `listConversations` renvoie des lignes brutes ; l'écran, lui, a besoin d'un
// APERÇU, d'un compteur de non-lus et du canal. On sert donc une projection
// dédiée plutôt que de faire N requêtes depuis la page.
// ─────────────────────────────────────────────────────────────

export type ConversationListItem = {
  id: string;
  title: string;
  type: ConversationType;
  status: ConversationStatus;
  /** `email` | `whatsapp` — pilote l'icône de canal de la ligne. */
  channelType: ChannelType;
  /** Contact rattaché (null = interlocuteur non enregistré → avatar icône). */
  contactId: string | null;
  /** Nom de l'interlocuteur (contact > brut) — initiales de l'avatar. */
  interlocutorName: string | null;
  /** Adresse/numéro brut — pré-remplit la création de contact. */
  interlocutorRaw: string | null;
  lastMessageAt: Date | null;
  /** Première ligne du dernier message (texte aplati), ou son objet à défaut. */
  preview: string;
  /** Messages ENTRANTS non lus — pastille + remontée en tête de liste. */
  unreadCount: number;
  /** Le dirigeant y est mentionné dans un message qu'il n'a pas lu (M29.2). */
  mentioned: boolean;
  /** Le dernier message est-il couvert par un sujet ? (définition du KPI) */
  lastMessageSorted: boolean;
  /**
   * Sujets qui ÉCOUTENT encore ce fil (borne de fin non posée). Sert la
   * CONFIRMATION du swipe gauche (M6ter, invariant n°8) : écarter un fil écouté
   * ouvre une confirmation qui NOMME les sujets concernés — jamais « un ou
   * plusieurs sujets ». Vide = pas de confirmation, on écarte directement.
   */
  listeningSubjects: { id: string; title: string }[];
  /**
   * Les sujets EN COURS de la conversation (M32.2) : ceux, ouverts, qui
   * portent de ses messages — un badge de couleur chacun sur sa ligne. Vide,
   * la ligne n'affiche rien.
   */
  sujets: {
    id: string;
    title: string;
    folderSlug: string | null;
    folderColor: string | null;
  }[];
  /** Ce qu'elle est : avec une personne, un groupe de messagerie, ou un fil d'e-mails à plusieurs. */
  genre: "personne" | "groupe" | "fil";
  /** FIL à plusieurs : ses participants, par leur nom quand ils ont une fiche. */
  participants: string[];
  /** La nature tenue ; à défaut celle du dernier avis de tri. */
  nature: TriageNature | null;
  /** Le dernier verdict de Relvo sur ce fil, ou null s'il ne l'a pas encore lu. */
  triage: ConversationTriage | null;
  /** Raison et acteur de l'ignorance (statut `ignored`), sinon null. */
  ignore: {
    reason: IgnoreReason | null;
    note: string | null;
    by: Actor;
  } | null;
  /** Ce que la conversation n'a pas importé pendant qu'elle était ignorée
   *  (M25.10) — encore ignorée, c'est son compte ; redevenue active, c'est un
   *  trou qui n'a pas été relu. Null quand il n'y a rien. */
  unimported: UnimportedGap | null;
};

export type UnimportedGap = { count: number; since: Date | null };

export function unimportedOf(c: {
  unimportedCount: number;
  unimportedSince: Date | null;
}): UnimportedGap | null {
  return c.unimportedCount > 0
    ? { count: c.unimportedCount, since: c.unimportedSince }
    : null;
}

const CONVERSATION_ITEM_INCLUDE = {
  channel: { select: { type: true } },
  contact: { select: { firstName: true, lastName: true } },
  lastMessage: {
    select: { content: true, subjectLine: true, subjectId: true },
  },
  subjects: {
    select: {
      closingMessageId: true,
      subject: {
        select: { id: true, title: true, status: true, folderId: true },
      },
    },
  },
  // Un message reçu, non lu, qui mentionne le dirigeant (M29.2) : un seul suffit.
  messages: {
    where: {
      direction: MessageDirection.incoming,
      readAt: null,
      mentionsSelf: true,
    },
    select: { id: true },
    take: 1,
  },
  _count: {
    select: {
      messages: {
        where: { direction: MessageDirection.incoming, readAt: null },
      },
    },
  },
} as const;

type ConversationItemRow = Prisma.ConversationGetPayload<{
  include: typeof CONVERSATION_ITEM_INCLUDE;
}>;

// ── Résolution d'interlocuteur au READ TIME ─────────────────────────────────
// `conversation.contactId` (et `senderContactId` des messages) sont figés à la
// CRÉATION du fil. Un contact enregistré APRÈS (saisie manuelle, 2e numéro ajouté)
// n'était donc pas reconnu : l'avatar proposait de le « créer » avec des infos
// périmées. On résout donc l'appartenance à un contact à la lecture, en
// comparant l'adresse/numéro brut aux contacts existants (primaire ET
// secondaires). Pas de backfill : la reconnaissance suit l'état courant des
// contacts et corrige les fils déjà en base.

type ContactMini = { id: string; firstName: string | null; lastName: string };

type ContactResolver = {
  match: (raw: string, channelType: ChannelType) => ContactMini | null;
};

async function buildContactResolver(db: TenantDb): Promise<ContactResolver> {
  const contacts = await db.contact.findMany({
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      additionalEmails: true,
      additionalPhones: true,
    },
  });
  const byEmail = new Map<string, ContactMini>();
  const byPhone = new Map<string, ContactMini>();
  for (const c of contacts) {
    const mini: ContactMini = {
      id: c.id,
      firstName: c.firstName,
      lastName: c.lastName,
    };
    if (c.email) byEmail.set(c.email.trim().toLowerCase(), mini);
    for (const e of c.additionalEmails)
      byEmail.set(e.trim().toLowerCase(), mini);
    if (c.phone) byPhone.set(c.phone.trim(), mini);
    for (const p of c.additionalPhones) byPhone.set(p.trim(), mini);
  }
  return {
    match(raw, channelType) {
      const v = raw.trim();
      if (!v) return null;
      // E-mail (canal email OU présence d'un « @ ») → map e-mail, insensible à la
      // casse ; sinon numéro → comparaison exacte.
      if (channelType === ChannelType.email || v.includes("@")) {
        return byEmail.get(v.toLowerCase()) ?? null;
      }
      return byPhone.get(v) ?? null;
    },
  };
}

/**
 * Patche les lignes de liste dont l'interlocuteur n'est pas (encore) rattaché à
 * un contact mais dont l'adresse/numéro correspond à un contact enregistré :
 * `contactId` + nom d'affichage repris du contact. In-place, une seule requête
 * (tous les contacts) et uniquement s'il y a des lignes à résoudre.
 */
/**
 * L'aperçu d'une ligne se LIT : une mention y porte un nom, pas un identifiant
 * (M29.2). Une requête pour toute la page, et aucune s'il n'y a pas de mention.
 */
async function avecMentionsLisibles(
  db: TenantDb,
  items: ConversationListItem[],
): Promise<ConversationListItem[]> {
  const { textes } = await resoudreMentions(
    db,
    items.map((it) => it.preview),
  );
  return items.map((it, i) => ({ ...it, preview: textes[i] ?? it.preview }));
}

/**
 * Ce qu'une ligne montre en plus (M32.1, M32.2) : la couleur de chaque sujet
 * en cours — celle du premier niveau de son dossier —, et, pour un fil à
 * plusieurs, ses participants par leur nom. Deux requêtes au plus pour la
 * page, aucune quand rien ne le demande.
 */
async function avecSujetsEtNoms(
  db: TenantDb,
  items: ConversationListItem[],
): Promise<ConversationListItem[]> {
  if (items.some((it) => it.sujets.length > 0)) {
    const tree = await loadFolderTree(db);
    for (const it of items) {
      it.sujets = it.sujets.map((s) => {
        // `folderSlug` porte encore l'identifiant du dossier (`toConversationListItem`).
        const p = presentationDe(tree, s.folderSlug);
        return {
          ...s,
          folderSlug: p?.slug ?? null,
          folderColor: p?.color ?? null,
        };
      });
    }
  }
  const fils = items.filter((it) => it.genre === "fil");
  if (fils.length > 0) {
    const resolver = await buildContactResolver(db);
    for (const it of fils) {
      it.participants = it.participants.map((raw) => {
        const c = resolver.match(raw, it.channelType);
        return c ? contactDisplayName(c) : raw;
      });
    }
  }
  return items;
}

async function attachRegisteredContacts(
  db: TenantDb,
  items: ConversationListItem[],
): Promise<ConversationListItem[]> {
  const unresolved = items.filter(
    (it) =>
      it.contactId == null &&
      it.type !== ConversationType.whatsapp_group &&
      Boolean(it.interlocutorRaw),
  );
  if (unresolved.length === 0) return items;
  const resolver = await buildContactResolver(db);
  for (const it of unresolved) {
    const match = resolver.match(it.interlocutorRaw!, it.channelType);
    if (match) {
      it.contactId = match.id;
      it.interlocutorName = contactDisplayName(match);
    }
  }
  return items;
}

function toConversationListItem(c: ConversationItemRow): ConversationListItem {
  const preview =
    c.lastMessage?.content?.replace(/\s+/g, " ").trim() ||
    c.lastMessage?.subjectLine?.trim() ||
    "—";
  // Un GROUPE n'a pas d'interlocuteur unique (il EST son interlocuteur).
  const interlocutorName =
    c.type === ConversationType.whatsapp_group
      ? null
      : c.contact
        ? contactDisplayName(c.contact)
        : (c.interlocutorRaw ?? null);
  return {
    id: c.id,
    title: c.title,
    type: c.type,
    status: c.status,
    channelType: c.channel.type,
    contactId: c.contactId,
    interlocutorName,
    interlocutorRaw: c.interlocutorRaw,
    lastMessageAt: c.lastMessageAt,
    preview,
    unreadCount: c._count.messages,
    mentioned: c.messages.length > 0,
    lastMessageSorted: c.lastMessage?.subjectId != null,
    listeningSubjects: c.subjects
      .filter((s) => s.closingMessageId === null)
      .map((s) => ({ id: s.subject.id, title: s.subject.title })),
    // La couleur vient de l'arbre des dossiers : posée par `avecSujetsEtNoms`.
    sujets: c.subjects
      .filter((s) => s.subject.status === SubjectStatus.open)
      .map((s) => ({
        id: s.subject.id,
        title: s.subject.title,
        folderSlug: s.subject.folderId,
        folderColor: null,
      })),
    genre:
      c.type === ConversationType.whatsapp_group
        ? "groupe"
        : c.key.startsWith(CLE_FIL) || c.participantsRaw.length >= 2
          ? "fil"
          : "personne",
    participants: c.participantsRaw,
    nature: c.nature ?? c.triageNature,
    triage: triageOf(c),
    ignore: ignoreOf(c),
    unimported: unimportedOf(c),
  };
}

type TriageColumns = {
  triageVerdict: TriageVerdict | null;
  triageNature: TriageNature | null;
  triageConfidence: TriageConfidence | null;
  triageReason: string | null;
  triagedAt: Date | null;
};

/** Projette les cinq colonnes du verdict en un objet, ou null si Relvo n'a pas lu le fil. */
export function triageOf(c: TriageColumns): ConversationTriage | null {
  if (!c.triageVerdict || !c.triageConfidence || !c.triagedAt) return null;
  return {
    verdict: c.triageVerdict,
    nature: c.triageNature,
    confidence: c.triageConfidence,
    reason: c.triageReason ?? "",
    at: c.triagedAt,
  };
}

export function ignoreOf(c: {
  status: ConversationStatus;
  ignoreReason: IgnoreReason | null;
  ignoreNote: string | null;
  ignoredByActor: Actor | null;
}): ConversationListItem["ignore"] {
  if (c.status !== ConversationStatus.ignored) return null;
  return {
    reason: c.ignoreReason,
    note: c.ignoreNote,
    by: c.ignoredByActor ?? Actor.user,
  };
}

/**
 * Page de la liste /conversations : **ordre purement TEMPOREL** (activité
 * décroissante), comme une messagerie.
 *
 * ⚠️ La remontée des non-lus en tête a été RETIRÉE (2026-07-23) : elle brisait
 * le fil temporel — une vieille conversation non lue sautait par-dessus des
 * échanges récents, cassant le repère chronologique que l'utilisateur attend
 * d'un fil. Le non-lu reste signalé par la pastille et le fond de la ligne, pas
 * par la position.
 */
export async function listConversationItems(
  db: TenantDb,
  opts: {
    filter?: ConversationFilter;
    channelType?: ChannelType;
    /** La nature tenue ; à défaut celle du dernier avis (le sélecteur fin, M32.1). */
    nature?: TriageNature;
    /** Avec ou sans sujet en cours (le sélecteur fin). */
    sujet?: PresenceDeSujet;
    cursor?: string;
    limit?: number;
  } = {},
): Promise<Page<ConversationListItem>> {
  const { limit } = paginationSchema.parse(opts);
  const { _limit, ...args } = cursorArgs(opts);
  const rows = await db.conversation.findMany({
    ...args,
    where: {
      AND: [
        conversationFilterWhere(opts.filter ?? "unsorted"),
        opts.channelType ? { channel: { is: { type: opts.channelType } } } : {},
        opts.nature ? deNature(opts.nature) : {},
        opts.sujet ? selonSujet(opts.sujet) : {},
      ],
    },
    orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
    include: CONVERSATION_ITEM_INCLUDE,
  });
  const page = toPage(rows, limit);
  const items = await avecSujetsEtNoms(
    db,
    await attachRegisteredContacts(
      db,
      await avecMentionsLisibles(db, page.items.map(toConversationListItem)),
    ),
  );
  return { items, nextCursor: page.nextCursor };
}

/** Une conversation de cette nature : la nature tenue, sinon celle du dernier avis. */
function deNature(nature: TriageNature): Prisma.ConversationWhereInput {
  return { OR: [{ nature }, { nature: null, triageNature: nature }] };
}

/** Avec ou sans sujet en cours — le troisième critère du sélecteur fin. */
export type PresenceDeSujet = "avec" | "sans";

/**
 * Une conversation qui porte, ou non, un sujet EN COURS : la même règle que les
 * badges de sujet de sa ligne — un sujet validé ou fermé n'est plus en cours.
 */
function selonSujet(sujet: PresenceDeSujet): Prisma.ConversationWhereInput {
  const enCours = { subject: { is: { status: SubjectStatus.open } } };
  return sujet === "avec"
    ? { subjects: { some: enCours } }
    : { subjects: { none: enCours } };
}

/** Les trois totaux du sélecteur de la page Conversations (M32.1). */
export type ConversationRangs = {
  aTraiter: number;
  aClasser: number;
  ignorees: number;
};

/**
 * Combien de conversations dans chaque rang — des TOTAUX : ils ne retombent
 * pas à zéro quand on a regardé. Le sélecteur fin (canal, nature, sujet) les borne
 * comme il borne la liste.
 */
export async function getConversationRangs(
  db: TenantDb,
  opts: {
    channelType?: ChannelType;
    nature?: TriageNature;
    sujet?: PresenceDeSujet;
  } = {},
): Promise<ConversationRangs> {
  const borne: Prisma.ConversationWhereInput[] = [
    opts.channelType ? { channel: { is: { type: opts.channelType } } } : {},
    opts.nature ? deNature(opts.nature) : {},
    opts.sujet ? selonSujet(opts.sujet) : {},
  ];
  const compter = (filter: ConversationFilter) =>
    db.conversation.count({
      where: { AND: [conversationFilterWhere(filter), ...borne] },
    });
  const [aTraiter, aClasser, ignorees] = await Promise.all([
    compter("a_traiter"),
    compter("a_classer"),
    compter("ignored"),
  ]);
  return { aTraiter, aClasser, ignorees };
}

/**
 * Conversations rattachées à un sujet, projetées en lignes de liste (mêmes
 * données que /conversations : aperçu, non-lus, canal). C'est ce que la fiche
 * sujet affiche depuis 2026-07-27 — une LISTE, plus un fil embarqué : on clique
 * une ligne pour ouvrir la conversation dans son écran dédié (`/conversations/[id]`).
 * Ordre temporel (activité décroissante), comme la surface de tri.
 */
export async function listSubjectConversationRows(
  db: TenantDb,
  subjectId: string,
): Promise<ConversationListItem[]> {
  const rows = await db.conversation.findMany({
    where: { subjects: { some: { subjectId } } },
    orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
    include: CONVERSATION_ITEM_INCLUDE,
  });
  return avecSujetsEtNoms(
    db,
    await attachRegisteredContacts(
      db,
      await avecMentionsLisibles(db, rows.map(toConversationListItem)),
    ),
  );
}

/** Le KPI « Sans sujet » de la page Sujets. */
export function countUnsortedConversations(db: TenantDb): Promise<number> {
  return db.conversation.count({ where: conversationFilterWhere("unsorted") });
}

/**
 * Un groupe (WhatsApp) — surface « Groupes » de l'annuaire (2026-07-24). Un
 * groupe N'EST PAS un Contact dans le modèle : c'est une conversation de type
 * `whatsapp_group` (il « EST » son propre interlocuteur). L'onglet Groupes de
 * /contacts se sert donc ici, pas dans la table Contact.
 */
export type ConversationGroupItem = {
  id: string;
  title: string;
  lastMessageAt: Date | null;
};

export async function listConversationGroups(
  db: TenantDb,
): Promise<ConversationGroupItem[]> {
  const rows = await db.conversation.findMany({
    where: { type: ConversationType.whatsapp_group },
    orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
    select: { id: true, title: true, lastMessageAt: true },
  });
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    lastMessageAt: r.lastMessageAt,
  }));
}

/** Le verdict de Relvo tel que la liste et le fil l'affichent (02, « Le verdict de tri »). */
/** L'avis de Relvo : l'ACTION (`verdict`) et la NATURE, sa confiance, sa raison. */
export type ConversationTriage = {
  verdict: TriageVerdict;
  nature: TriageNature | null;
  confidence: TriageConfidence;
  reason: string;
  at: Date;
};

export const ignoreConversationSchema = z.object({
  /** Raison choisie en un appui — ou dérivée de la nature de l'avis quand c'est Relvo qui fait taire. */
  reason: z.enum(IgnoreReason).optional().nullable(),
  note: z.string().trim().max(1000).optional().nullable(),
  /** L'utilisateur (défaut), ou Relvo sur un verdict « bruit » en confiance haute (05 §9.5). */
  actor: z.enum(Actor).optional(),
});

export type IgnoreConversationInput = z.input<typeof ignoreConversationSchema>;

/**
 * Ignorer une source : on sait qu'elle ne sera jamais professionnelle. Relvo
 * cesse de la lire, et ses messages NE SONT PLUS IMPORTÉS (M25.9, `./reception`)
 * — la conversation ne garde que le compte de ce qu'elle laisse passer. C'est
 * le remède au « groupe WhatsApp bavard ». L'ignorance porte une RAISON et l'acteur qui l'a
 * posée — le geste de l'utilisateur, ou le verdict de Relvo — pour que la liste
 * dise « ignorée par Relvo » et que le journal soit relisible (05 §9.1).
 */
export async function ignoreConversation(
  db: TenantDb,
  id: string,
  input: IgnoreConversationInput = {},
) {
  const data = ignoreConversationSchema.parse(input);
  const actor = data.actor ?? Actor.user;
  const conversation = await getConversation(db, id);
  await db.conversation.updateMany({
    where: { id },
    data: {
      status: ConversationStatus.ignored,
      ignoreReason: data.reason ?? null,
      ignoreNote: data.note ?? null,
      ignoredByActor: actor,
    },
  });
  await logEvent(db as Tx, {
    entityType: "system",
    entityId: id,
    eventType: EVENT_TYPES.conversationIgnored,
    title:
      actor === Actor.ai
        ? `Conversation ignorée par Relvo — ${conversation.title}`
        : `Conversation ignorée — ${conversation.title}`,
    description: data.note ?? null,
    actor,
    metadata: { reason: data.reason ?? null },
  });
  return {
    ...conversation,
    status: ConversationStatus.ignored,
    ignoreReason: data.reason ?? null,
    ignoreNote: data.note ?? null,
    ignoredByActor: actor,
  };
}

export async function reactivateConversation(db: TenantDb, id: string) {
  const conversation = await getConversation(db, id);
  // Réactiver contredit l'ignorance : la raison et l'acteur s'effacent, le
  // verdict de Relvo reste (c'est lui que le journal confronte au geste).
  await db.conversation.updateMany({
    where: { id },
    data: {
      status: ConversationStatus.active,
      ignoreReason: null,
      ignoreNote: null,
      ignoredByActor: null,
      // Contredire Relvo remet sa série à zéro (M25.11) : il lui faudra de
      // nouveau plusieurs avis concordants avant d'ignorer ce fil.
      noiseStreak: 0,
      // Le compte de ce qui n'a pas été importé RESTE (M25.10) : c'est le trou
      // à relire chez le fournisseur. Il s'efface quand il a été relu
      // (`closeUnimportedGap`), jamais avant — un trou non relu doit se voir.
    },
  });
  await logEvent(db as Tx, {
    entityType: "system",
    entityId: id,
    eventType: EVENT_TYPES.conversationReactivated,
    title: `Conversation réactivée — ${conversation.title}`,
    actor: "user",
    metadata: {
      wasIgnoredBy: conversation.ignoredByActor,
      reason: conversation.ignoreReason,
      unimportedCount: conversation.unimportedCount,
      unimportedSince: conversation.unimportedSince?.toISOString() ?? null,
    },
  });
  return {
    ...conversation,
    status: ConversationStatus.active,
    ignoreReason: null,
    ignoreNote: null,
    ignoredByActor: null,
  };
}

/**
 * Ouvrir une conversation vaut lecture de ses messages reçus (acquittement
 * implicite, invariant n°10). Le non-lu vit ICI et non sur le sujet : c'est
 * dans la conversation que les messages arrivent, et tout message a une
 * conversation — plus aucun message n'est condamné à rester non-lu faute de
 * sujet, comme l'étaient les orphelins.
 */
export async function markConversationRead(db: TenantDb, id: string) {
  const { count } = await db.message.updateMany({
    where: {
      conversationId: id,
      direction: MessageDirection.incoming,
      readAt: null,
    },
    data: { readAt: new Date() },
  });
  return { messagesRead: count };
}

// ─────────────────────────────────────────────────────────────
// Fil d'une conversation (M6bis.9) — la timeline + de quoi dessiner le CORDON
// DE SUJET. Le cordon a besoin, message par message, du sujet et du DOMAINE de
// ce sujet : c'est le domaine qui donne la couleur du point, et l'égalité de
// `subjectId` entre deux messages CONSÉCUTIFS qui décide du trait entre eux.
// ─────────────────────────────────────────────────────────────

export type ConversationMessageItem = {
  id: string;
  direction: MessageDirection;
  content: string | null;
  /** Corps HTML d'un e-mail, pour un rendu fidèle (iframe isolé). Null sinon. */
  contentHtml: string | null;
  subjectLine: string | null;
  /** Nom lisible de l'expéditeur (contact > nom de profil > identifiant brut). */
  senderName: string;
  /** L'adresse ou le numéro de l'expéditeur, et les destinataires gardés à la
   *  réception — de quoi dire qu'un e-mail n'est pas parti à tous (M32.6). */
  senderRaw: string | null;
  recipients: string[];
  sentAt: Date;
  read: boolean;
  /** Sujet couvrant CE message ; null = message hors de toute fenêtre. */
  subject: {
    id: string;
    reference: string;
    title: string;
    /** Domaine du sujet — source de la couleur du point du cordon. */
    folder: { slug: string; color: string | null; icon: string | null } | null;
  } | null;
  attachments: PieceDeFil[];
};

/**
 * Un interlocuteur de la conversation (M6ter, 2026-07-24). Le modèle ne stocke
 * qu'UN `contactId` par conversation (ou zéro pour un groupe) : la liste des
 * « tous les contacts » est donc dérivée HONNÊTEMENT des expéditeurs entrants
 * réellement vus dans le fil — pour un groupe, ce sont ses membres qui ont parlé.
 */
export type ConversationParticipant = {
  name: string;
  /** Contact rattaché s'il est connu — sinon création possible depuis le brut. */
  contactId: string | null;
  /** Adresse/numéro brut (pour pré-remplir la création d'un contact). */
  raw: string | null;
};

/** Un sujet qui écoute (ou a écouté) la conversation — matière du bandeau. */
export type ConversationListening = {
  subjectId: string;
  reference: string;
  title: string;
  folder: {
    name: string;
    slug: string;
    color: string | null;
    icon: string | null;
  } | null;
  /** L'écoute est-elle encore ouverte (borne de fin non posée) ? */
  active: boolean;
};

export type ConversationThread = {
  id: string;
  title: string;
  type: ConversationType;
  status: ConversationStatus;
  channelType: ChannelType;
  /** Canal d'émission — cible d'envoi du composer (répondre depuis la conversation). */
  channelId: string;
  /** Nom du canal connecté (boîte mail, compte WhatsApp) — affiché en en-tête. */
  channelName: string;
  contactId: string | null;
  /** SET de destinataires externes (e-mail) — reply-all du composer. Vide hors e-mail. */
  participantsRaw: string[];
  /** Fil WhatsApp (chat_id) — cible d'envoi du composer en messagerie. */
  externalThreadId: string | null;
  interlocutorRaw: string | null;
  /** Nom lisible de l'interlocuteur (contact > brut) — null pour un groupe. */
  interlocutorName: string | null;
  /** Tous les interlocuteurs vus dans le fil (≥1 pour un groupe actif). */
  participants: ConversationParticipant[];
  /** Identifiants mentionnés que l'annuaire ne connaît pas (M29.1) — à aller chercher chez le fournisseur. */
  unknownMentions: string[];
  messages: ConversationMessageItem[];
  /**
   * Écoutes du fil (M6ter) — le signal d'appartenance côté conversation. L'UI en
   * fait le bandeau « Suivi dans : … » (écoute ACTIVE) + « N sujets passés »
   * (écoutes terminées). Une conversation email n'a qu'une écoute, permanente.
   */
  listenings: ConversationListening[];
  /** Le dernier verdict de Relvo sur ce fil, ou null s'il ne l'a pas encore lu. */
  triage: ConversationTriage | null;
  /** Raison et acteur de l'ignorance (statut `ignored`), sinon null. */
  ignore: ConversationListItem["ignore"];
  unimported: UnimportedGap | null;
};

const CONVERSATION_MESSAGE_INCLUDE = {
  senderContact: { select: { firstName: true, lastName: true } },
  subject: {
    select: {
      id: true,
      reference: true,
      title: true,
      folder: { select: { id: true } },
    },
  },
  attachments: { select: PIECE_DE_FIL_SELECT },
} as const;

/**
 * Fil complet d'une conversation, ordre CHRONOLOGIQUE (façon messagerie) —
 * l'inverse de la pile d'événements de `/messages`, qui présentait les messages
 * du plus récent au plus ancien.
 *
 * Volontairement NON paginé en V1 : une conversation est bornée par nature (un
 * objet d'email, un fil WhatsApp), et un cordon qu'on ne verrait qu'en morceaux
 * perdrait ce qu'il est censé montrer — l'entrelacement des sujets. Un plafond
 * dur protège malgré tout le cas pathologique du groupe très bavard.
 */
const CONVERSATION_THREAD_MAX = 200;
/** Ce qu'on garde AVANT un message visé qui sort de la fenêtre des récents. */
const CONVERSATION_THREAD_AVANT = 20;

export async function getConversationThread(
  db: TenantDb,
  id: string,
  options: { autourDe?: string | null } = {},
): Promise<ConversationThread> {
  const conversation = assertFound(
    await db.conversation.findFirst({
      where: { id },
      include: {
        channel: { select: { type: true, name: true } },
        contact: { select: { firstName: true, lastName: true } },
      },
    }),
    "Conversation",
  );

  // Les PLUS RÉCENTS d'abord pour borner, puis remis dans l'ordre de lecture :
  // borner en ordre croissant garderait les 200 plus anciens et couperait
  // tout ce qui arrive ensuite — la réponse qu'on vient d'envoyer comprise.
  let rows = (
    await db.message.findMany({
      where: { conversationId: id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: CONVERSATION_THREAD_MAX,
      include: CONVERSATION_MESSAGE_INCLUDE,
    })
  ).reverse();

  // Un message VISÉ (la carte de l'échange, « Voir le message » d'une tâche)
  // plus ancien que la fenêtre : le fil se charge alors AUTOUR de lui — un peu
  // d'avant, puis la suite — sinon la page s'ouvrirait sans lui, en bas, loin
  // de ce qu'on est venu lire. La suite est bornée par le même plafond.
  const vise = options.autourDe;
  if (vise && !rows.some((m) => m.id === vise)) {
    const cible = await db.message.findFirst({
      where: { id: vise, conversationId: id },
      select: { createdAt: true },
    });
    if (cible) {
      const [avant, suite] = await Promise.all([
        db.message.findMany({
          where: { conversationId: id, createdAt: { lt: cible.createdAt } },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: CONVERSATION_THREAD_AVANT,
          include: CONVERSATION_MESSAGE_INCLUDE,
        }),
        db.message.findMany({
          where: { conversationId: id, createdAt: { gte: cible.createdAt } },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
          take: CONVERSATION_THREAD_MAX - CONVERSATION_THREAD_AVANT,
          include: CONVERSATION_MESSAGE_INCLUDE,
        }),
      ]);
      rows = [...avant.reverse(), ...suite];
    }
  }

  // Résolution d'appartenance au READ TIME (contact enregistré APRÈS la création
  // du fil, cf. buildContactResolver) — construite UNIQUEMENT s'il reste quelque
  // chose à résoudre : un fil direct déjà rattaché (le cas courant) ne charge
  // jamais l'annuaire. Un groupe ne le charge que s'il a des membres non rattachés.
  const isGroup = conversation.type === ConversationType.whatsapp_group;
  const directNeedsResolve =
    !isGroup &&
    conversation.contactId == null &&
    Boolean(conversation.interlocutorRaw);
  const groupNeedsResolve =
    isGroup &&
    rows.some(
      (m) => m.direction === "incoming" && !m.senderContactId && m.senderRaw,
    );
  const contactResolver =
    directNeedsResolve || groupNeedsResolve
      ? await buildContactResolver(db)
      : null;

  // Interlocuteur direct : le contact rattaché s'il existe, SINON la résolution
  // read-time sur le brut, SINON le brut. Un GROUPE n'a pas d'interlocuteur
  // unique → null (le titre du fil EST le nom du groupe).
  const directContact: ContactMini | null = isGroup
    ? null
    : conversation.contact
      ? {
          id: conversation.contactId!,
          firstName: conversation.contact.firstName,
          lastName: conversation.contact.lastName,
        }
      : conversation.interlocutorRaw && contactResolver
        ? contactResolver.match(
            conversation.interlocutorRaw,
            conversation.channel.type,
          )
        : null;
  const interlocutorName = isGroup
    ? null
    : directContact
      ? contactDisplayName(directContact)
      : (conversation.interlocutorRaw ?? null);

  // Écoutes du fil — actives d'abord, puis passées (les plus récentes en tête).
  const links = await db.subjectConversation.findMany({
    where: { conversationId: id },
    orderBy: { createdAt: "desc" },
    include: {
      subject: {
        select: {
          id: true,
          reference: true,
          title: true,
          folder: { select: { id: true } },
        },
      },
    },
  });
  const tree = await loadFolderTree(db);
  // Le chemin du dossier et la couleur de son premier niveau (M23.4).
  const dossierDe = (
    f: { id: string } | null,
  ): ConversationListening["folder"] => {
    const p = presentationDe(tree, f?.id);
    return p
      ? { name: p.path, slug: p.slug, color: p.color, icon: p.icon }
      : null;
  };
  const listenings: ConversationListening[] = links
    .map((l) => ({
      subjectId: l.subject.id,
      reference: l.subject.reference,
      title: l.subject.title,
      folder: dossierDe(l.subject.folder),
      active: l.closingMessageId == null,
    }))
    .sort((a, b) => Number(b.active) - Number(a.active));

  // Interlocuteurs.
  //   • Direct / email → UN seul interlocuteur (le modèle en garantit un par
  //     conversation) : le contact rattaché, sinon le brut. On ne dérive PAS des
  //     messages, sinon un même contact apparaît deux fois (messages anciens sans
  //     `senderContactId` + contact rattaché depuis).
  //   • Groupe → les MEMBRES vus dans le fil, dédupliqués en préférant l'entrée
  //     rattachée à un contact (un membre connu absorbe sa variante « brute »).
  let participants: ConversationParticipant[];
  if (conversation.type === ConversationType.whatsapp_group) {
    const byContact = new Map<string, ConversationParticipant>();
    const byRaw = new Map<string, ConversationParticipant>();
    for (const m of rows) {
      if (m.direction !== "incoming") continue;
      // Contact rattaché au message, sinon résolution read-time sur le brut (un
      // membre enregistré après coup est reconnu).
      const linked =
        m.senderContactId && m.senderContact
          ? {
              id: m.senderContactId,
              firstName: m.senderContact.firstName,
              lastName: m.senderContact.lastName,
            }
          : m.senderRaw
            ? (contactResolver?.match(m.senderRaw, ChannelType.whatsapp) ??
              null)
            : null;
      if (linked) {
        byContact.set(linked.id, {
          name: contactDisplayName(linked),
          contactId: linked.id,
          raw: m.senderRaw ?? null,
        });
      } else {
        const name = m.senderName ?? m.senderRaw ?? "Interlocuteur inconnu";
        const key = (m.senderRaw ?? name).toLowerCase();
        if (!byRaw.has(key))
          byRaw.set(key, { name, contactId: null, raw: m.senderRaw ?? null });
      }
    }
    // Un membre « brut » dont le nom correspond à un contact connu est fondu.
    const knownNames = new Set(
      [...byContact.values()].map((p) => p.name.toLowerCase()),
    );
    participants = [
      ...byContact.values(),
      ...[...byRaw.values()].filter(
        (p) => !knownNames.has(p.name.toLowerCase()),
      ),
    ];
  } else {
    participants = interlocutorName
      ? [
          {
            name: interlocutorName,
            contactId: directContact?.id ?? null,
            raw: conversation.interlocutorRaw,
          },
        ]
      : [];
  }

  // Une mention se lit par son nom (M29.2) — le texte stocké ne change pas.
  const mentions = await resoudreMentions(
    db,
    rows.map((m) => m.content),
  );

  return {
    id: conversation.id,
    title: conversation.title,
    type: conversation.type,
    status: conversation.status,
    channelType: conversation.channel.type,
    channelId: conversation.channelId,
    channelName: conversation.channel.name,
    contactId: directContact?.id ?? conversation.contactId,
    participantsRaw: conversation.participantsRaw,
    externalThreadId: conversation.externalThreadId,
    interlocutorRaw: conversation.interlocutorRaw,
    interlocutorName,
    participants,
    listenings,
    triage: triageOf(conversation),
    ignore: ignoreOf(conversation),
    unimported: unimportedOf(conversation),
    unknownMentions: mentions.inconnus,
    messages: rows.map((m, i) => ({
      id: m.id,
      direction: m.direction,
      // Une réponse au dirigeant le dit en tête de la bulle (M29.7).
      content:
        m.quotedSelfText != null
          ? avecLaCitation(mentions.textes[i] ?? m.content, m.quotedSelfText)
          : (mentions.textes[i] ?? m.content),
      contentHtml: m.contentHtml,
      subjectLine: m.subjectLine,
      senderName: m.senderContact
        ? contactDisplayName(m.senderContact)
        : (m.senderName ?? m.senderRaw ?? "Expéditeur inconnu"),
      senderRaw: m.senderRaw,
      recipients: m.recipientsRaw,
      sentAt: m.receivedAt ?? m.sentAt ?? m.createdAt,
      read: m.readAt != null,
      subject: m.subject
        ? {
            id: m.subject.id,
            reference: m.subject.reference,
            title: m.subject.title,
            folder: dossierDe(m.subject.folder),
          }
        : null,
      attachments: m.attachments.map(pieceDeFil),
    })),
  };
}

// ─────────────────────────────────────────────────────────────
// Réparation des conversations FANTÔMES (PITFALLS #75) : avant le correctif,
// une réponse WhatsApp envoyée depuis Relvo se rangeait sous la clé
// `wa-direct:thread:<chat_id>` — une seconde conversation sur le même fil,
// que personne n'ouvre, où le dirigeant « se parle tout seul ». Ce qui suit
// les fond dans la conversation du fil, messages et écoutes compris, puis les
// efface, et le journal le dit. Idempotent : sans fantôme, rien ne bouge.
// ─────────────────────────────────────────────────────────────

export const PHANTOM_KEY_PREFIX = "wa-direct:thread:";

export type ConversationDuFil = {
  id: string;
  type: ConversationType;
  key: string;
  title: string;
  contactId: string | null;
  interlocutorRaw: string | null;
  status: ConversationStatus;
};

/**
 * LA conversation d'un fil WhatsApp (`chat_id`) sur un canal — celle qu'un
 * message reçu a créée, qui connaît l'interlocuteur. C'est à elle qu'un sortant
 * demande son identité pour retomber dans le même fil (PITFALLS #75).
 *
 * Un fil peut porter PLUSIEURS conversations : la vraie et un fantôme
 * (`wa-direct:thread:<chat_id>`, un sortant d'avant le correctif, laissé en
 * place quand le dirigeant choisit de ne pas réécrire l'historique). Une
 * recherche « la première qui vient » retombait sur le fantôme une fois sur
 * deux — et le sortant y retournait. Ici l'ordre est tranché : la conversation
 * que l'écran désigne si on la connaît, sinon celle dont la clé n'est pas le
 * fil, sinon celle qui a un interlocuteur, le fantôme en tout dernier.
 */
export async function conversationDuFil(
  db: TenantDb | Tx,
  args: {
    channelId: string;
    externalThreadId: string;
    /** La conversation que l'écran a ouverte, quand il la connaît. */
    conversationId?: string | null;
    types?: ConversationType[];
  },
): Promise<ConversationDuFil | null> {
  const types = args.types ?? [
    ConversationType.whatsapp_direct,
    ConversationType.whatsapp_group,
  ];
  const select = {
    id: true,
    type: true,
    key: true,
    title: true,
    contactId: true,
    interlocutorRaw: true,
    status: true,
  } as const;
  if (args.conversationId) {
    const designee = await db.conversation.findFirst({
      where: {
        id: args.conversationId,
        channelId: args.channelId,
        externalThreadId: args.externalThreadId,
        type: { in: types },
      },
      select,
    });
    if (designee) return designee;
  }
  const candidates = await db.conversation.findMany({
    where: {
      channelId: args.channelId,
      externalThreadId: args.externalThreadId,
      type: { in: types },
    },
    orderBy: { createdAt: "asc" },
    take: 10,
    select,
  });
  const rang = (c: ConversationDuFil) =>
    (c.key.startsWith(PHANTOM_KEY_PREFIX) ? 2 : 0) +
    (c.interlocutorRaw ? 0 : 1);
  return (
    candidates
      .map((c, i) => ({ c, i }))
      .sort((a, b) => rang(a.c) - rang(b.c) || a.i - b.i)[0]?.c ?? null
  );
}

export type ConversationFantome = {
  fantomeId: string;
  cibleId: string;
  cibleTitre: string;
  messages: number;
};

/** Les conversations fantômes et la conversation du fil où chacune doit se fondre. */
export async function listerConversationsFantomes(
  db: TenantDb,
): Promise<ConversationFantome[]> {
  const fantomes = await db.conversation.findMany({
    where: {
      type: ConversationType.whatsapp_direct,
      key: { startsWith: PHANTOM_KEY_PREFIX },
      externalThreadId: { not: null },
    },
    select: {
      id: true,
      channelId: true,
      externalThreadId: true,
      _count: { select: { messages: true } },
    },
  });
  const resultat: ConversationFantome[] = [];
  for (const f of fantomes) {
    const cible = await db.conversation.findFirst({
      where: {
        id: { not: f.id },
        channelId: f.channelId,
        externalThreadId: f.externalThreadId,
        key: { not: { startsWith: PHANTOM_KEY_PREFIX } },
      },
      select: { id: true, title: true },
    });
    if (!cible) continue;
    resultat.push({
      fantomeId: f.id,
      cibleId: cible.id,
      cibleTitre: cible.title,
      messages: f._count.messages,
    });
  }
  return resultat;
}

/**
 * Fond chaque conversation fantôme dans la conversation de son fil : ses
 * messages y passent, leurs tâches les suivent (M30.4), ses écoutes aussi (ou
 * se retirent si le sujet y écoute déjà), le dernier message de la cible est
 * recalculé, le fantôme est effacé. Rend ce qui a été fondu.
 */
export async function reparerConversationsFantomes(
  db: TenantDb,
): Promise<ConversationFantome[]> {
  const fantomes = await listerConversationsFantomes(db);
  for (const f of fantomes) {
    await db.$transaction(async (tx) => {
      await tx.message.updateMany({
        where: { conversationId: f.fantomeId },
        data: { conversationId: f.cibleId },
      });
      // Une tâche porte la conversation de son message : elle le suit.
      await tx.task.updateMany({
        where: { conversationId: f.fantomeId },
        data: { conversationId: f.cibleId },
      });
      const ecoutes = await tx.subjectConversation.findMany({
        where: { conversationId: f.fantomeId },
        select: { id: true, subjectId: true },
      });
      for (const e of ecoutes) {
        const deja = await tx.subjectConversation.findFirst({
          where: { subjectId: e.subjectId, conversationId: f.cibleId },
          select: { id: true },
        });
        if (deja) {
          await tx.subjectConversation.deleteMany({ where: { id: e.id } });
        } else {
          await tx.subjectConversation.updateMany({
            where: { id: e.id },
            data: { conversationId: f.cibleId },
          });
        }
      }
      // Le dernier message de la cible : le plus récent, reçu ou envoyé.
      const dernier = await tx.message.findFirst({
        where: { conversationId: f.cibleId },
        orderBy: [
          { receivedAt: "desc" },
          { sentAt: "desc" },
          { createdAt: "desc" },
        ],
        select: { id: true, receivedAt: true, sentAt: true, createdAt: true },
      });
      await tx.conversation.updateMany({
        where: { id: f.fantomeId },
        data: { lastMessageId: null },
      });
      if (dernier) {
        await tx.conversation.updateMany({
          where: { id: f.cibleId },
          data: {
            lastMessageId: dernier.id,
            lastMessageAt:
              dernier.receivedAt ?? dernier.sentAt ?? dernier.createdAt,
          },
        });
      }
      await tx.conversation.deleteMany({ where: { id: f.fantomeId } });
      await logEvent(tx as Tx, {
        entityType: "system",
        entityId: f.cibleId,
        eventType: EVENT_TYPES.conversationMerged,
        title: `Conversation réparée — ${f.cibleTitre}`,
        description: `${f.messages} message(s) envoyé(s) depuis Relvo remis dans le fil.`,
        actor: Actor.system,
        metadata: { fantomeId: f.fantomeId, messages: f.messages },
      });
    });
  }
  return fantomes;
}
