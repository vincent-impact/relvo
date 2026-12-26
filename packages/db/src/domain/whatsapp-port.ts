import type { ChannelProvider } from "./channels";

// Port d'envoi WhatsApp vu par le domaine (M6.5).
//
// Même principe que `email-port.ts` : le domaine ne dépend PAS du fournisseur ;
// il déclare le contrat minimal dont il a besoin, et le typage structurel fait
// qu'un adaptateur concret le satisfait sans rien importer.
//
// Différence avec l'email : WhatsApp répond DANS un fil existant, désigné par le
// `chatId` — l'identifiant du fil tel que le fournisseur du canal le nomme,
// gardé en `externalThreadId` à la réception. Comme pour l'e-mail, le domaine
// dit PAR QUEL fournisseur et depuis quel compte le message part (M51.4) :
// l'adaptateur de l'application choisit l'implémentation.

export type OutboundWhatsApp = {
  /** Le fournisseur derrière le canal : c'est lui qui écrit. */
  provider: ChannelProvider;
  /** Le compte chez ce fournisseur (`ChannelConfig.externalAccountId`). */
  externalAccountId: string;
  chatId: string;
  text: string;
};

export type WhatsAppSenderPort = {
  sendMessage(input: OutboundWhatsApp): Promise<{ messageId: string | null }>;
};

/**
 * Identité d'un fil WhatsApp telle que le domaine sait la lire (M6bis.7) : le
 * NOM du fil (le nom du groupe, absent du webhook) et son TYPE, celui-ci faisant
 * autorité — l'API expose un `Chat.type` explicite (0 = SINGLE, 1 = GROUP,
 * 2 = CHANNEL), là où le `is_group` du webhook n'a jamais été confirmé contre un
 * vrai payload.
 */
export type WhatsAppChatIdentity = {
  name: string | null;
  isGroup: boolean;
};

/**
 * Port de CONSULTATION d'un fil, pendant lecture du port d'envoi. Le domaine
 * déclare le contrat, la frontière de la messagerie de l'application
 * (`apps/web/src/server/messagerie`) le fournit pour le canal du message —
 * `packages/db` ignore jusqu'au nom des fournisseurs.
 *
 * Contrat BEST-EFFORT, et c'est structurel : `null` (ou une exception) signifie
 * seulement « je n'ai pas su lire ce fil ». L'ingestion doit se poursuivre.
 * Perdre un nom de groupe est un désagrément, perdre le message serait une faute.
 */
export type WhatsAppChatDirectoryPort = {
  getChatIdentity(chatId: string): Promise<WhatsAppChatIdentity | null>;
};
