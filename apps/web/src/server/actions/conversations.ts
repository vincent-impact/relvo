"use server";

import {
  type ChannelType,
  type ConversationFilter,
  type PresenceDeSujet,
  type TriageNature,
  createSubjectFromConversation,
  ignoreConversation,
  listConversationItems,
  markConversationRead,
  reactivateConversation,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { requireAccountId } from "@/server/auth-context";
import { revalidateTenantData } from "@/server/cached";
import { completerApresLeGeste } from "@/server/medias";
import { type BilanRetour, relireLeTrou } from "@/server/retour-conversation";
import {
  CONVERSATIONS_PAGE_SIZE,
  type ConversationRowData,
  toConversationRowData,
} from "@/lib/conversation-row";

// Server Actions Conversations (M6bis.8) — la surface de tri. On n'ignore plus
// un MESSAGE (cf. `messages.ts`) mais une SOURCE : c'est le remède au « groupe
// WhatsApp bavard », et c'est réversible par le seul utilisateur.

function revalidateConversations() {
  revalidatePath("/conversations");
  revalidatePath("/conversations/[id]", "page");
  // Le KPI « Sans sujet » de la page Sujets compte des conversations : ignorer
  // ou réactiver une source le fait bouger immédiatement.
  revalidatePath("/fil");
  revalidateTenantData();
}

export async function ignoreConversationAction(id: string) {
  const result = await domainAction((db) => ignoreConversation(db, id));
  if (result.ok) revalidateConversations();
  return result;
}

/**
 * Réactiver une conversation, puis relire chez le fournisseur ce qu'elle n'a
 * pas importé pendant qu'elle était ignorée (M25.10). Le bilan revient au
 * geste : l'écran dit combien de messages sont retrouvés, et s'il en manque.
 */
export async function reactivateConversationAction(id: string) {
  const result = await domainAction((db) => reactivateConversation(db, id));
  if (!result.ok) return result;
  const retour = await relireLeTrou(await requireAccountId(), id);
  revalidateConversations();
  return { ok: true as const, data: { retour } };
}

/**
 * Relire le trou d'une conversation active qui en porte encore un — la
 * lecture précédente n'a pas abouti, ou n'a pas eu le temps de finir.
 */
export async function relireLeTrouAction(
  id: string,
): Promise<{ ok: true; data: { retour: BilanRetour | null } }> {
  const retour = await relireLeTrou(await requireAccountId(), id);
  revalidateConversations();
  return { ok: true, data: { retour } };
}

/**
 * Ouvre un sujet SUR une conversation email — swipe droite sur la conversation
 * (invariant n°13bis). Le sujet EST le fil : ancre nulle, tout le fil est
 * balayé (amont compris). Renvoie l'id du sujet créé pour naviguer vers sa fiche.
 */
export async function createSubjectFromConversationAction(
  id: string,
  overrides?: {
    title?: string;
    description?: string | null;
    folderId?: string | null;
  },
) {
  const result = await domainAction((db) =>
    createSubjectFromConversation(db, id, overrides),
  );
  // Ouvrir un sujet sur une conversation ignorée la rend au travail : ce
  // qu'elle n'avait pas importé se relit (M25.10).
  if (result.ok) {
    const accountId = await requireAccountId();
    await relireLeTrou(accountId, id);
    // Ce qu'un sujet porte se garde en plein format (M25.5).
    completerApresLeGeste(accountId);
  }
  if (result.ok) {
    revalidateConversations();
    revalidatePath("/sujets/[id]", "page");
  }
  return result;
}

/**
 * Ouvrir une conversation vaut lecture de ses messages entrants (acquittement
 * implicite, invariant n°10). Appelée au montage de la page détail.
 */
export async function markConversationReadAction(id: string) {
  const result = await domainAction((db) => markConversationRead(db, id));
  // Rien à revalider si aucun message n'a changé d'état : l'ouverture d'une
  // conversation déjà lue ne doit pas coûter une invalidation de cache.
  if (result.ok && result.data.messagesRead > 0) {
    revalidatePath("/conversations");
    revalidateTenantData(); // les non-lus alimentent les pastilles ailleurs
  }
  return result;
}

/**
 * Page suivante de la liste (scroll infini, côté client). Le filtre canal
 * (email/WhatsApp) a été RÉTABLI le 2026-07-24 : la vue courante le porte, et le
 * scroll infini doit charger la même vue — d'où `channelType` ici aussi.
 * `undefined` = pas de contrainte de canal (« Tous »).
 */
export async function loadConversationsAction(
  filter: ConversationFilter,
  channelType: ChannelType | undefined,
  cursor: string | null,
  nature?: TriageNature,
  sujet?: PresenceDeSujet,
): Promise<
  | {
      ok: true;
      data: { items: ConversationRowData[]; nextCursor: string | null };
    }
  | { ok: false; message: string }
> {
  const res = await domainAction((db) =>
    listConversationItems(db, {
      filter,
      channelType,
      nature,
      sujet,
      cursor: cursor ?? undefined,
      limit: CONVERSATIONS_PAGE_SIZE,
    }),
  );
  if (!res.ok) return res;
  return {
    ok: true,
    data: {
      items: res.data.items.map(toConversationRowData),
      nextCursor: res.data.nextCursor,
    },
  };
}
