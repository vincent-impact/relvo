import { type TenantDb, openSubjectOnConversation } from "../src/index";

// Mises en place partagées des tests : ouvrir un sujet sur ce qu'on vient de
// recevoir. Ce ne sont pas des gestes du produit — le produit ouvre un sujet par
// la lecture ou par `openSubjectOnConversation` — mais la façon la plus courte
// d'écrire « un sujet porte ce message » avant d'éprouver autre chose.

type Retouches = {
  title?: string;
  description?: string | null;
  folderId?: string | null;
};

/** Un sujet sur TOUT le fil : sans ancre, l'amont compris. */
export function ouvrirSujetSurConversation(
  db: TenantDb,
  conversationId: string,
  retouches?: Retouches,
) {
  return openSubjectOnConversation(db, {
    conversationId,
    anchorMessageId: null,
    ...retouches,
  });
}

/**
 * Un sujet à partir d'un message : en e-mail le sujet est le fil entier, en
 * messagerie l'écoute démarre à ce message.
 */
export async function ouvrirSujetSurMessage(
  db: TenantDb,
  messageId: string,
  retouches?: Retouches,
) {
  const message = await db.message.findFirstOrThrow({
    where: { id: messageId },
    select: { conversationId: true, conversation: { select: { type: true } } },
  });
  return openSubjectOnConversation(db, {
    conversationId: message.conversationId,
    anchorMessageId:
      message.conversation.type === "email_subject" ? null : messageId,
    ...retouches,
  });
}

/** « Un sujet porte ce message », au plus court : son identifiant et sa référence. */
export async function sujetSurMessage(
  db: TenantDb,
  messageId: string,
  title: string,
) {
  const sujet = await ouvrirSujetSurMessage(db, messageId, { title });
  return { subjectId: sujet.id, reference: sujet.reference };
}
