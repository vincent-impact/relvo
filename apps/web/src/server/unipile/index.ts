import "server-only";

// Point d'entrée du module Unipile (M5/M6) : le client et ses types. Les
// contrats que l'agrégateur implémente sont à côté — `./fournisseur.ts` pour
// le courrier, `./messagerie.ts` pour WhatsApp — et l'application y arrive par
// les deux frontières (`server/courrier/`, `server/messagerie/`).
// La garde `server-only` est posée ICI, comme sur `server/ia` : les modules
// (`client`, `attachments`) restent importables par un script en ligne de
// commande (`pj:rattraper`), l'application passe par l'index.

export * from "./client";
export * from "./signature";
export * from "./status";
export * from "./types";
export { toInboundEmail } from "./map";
