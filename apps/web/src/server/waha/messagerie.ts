import type { FournisseurMessagerie } from "@/server/messagerie/types";
import { EchecWaha, creerSession, lireSession, retirerSession } from "./client";
import { statutDepuisWaha } from "./statut";

// LE SERVEUR WHATSAPP DE L'ORGANISATION, derrière le contrat de la messagerie
// (M51.5). Il arrive item par item : ce qu'il ne sait pas encore faire, il le
// dit — l'écriture (M51.9), les fils et leurs participants (M51.7), les
// pièces (M51.8), la liaison par code (M51.11).
//
// Chez lui, le compte d'une messagerie est sa SESSION, nommée d'après le
// canal : `ChannelConfig.externalAccountId` garde ce nom une fois reliée.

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

  ecrire: () => pasEncore("écrire dans un fil", "M51.9"),
  decrireLeFil: () => pasEncore("nommer un fil", "M51.7"),
  participants: () => pasEncore("lister les participants", "M51.7"),
  relireLeFil: () => pasEncore("relire un fil", "M51.18"),
  lireUnePiece: () => pasEncore("lire une pièce", "M51.8"),
  estIntrouvable: (error) => error instanceof EchecWaha && error.status === 404,
  messageCite: () => pasEncore("dire le message cité", "M51.7"),
};
