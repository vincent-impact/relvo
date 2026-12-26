import { DomainError } from "@relvo/db";
import type {
  CompteDeMessagerie,
  FournisseurMessagerie,
  MessageRelu,
} from "@/server/messagerie/types";
import {
  EchecWaha,
  creerSession,
  demanderCodeDAppairage,
  ecrireDansLeFil,
  lirePieceDuMessage,
  lireSession,
  listerMessages,
  masqueDuNumero,
  membresDuGroupe,
  nomDuGroupe,
  ouvrirLaLiaison,
  retirerSession,
  serveurJoignable,
} from "./client";
import {
  identiteDuCompte,
  messageDepuisWaha,
  numeroDe,
  numeroManquant,
} from "./map";
import { statutDepuisWaha } from "./statut";
import type { WahaMessagePayload } from "./types";

// LE SERVEUR WHATSAPP DE L'ORGANISATION, derrière le contrat de la messagerie
// (M51.5 à M51.11, M51.18). Il relie par un code, que le parcours demande et
// affiche lui-même (`demanderLeCode`).
//
// Chez lui, le compte d'une messagerie est sa SESSION, nommée d'après le
// canal : `ChannelConfig.externalAccountId` garde ce nom une fois reliée.

/** La session d'un compte : son nom est ce que le canal garde une fois relié. */
function sessionDe(compte: CompteDeMessagerie): string {
  if (!compte.externalAccountId) {
    throw new Error(
      "[waha] cette messagerie n'est pas reliée : pas de session.",
    );
  }
  return compte.externalAccountId;
}

