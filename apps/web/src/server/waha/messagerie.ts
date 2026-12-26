import { DomainError } from "@relvo/db";
import type {
  CompteDeMessagerie,
  FournisseurMessagerie,
} from "@/server/messagerie/types";
import {
  EchecWaha,
  creerSession,
  ecrireDansLeFil,
  lirePieceDuMessage,
  lireSession,
  membresDuGroupe,
  nomDuGroupe,
  retirerSession,
} from "./client";
import { identiteDuCompte, numeroDe } from "./map";
import { statutDepuisWaha } from "./statut";

// LE SERVEUR WHATSAPP DE L'ORGANISATION, derrière le contrat de la messagerie
// (M51.5 à M51.9). Il arrive item par item : ce qu'il ne sait pas encore
// faire, il le dit — relire un fil (M51.18) ; la liaison par code se demande
// par le parcours (M51.11).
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

function pasEncore(quoi: string, item: string): never {
  throw new Error(`[waha] ${quoi} : pas encore construit (${item}).`);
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

  relireLeFil: () => pasEncore("relire un fil", "M51.18"),

  /** La pièce d'un message, demandée au serveur (M51.8). Un message n'en porte qu'une. */
  lireUnePiece(compte, { externalMessageId }) {
    return lirePieceDuMessage(sessionDe(compte), externalMessageId);
  },

  estIntrouvable: (error) => error instanceof EchecWaha && error.status === 404,

  // Le message dit toujours ce qu'il cite (`replyTo`) : la réception n'a
  // jamais à le demander.
  messageCite: async () => null,
};
