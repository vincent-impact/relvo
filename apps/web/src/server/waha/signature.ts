import { createHmac, timingSafeEqual } from "node:crypto";

// LA SIGNATURE DES WEBHOOKS DU SERVEUR WHATSAPP (M51.6). Chaque webhook porte
// `X-Webhook-Hmac` : le HMAC SHA-512 du corps BRUT, en hexadécimal, sous la
// clé que le serveur et l'application partagent. Elle se vérifie AVANT de lire
// le corps : une requête non signée ne touche ni le JSON, ni la base.
//
// Aucune tolérance, pas même en développement : sans clé réglée, tout est
// refusé — ce webhook donne accès aux messages de tous les comptes.

export const WAHA_HMAC_HEADER = "x-webhook-hmac";

export function signatureValide(
  corpsBrut: string,
  signature: string | null | undefined,
): boolean {
  const cle = process.env.WAHA_WEBHOOK_HMAC_KEY?.trim();
  if (!cle || !signature) return false;
  const attendue = Buffer.from(
    createHmac("sha512", cle).update(corpsBrut, "utf8").digest("hex"),
  );
  const recue = Buffer.from(signature.trim().toLowerCase());
  return recue.length === attendue.length && timingSafeEqual(recue, attendue);
}