export const messagerieWaha: FournisseurMessagerie = {
  nom: "waha",

  /** Le canal préparé a sa session, à l'arrêt. Le code se demande par le parcours (M51.11). */
  async relier({ channelId }) {
    await creerSession(channelId);
    return { mode: "code", session: channelId };
  },

  async reconnecter({ channelId }) {
    await creerSession(channelId);
    return { mode: "code", session: channelId };
  },

  /**
   * Le code d'appairage d'un numéro (M51.11). La session est mise en état
   * d'être reliée, puis le code demandé — une fois : c'est l'appelant qui
   * compte les demandes, WhatsApp bloquant un numéro après trop d'essais.
   */
  async demanderLeCode({ channelId, numero }) {
    const INDISPONIBLE = new DomainError(
      "INVALID_STATE",
      "Je n’arrive pas à demander le code à WhatsApp. Réessayez dans un instant.",
    );
    try {
      let session = await creerSession(channelId);
      if (session.status === "WORKING") {
        throw new DomainError("CONFLICT", "WhatsApp est déjà relié.");
      }
      await ouvrirLaLiaison(channelId, session.status);
      // La session met une à deux secondes à attendre une liaison.
      for (let i = 0; i < 30 && session.status !== "SCAN_QR_CODE"; i += 1) {
        await new Promise((r) => setTimeout(r, 500));
        session = (await lireSession(channelId)) ?? session;
      }
      if (session.status !== "SCAN_QR_CODE") throw INDISPONIBLE;
      const code = await demanderCodeDAppairage(channelId, numero);
      if (!code) throw INDISPONIBLE;
      return { code };
    } catch (err) {
      if (err instanceof DomainError) throw err;
      // Jamais le numéro ni le code au journal.
      console.error(
        "[waha] code d'appairage non obtenu",
        err instanceof EchecWaha ? err.message : "erreur inattendue",
      );
      throw INDISPONIBLE;
    }
  },

  async etatDeLaLiaison(channelId) {
    try {
      const etat = (await lireSession(channelId))?.status ?? null;
      if (etat === "SCAN_QR_CODE" || etat === "STARTING") return "attente";
      // Reliée, vue du serveur — son webhook est peut-être encore en chemin.
      if (etat === "WORKING") return "reliee";
      if (etat?.startsWith("PASSKEY")) return "cle-d-acces";
      if (etat === "FAILED") return "echec";
      return null;
    } catch {
      return null;
    }
  },

  async etatDuCompte(session) {
    try {
      const lue = await lireSession(session);
      // Une session que le serveur ne connaît plus : à reconnecter.
      return lue ? statutDepuisWaha(lue.status) : "error";
    } catch (err) {
      // Le serveur ne répond pas : on ne sait rien, on garde ce qu'on savait.
      if (err instanceof EchecWaha) return null;
      throw err;
    }
  },

  // La session porte le nom du canal, reliée ou non : préparée puis
  // abandonnée, elle se retire aussi.
  async retirer({ channelId }) {
    try {
      return await retirerSession(channelId);
    } catch (err) {
      console.error("[waha] session non retirée", err);
      return false;
    }
  },

  joignable: () => serveurJoignable(),

  /**
   * Écrit dans un fil existant (M51.9). Un refus qui vient de la SESSION —
   * elle n'est plus reliée — le dit au domaine, qui marque la messagerie à
   * reconnecter ; tout autre échec est passager.
   */
  async ecrire({ externalAccountId, chatId, text }) {
    try {
      return {
        messageId: await ecrireDansLeFil({
          session: externalAccountId,
          chatId,
          text,
        }),
      };
    } catch (err) {
      console.error("[waha] échec d'envoi", err);
      const etat = await lireSession(externalAccountId)
        .then((s) => s?.status ?? "ABSENTE")
        .catch(() => null);
      throw etat !== null && etat !== "WORKING"
        ? new DomainError(
            "INVALID_STATE",
            "WhatsApp n'est plus relié à Relvo. À reconnecter depuis la fiche d'une activité.",
            // Marqueur pour que le domaine bascule le canal en « erreur ».
            { details: { channelUnhealthy: true } },
          )
        : new DomainError(
            "INVALID_STATE",
            "L'envoi WhatsApp a échoué. Réessaie dans un instant.",
          );
    }
  },

  /** Un groupe se reconnaît à son identifiant ; son nom se demande (M51.7). */
  async decrireLeFil(compte, chatId) {
    if (!chatId.endsWith("@g.us")) return { name: null, isGroup: false };
    return {
      name: await nomDuGroupe(sessionDe(compte), chatId),
      isGroup: true,
    };
  },

  /**
   * Les membres d'un groupe, tels que l'annuaire les note (M51.7) — avec
   * « c'est moi » pour le compte relié. Une conversation avec une personne
   * n'en a pas : celui qui écrit est dans son message.
   */
  async participants(compte, chatId) {
    if (!chatId.endsWith("@g.us")) return [];
    const session = sessionDe(compte);
    const [membres, lue] = await Promise.all([
      membresDuGroupe(session, chatId),
      lireSession(session),
    ]);
    const moi = identiteDuCompte(lue?.me)[0]?.internalId ?? null;
    return membres
      .filter((m) => m.id)
      .map((m) => ({
        internalId: m.id,
        phone: numeroDe(m.pn),
        isSelf: moi !== null && m.id === moi,
      }));
  },

  /**
   * Les messages d'un fil depuis une date (M25.10, M51.18) — le texte seul,
   * comme chez l'agrégateur. Le serveur range la conversation d'une personne
   * sous son identifiant masqué, Relvo sous son numéro : on demande d'abord
   * lequel. Tout tient en une page ; il n'y a pas de suite à demander.
   */
  async relireLeFil(compte, fil, { after, cursor }) {
    if (cursor) return { items: [], cursor: null };
    const session = sessionDe(compte);
    const chat = fil.groupe
      ? fil.chatId
      : ((await masqueDuNumero(session, fil.chatId).catch(() => null)) ??
        fil.chatId);
    const lus = await listerMessages<WahaMessagePayload>(session, {
      depuis: after,
      chat,
      limit: 100,
      offset: 0,
    });
    // Du plus récent au plus ancien : c'est l'ordre que le contrat promet.
    lus.sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));
    // Le numéro de l'interlocuteur est connu : c'est celui du fil.
    const numeros = new Map<string, string>();
    const numeroDuFil = numeroDe(fil.chatId);
    return {
      cursor: null,
      items: lus.map((payload): MessageRelu => {
        const masque = numeroManquant(payload);
        if (masque && numeroDuFil && !fil.groupe) {
          numeros.set(masque, numeroDuFil);
        }
        const m = messageDepuisWaha(payload, fil, numeros);
        if (m.sens === "laisse") return { sens: "laisse", motif: "evenement" };
        if (m.sens === "envoye") {
          return m.sortant?.content
            ? { sens: "envoye", sortant: m.sortant }
            : { sens: "laisse", motif: "sans-texte" };
        }
        if (!m.entrant.content) return { sens: "laisse", motif: "sans-texte" };
        if (!m.entrant.senderRaw) {
          return { sens: "laisse", motif: "sans-expediteur" };
        }
        return { sens: "recu", entrant: m.entrant };
      }),
    };
  },

  /** La pièce d'un message, demandée au serveur (M51.8). Un message n'en porte qu'une. */
  lireUnePiece(compte, { externalMessageId }) {
    return lirePieceDuMessage(sessionDe(compte), externalMessageId);
  },

  estIntrouvable: (error) => error instanceof EchecWaha && error.status === 404,

  // Le message dit toujours ce qu'il cite (`replyTo`) : la réception n'a
  // jamais à le demander.
  messageCite: async () => null,
};
