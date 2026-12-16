import "server-only";
import {
  getConversationCible,
  isDomainError,
  sendEmailReply,
  sendWhatsAppReply,
  tenantDb,
} from "@relvo/db";
import { courrierEmailSender } from "@/server/courrier";
import type { ResultatEnvoi } from "@/server/ia/echange/outils";
import { trierConversation } from "@/server/ia/pipeline/tri";
import { unipileWhatsAppSender } from "@/server/unipile";

// L'ENVOI DEMANDÉ À RELVO (05 §7.4, §11.6). Quand le dirigeant dit « envoie »,
// Relvo envoie : dans une conversation qui existe, par les fonctions du
// composer — `sendWhatsAppReply`, `sendEmailReply` — et rien d'autre. Un
// message parti depuis l'échange est le même message que s'il était parti de
// la conversation : il coche la tâche de réponse par correspondance, et la
// lecture le relit ensuite pour le ranger (`relireCeQuiEstParti`, à la fin du
// tour).
//
// Jamais de lui-même : ce module n'est appelé que par l'outil `send_message`,
// sur la demande du dirigeant. Une conversation ignorée ne reçoit rien.

export async function envoyerDansConversation(args: {
  accountId: string;
  conversationId: string;
  texte: string;
}): Promise<ResultatEnvoi> {
  const { accountId, conversationId } = args;
  const texte = args.texte.trim();
  if (!texte) return { issue: "refuse", message: "Le message est vide." };
  const db = tenantDb(accountId);

  const cible = await getConversationCible(db, conversationId);
  if (!cible) {
    return { issue: "refuse", message: "Cette conversation n'existe plus." };
  }
  if (cible.ignoree) {
    return {
      issue: "refuse",
      message:
        "Cette conversation est ignorée : il faut la réactiver avant d'y écrire.",
    };
  }

  try {
    let messageId: string;
    if (cible.canal === "whatsapp") {
      if (!cible.chatId) {
        return {
          issue: "refuse",
          message:
            "Ce fil de messagerie n'a encore reçu aucun message : je ne peux pas y écrire.",
        };
      }
      messageId = (
        await sendWhatsAppReply(db, unipileWhatsAppSender, {
          channelId: cible.channelId,
          chatId: cible.chatId,
          conversationId: cible.id,
          body: texte,
        })
      ).id;
    } else {
      if (cible.destinataires.length === 0) {
        return {
          issue: "refuse",
          message: "Cette conversation n'a aucun destinataire à qui répondre.",
        };
      }
      messageId = (
        await sendEmailReply(db, courrierEmailSender, {
          channelId: cible.channelId,
          conversationId: cible.id,
          to: cible.destinataires.map((identifier) => ({ identifier })),
          body: texte,
        })
      ).id;
    }
    // La relecture d'après envoi n'est PAS lancée d'ici : un message parti ne
    // doit jamais passer pour un échec parce que sa relecture a levé. C'est
    // la fin du tour qui la passe (`relireCeQuiEstParti`).
    return { issue: "envoye", messageId };
  } catch (e) {
    if (isDomainError(e)) return { issue: "refuse", message: e.message };
    console.error("[envoi] échange", { accountId, conversationId }, e);
    return {
      issue: "refuse",
      message:
        "L'envoi a échoué. Regardez dans la conversation avant de réessayer.",
    };
  }
}

/**
 * Relvo relit ce qui vient de partir, comme après un envoi fait depuis la
 * conversation — APRÈS le tour, hors du chemin de la réponse. Un échec ici ne
 * touche à rien : le message est parti.
 */
export async function relireCeQuiEstParti(
  accountId: string,
  messageIds: readonly string[],
): Promise<void> {
  for (const messageId of messageIds) {
    try {
      const resultat = await trierConversation({ accountId, messageId });
      console.info("[ia] relecture après envoi (échange)", {
        accountId,
        messageId,
        ...resultat,
      });
    } catch (e) {
      console.error("[ia] relecture après envoi (échange)", { messageId }, e);
    }
  }
}
