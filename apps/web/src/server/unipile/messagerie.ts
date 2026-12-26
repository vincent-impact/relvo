import type { CanalDeMessagerie } from "@/server/messagerie/types";
import type {
  Citation,
  FournisseurMessagerie,
  MessageDeMessagerie,
} from "@/server/messagerie/types";
import {
  type IdentifiantsWhatsApp,
  createReconnectHostedAuthLink,
  createWhatsAppHostedAuthLink,
  deleteUnipileAccount,
  estIntrouvable,
  fetchMessageAttachment,
  getAccount,
  getChatIdentity,
  getChatMessage,
  listAccountChats,
  listAccountMessages,
  listChatAttendees,
  listChatMessages,
  sendWhatsAppMessage,
} from "./client";
import {
  annuaireDuFil,
  identiteDuParticipant,
  identiteDuWebhook,
  messageRelu,
  piecesDuMessage,
  toInboundWhatsApp,
} from "./map";
import { urlsDeConnexion } from "./retour";
import type { UnipileMessagingWebhook, UnipileQuoted } from "./types";

// L'AGRÉGATEUR, derrière le contrat de la messagerie (M51.4) — le pendant de
// `./fournisseur.ts` pour WhatsApp. Il fait ce qu'il faisait : seuls ses
// appelants ont changé, qui passent désormais par `server/messagerie/`.
//
// Chez lui, un fil et un message se retrouvent par leur seul identifiant : le
// compte n'est demandé par aucun appel, et le fil d'un message ne sert à rien.

/** Le message cité, tel que l'agrégateur le dit → la forme de la frontière. */
function citationDepuisUnipile(q: UnipileQuoted | null | undefined) {
  if (!q) return null;
  const citation: Citation = {
    messageExternalId: q.message_id ?? null,
    auteur: q.sender_id ?? null,
    texte: q.text ?? null,
  };
  return citation;
}

/**
 * Un `message_received` de l'agrégateur → le message de la frontière. Un
 * message ENVOYÉ par le compte relié revient par le même événement, marqué
 * `is_sender` : l'écho d'un envoi fait depuis Relvo, ou ce que le dirigeant
 * écrit depuis son téléphone (M7 tranche 11).
 */
export function messageDepuisUnipile(
  evt: UnipileMessagingWebhook & { message_id: string },
  canal: Pick<CanalDeMessagerie, "channelId">,
): MessageDeMessagerie {
  if (evt.is_sender) {
    return {
      sens: "envoye",
      externalId: evt.message_id,
      sortant: evt.chat_id
        ? {
            channelId: canal.channelId,
            externalId: evt.message_id,
            externalThreadId: evt.chat_id,
            content: evt.message?.trim() ? evt.message.trim() : null,
            sentAt: evt.timestamp != null ? new Date(evt.timestamp) : null,
          }
        : null,
      auteur: identiteDuWebhook(evt.sender, { isSelf: true }),
    };
  }
  const annoncees = evt.attachments ?? [];
  return {
    sens: "recu",
    externalId: evt.message_id,
    entrant: toInboundWhatsApp(evt, canal.channelId),
    auteur: identiteDuWebhook(evt.sender),
    aDesPieces: annoncees.length > 0,
    // Le webhook ne dit que le type et le poids : la description riche —
    // autocollant, GIF, vocal, vignette — demande de relire le message. S'il
    // ne se relit pas, on décide sur ce que le webhook portait.
    pieces: async () => {
      try {
        return piecesDuMessage(await getChatMessage(evt.message_id), annoncees);
      } catch (err) {
        console.error("[medias] message non relu, pièces du webhook", err);
        return piecesDuMessage(null, annoncees);
      }
    },
    // ⚠️ Le webhook est déclaré porter le message cité, mais personne ne l'y
    // a encore vu : ABSENT veut dire « il ne le dit pas », pas « rien n'est
    // cité » — la réception le demande alors (`messageCite`).
    cite:
      evt.quoted === undefined ? undefined : citationDepuisUnipile(evt.quoted),
  };
}

export const messagerieUnipile: FournisseurMessagerie = {
  nom: "unipile",

  async relier({ channelId, retour }) {
    const url = await createWhatsAppHostedAuthLink({
      channelId,
      ...urlsDeConnexion(retour),
    });
    return url ? { mode: "page", url } : null;
  },

  async reconnecter({ channelId, externalAccountId, retour }) {
    const url = await createReconnectHostedAuthLink({
      channelId,
      accountId: externalAccountId,
      ...urlsDeConnexion(retour),
    });
    return url ? { mode: "page", url } : null;
  },

  async etatDuCompte(externalAccountId) {
    return (await getAccount(externalAccountId))?.status ?? null;
  },

  // Un canal jamais relié n'a pas de compte chez l'agrégateur : rien à retirer.
  async retirer({ externalAccountId }) {
    return externalAccountId ? deleteUnipileAccount(externalAccountId) : true;
  },

  // Un tiers : sa disponibilité se lit de l'état de chaque compte.
  joignable: async () => true,

  // Ce qu'un compte emporte en le quittant (M51.15) : pour chaque groupe et
  // chaque message récent, l'identifiant de WhatsApp derrière le sien.
  async identifiantsDeWhatsApp({ externalAccountId, depuis }) {
    const [fils, messages] = await Promise.all([
      listAccountChats(externalAccountId),
      listAccountMessages({ accountId: externalAccountId, after: depuis }),
    ]);
    const renommer = (liste: IdentifiantsWhatsApp[]) =>
      liste.flatMap((x) =>
        x.id && x.provider_id ? [{ ancien: x.id, neuf: x.provider_id }] : [],
      );
    return {
      groupes: renommer(fils).filter((g) => g.neuf.endsWith("@g.us")),
      messages: renommer(messages),
    };
  },

  ecrire({ chatId, text }) {
    return sendWhatsAppMessage({ chatId, text });
  },

  decrireLeFil(_compte, chatId) {
    return getChatIdentity(chatId);
  },

  async participants(_compte, chatId) {
    return (await listChatAttendees(chatId)).map(identiteDuParticipant);
  },

  async relireLeFil(_compte, fil, { after, cursor }) {
    // L'annuaire du fil traduit l'identifiant interne d'un auteur en numéro ;
    // un fil direct n'en a pas besoin, son interlocuteur est connu.
    const annuaire = annuaireDuFil(
      fil.groupe ? await listChatAttendees(fil.chatId) : [],
    );
    const lu = await listChatMessages({ chatId: fil.chatId, after, cursor });
    return {
      cursor: lu.cursor,
      items: lu.items.map((item) => messageRelu(item, { ...fil, annuaire })),
    };
  },

  lireUnePiece(_compte, { externalMessageId, pieceId }) {
    return fetchMessageAttachment({
      messageId: externalMessageId,
      attachmentId: pieceId,
    });
  },

  estIntrouvable,

  async messageCite(_compte, { externalMessageId }) {
    return citationDepuisUnipile(
      (await getChatMessage(externalMessageId))?.quoted,
    );
  },
};
