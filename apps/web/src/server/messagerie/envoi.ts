import type { WhatsAppSenderPort } from "@relvo/db";
import { fournisseurDeMessagerie } from "./fournisseur";

// LE PORT D'ENVOI du domaine, implémenté par la frontière (M51.4) : le domaine
// dit par quel fournisseur et depuis quel compte le message part ; c'est ici
// que le fournisseur est choisi. `sendWhatsAppReply` ne connaît que ce port.

export const messagerieSender: WhatsAppSenderPort = {
  sendMessage: async (message) =>
    (await fournisseurDeMessagerie(message.provider)).ecrire(message),
};
