// Ce que le serveur WhatsApp envoie (M51.6) — les formes VUES à l'essai du
// 2026-12-26 (`backlog/etudes/whatsapp-serveur-a-nous/exemples/`), moteur
// GOWS. Volontairement tolérant : tout est optionnel sauf l'événement, et on
// ne décrit que ce que Relvo lit. Ce qui sert vient presque toujours de
// `_data`, la matière propre au moteur.

/** Le compte relié, tel que chaque webhook le rappelle. */
export type WahaMe = {
  /** Son numéro : `<chiffres>@c.us`. */
  id?: string | null;
  /** Son identifiant masqué : `<chiffres>@lid`. */
  lid?: string | null;
  pushName?: string | null;
};

/** Ce que WhatsApp dit d'un message, hors de son contenu. */
export type WahaInfo = {
  Chat?: string | null;
  /** L'auteur — un identifiant masqué, le plus souvent. */
  Sender?: string | null;
  /** Le NUMÉRO de l'auteur, quand le message le porte : `<chiffres>@s.whatsapp.net`. */
  SenderAlt?: string | null;
  /** Fil direct, message du compte : le numéro de l'interlocuteur. */
  RecipientAlt?: string | null;
  IsFromMe?: boolean | null;
  IsGroup?: boolean | null;
  /** L'identifiant WhatsApp du message. */
  ID?: string | null;
  /** `text`, `media`, `reaction`… */
  Type?: string | null;
  MediaType?: string | null;
  PushName?: string | null;
};

type WahaMedia = {
  mimetype?: string | null;
  fileLength?: number | string | null;
  /** La vignette que WhatsApp joint : un JPEG en base64. */
  JPEGThumbnail?: string | null;
  fileName?: string | null;
  /** Un vocal, pas un fichier son. */
  PTT?: boolean | null;
  /** Une vidéo qui se joue en boucle : un GIF. */
  gifPlayback?: boolean | null;
};

/** Le contenu brut d'un message : une seule de ces clés, selon ce qu'il est. */
export type WahaMessageBrut = {
  conversation?: string | null;
  extendedTextMessage?: { text?: string | null } | null;
  imageMessage?: WahaMedia | null;
  videoMessage?: WahaMedia | null;
  audioMessage?: WahaMedia | null;
  documentMessage?: WahaMedia | null;
  documentWithCaptionMessage?: {
    message?: { documentMessage?: WahaMedia | null } | null;
  } | null;
  stickerMessage?: WahaMedia | null;
  /** La version haute définition d'une photo déjà reçue. */
  associatedChildMessage?: unknown;
  reactionMessage?: unknown;
  protocolMessage?: unknown;
};

export type WahaReplyTo = {
  /** L'identifiant WhatsApp du message cité. */
  id?: string | null;
  participant?: string | null;
  body?: string | null;
};

export type WahaMessagePayload = {
  id?: string | null;
  /** En secondes. */
  timestamp?: number | null;
  /** Le fil : `…@lid` ou `…@c.us` (une personne), `…@g.us` (un groupe). */
  from?: string | null;
  fromMe?: boolean | null;
  /** `app` : écrit depuis un téléphone ; `api` : envoyé par le serveur. */
  source?: string | null;
  participant?: string | null;
  body?: string | null;
  hasMedia?: boolean | null;
  media?: { mimetype?: string | null; filename?: string | null } | null;
  replyTo?: WahaReplyTo | null;
  _data?: {
    Info?: WahaInfo | null;
    Message?: WahaMessageBrut | null;
    IsViewOnce?: boolean | null;
    IsEdit?: boolean | null;
  } | null;
};

export type WahaSessionStatusPayload = {
  status?: string | null;
  data?: unknown;
};

/** L'enveloppe commune à tous les webhooks. */
export type WahaWebhook = {
  event: string;
  /** Le nom de la session — chez Relvo, l'identifiant du canal. */
  session?: string | null;
  me?: WahaMe | null;
  payload?: unknown;
};

export function estUnWebhookWaha(p: unknown): p is WahaWebhook {
  return (
    typeof p === "object" &&
    p !== null &&
    typeof (p as { event?: unknown }).event === "string"
  );
}
