"use server";

import {
  type ChannelType,
  annulerDeliaison,
  attacherMessages,
  attachConversationToSubjectFromMessage,
  delierConversation,
  attachEmailConversationToSubject,
  detachConversationFromSubject,
  ensureSubjectAnchors,
  extendSubjectToConversation,
  stopListeningOnConversation,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { requireAccountId } from "@/server/auth-context";
import { revalidateTenantData } from "@/server/cached";
import { completerApresLeGeste } from "@/server/medias";
import { relireLeTrou } from "@/server/retour-conversation";

// Server Actions SubjectConversation (M6bis.12) — étendre un sujet à une seconde
// conversation (cas S).
//
// ⚠️ Une seule action pour les deux canaux, DÉLIBÉRÉMENT : côté utilisateur il
// n'y a qu'un geste (« écrire à quelqu'un d'autre à propos de ce sujet »).
// L'asymétrie email (créer) / WhatsApp direct (rattacher) est absorbée par le
// domaine et ne remonte jamais jusqu'à l'UI — pas même dans le message de succès.

export async function extendSubjectToConversationAction(input: {
  subjectId: string;
  contactId: string;
  channelType: ChannelType;
  /** Objet de la conversation email (défaut = titre du sujet). */
  subjectLine?: string;
  /** La boîte qui écrit (M24.8) ; sinon celle par laquelle le contact nous joint. */
  channelId?: string;
  /** WhatsApp : n'attacher qu'un fil déjà existant (pas de nouveau fil). */
  openExistingOnly?: boolean;
}) {
  const result = await domainAction((db) =>
    extendSubjectToConversation(db, input),
  );
  if (result.ok) {
    // Ce qu'un sujet porte se garde en plein format (M25.5) : les pièces
    // gardées en référence des messages qu'il vient de prendre se complètent.
    completerApresLeGeste(await requireAccountId());
    revalidatePath(`/sujets/${input.subjectId}`);
    revalidatePath("/conversations");
    // Le KPI « Sans sujet » compte les conversations non couvertes : en couvrir
    // une de plus le fait baisser immédiatement.
    revalidatePath("/fil");
    revalidateTenantData();
  }
  return result;
}

/**
 * Pose les ancres manquantes d'un sujet. Appelée après un envoi : au moment où
 * l'on étend un sujet à un nouvel interlocuteur, le premier message n'existe pas
 * encore — c'est l'envoi qui le crée, et c'est lui qui devient l'ancre.
 * Idempotente et sans effet si rien ne manque.
 */
export async function ensureSubjectAnchorsAction(subjectId: string) {
  return domainAction((db) => ensureSubjectAnchors(db, subjectId));
}

/**
 * « Rattacher à un sujet existant » (2e option du swipe droite email, M6ter) —
 * attache le fil au sujet choisi et y balaie tout l'amont. Renvoie l'id du sujet
 * pour naviguer vers sa fiche.
 */
export async function attachConversationToSubjectAction(input: {
  subjectId: string;
  conversationId: string;
}) {
  const result = await domainAction(async (db) => {
    await attachEmailConversationToSubject(
      db,
      input.subjectId,
      input.conversationId,
    );
    return { subjectId: input.subjectId };
  });
  // Rattacher une conversation ignorée la réactive : son trou se relit (M25.10).
  if (result.ok) {
    const accountId = await requireAccountId();
    await relireLeTrou(accountId, input.conversationId);
    completerApresLeGeste(accountId);
  }
  if (result.ok) {
    revalidatePath(`/sujets/${input.subjectId}`);
    revalidatePath("/conversations");
    revalidatePath("/fil");
    revalidateTenantData();
  }
  return result;
}

/**
 * « Lier à un sujet existant » depuis une conversation WhatsApp (2026-07-23) —
 * l'écoute démarre au message choisi (anchre) et balaie l'aval. Le pendant
 * email passe par `attachConversationToSubjectAction` (fil entier, sans ancre).
 */
export async function attachConversationToSubjectFromMessageAction(input: {
  subjectId: string;
  messageId: string;
}) {
  const result = await domainAction(async (db) => {
    await attachConversationToSubjectFromMessage(
      db,
      input.subjectId,
      input.messageId,
    );
    const message = await db.message.findFirst({
      where: { id: input.messageId },
      select: { conversationId: true },
    });
    return {
      subjectId: input.subjectId,
      conversationId: message?.conversationId ?? null,
    };
  });
  if (result.ok && result.data.conversationId) {
    await relireLeTrou(await requireAccountId(), result.data.conversationId);
  }
  if (result.ok) completerApresLeGeste(await requireAccountId());
  if (result.ok) {
    revalidatePath(`/sujets/${input.subjectId}`);
    revalidatePath("/conversations");
    revalidatePath("/fil");
    revalidateTenantData();
  }
  return result;
}

/**
 * « Détacher » un fil E-MAIL (onglet E-mail de la fiche, M6quater) — retire la
 * conversation du sujet ET purge le `subjectId` de ses messages. C'est un
 * RATTRAPAGE D'ERREUR (« ce fil n'aurait pas dû être là »), le SEUL geste qui
 * détache un fil e-mail (invariant n°13bis). La conversation continue de vivre ;
 * elle redevient « Sans sujet » si aucun autre sujet ne la porte.
 */
export async function detachConversationFromSubjectAction(input: {
  subjectId: string;
  conversationId: string;
}) {
  const result = await domainAction((db) =>
    detachConversationFromSubject(db, input.subjectId, input.conversationId),
  );
  if (result.ok) {
    revalidatePath(`/sujets/${input.subjectId}`);
    revalidatePath("/conversations");
    revalidatePath("/fil");
    revalidateTenantData();
  }
  return result;
}

/**
 * « Arrêter l'écoute » d'un fil de MESSAGERIE (onglet Messagerie de la fiche,
 * M6quater) — pose la borne de fin (`closingMessageId`) : le passé reste
 * rattaché, les messages à venir retombent orphelins. Contrairement au détachement
 * e-mail, on NE purge PAS les messages déjà couverts (« on a assez entendu »).
 */
export async function stopListeningOnConversationAction(input: {
  subjectId: string;
  conversationId: string;
}) {
  const result = await domainAction((db) =>
    stopListeningOnConversation(db, input.subjectId, input.conversationId),
  );
  if (result.ok) {
    revalidatePath(`/sujets/${input.subjectId}`);
    revalidatePath("/conversations");
    revalidatePath("/fil");
    revalidateTenantData();
  }
  return result;
}

// ── L'affectation à la main (M30.5, M32.9) ──────────────────────────────────
// L'onglet Sujets d'une conversation est le seul endroit où l'on affecte :
// délier — avec un toast qui annule —, et attacher des messages choisis.

function revaliderLAffectation(conversationId: string, subjectIds: string[]) {
  for (const id of subjectIds) revalidatePath(`/sujets/${id}`);
  revalidatePath(`/conversations/${conversationId}`);
  revalidatePath("/conversations");
  revalidatePath("/fil");
  revalidatePath("/calendrier");
  revalidateTenantData();
}

/** Délie une conversation d'un sujet ; rend de quoi l'annuler. */
export async function delierConversationAction(input: {
  subjectId: string;
  conversationId: string;
}) {
  const result = await domainAction((db) => delierConversation(db, input));
  if (result.ok) {
    revaliderLAffectation(input.conversationId, [
      input.subjectId,
      ...(result.data.sujetCree ? [result.data.sujetCree.id] : []),
    ]);
  }
  return result;
}

/** Le toast de « Délier » : tout revient où c'était. */
export async function annulerDeliaisonAction(
  input: Parameters<typeof annulerDeliaison>[1],
) {
  const result = await domainAction((db) => annulerDeliaison(db, input));
  if (result.ok) {
    revaliderLAffectation(input.conversationId, [input.subjectId]);
  }
  return result;
}

/** Attache des messages choisis à un sujet, existant ou ouvert pour l'occasion. */
export async function attacherMessagesAction(
  input: Parameters<typeof attacherMessages>[1],
) {
  const result = await domainAction((db) => attacherMessages(db, input));
  if (result.ok) {
    revaliderLAffectation(input.conversationId, [result.data.subjectId]);
  }
  return result;
}
