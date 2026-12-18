"use server";

import {
  type ChannelType,
  annulerDeliaison,
  attacherMessages,
  delierConversation,
  extendSubjectToConversation,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { requireAccountId } from "@/server/auth-context";
import { revalidateTenantData } from "@/server/cached";
import { completerApresLeGeste } from "@/server/medias";
import { relireLeTrou } from "@/server/retour-conversation";

// Server Actions SubjectConversation — étendre un sujet à une seconde
// conversation (cas S), et l'affectation à la main.
//
// ⚠️ Une seule action d'extension pour les deux canaux, DÉLIBÉRÉMENT : côté
// utilisateur il n'y a qu'un geste (« écrire à quelqu'un d'autre à propos de ce
// sujet »). L'asymétrie e-mail / WhatsApp direct est absorbée par le domaine et
// ne remonte jamais jusqu'à l'UI — pas même dans le message de succès.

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
    // Ajouter une conversation ignorée la réactive : son trou se relit (M25.10).
    await relireLeTrou(await requireAccountId(), result.data.conversation.id);
    revalidatePath(`/sujets/${input.subjectId}`);
    revalidatePath("/conversations");
    revalidatePath("/fil");
    revalidateTenantData();
  }
  return result;
}

// ── L'affectation à la main (M30.5, M32.9) ──────────────────────────────────
// On affecte depuis l'onglet Sujets d'une conversation : délier — avec un
// toast qui annule —, et attacher des messages choisis. La fiche d'un sujet
// délie aussi, d'un balayage sur la ligne de la conversation (M40.8) : le
// même geste, pris par l'autre bout.

function revaliderLAffectation(conversationId: string, subjectIds: string[]) {
  for (const id of subjectIds) revalidatePath(`/sujets/${id}`);
  revalidatePath(`/conversations/${conversationId}`);
  revalidatePath("/conversations");
  revalidatePath("/fil");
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
    // Ce qu'un sujet porte se garde en plein format (M25.5) : les pièces
    // gardées en référence des messages qu'il vient de prendre se complètent.
    completerApresLeGeste(await requireAccountId());
    revaliderLAffectation(input.conversationId, [result.data.subjectId]);
  }
  return result;
}
