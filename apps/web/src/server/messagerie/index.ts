import "server-only";

// Point d'entrée de la frontière de la messagerie (M51.4) : le contrat, le
// choix du fournisseur, l'envoi et la réception. La garde `server-only` est
// posée ICI, comme sur `server/courrier` : les modules restent importables
// par un script en ligne de commande, l'application passe par l'index.

export * from "./types";
export {
  fournisseurDesNouvelles,
  fournisseurDeMessagerie,
  porteLaMessagerie,
} from "./fournisseur";
export {
  annuaireDeFils,
  messagerieDuCanal,
  type MessagerieDuCanal,
} from "./compte";
export { messagerieSender } from "./envoi";
export {
  recevoirMessagerie,
  reponseDuWebhook,
  type BilanDeMessagerie,
  type MotifDeRefus,
} from "./reception";
