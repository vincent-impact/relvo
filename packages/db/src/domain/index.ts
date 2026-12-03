// Couche domaine partagée web ↔ worker (M3). Fonctions CRUD tenant-aware,
// conventions (erreurs, résultats, pagination, journal) et agrégations. Chaque
// fonction prend un client tenant (`TenantDb`) déjà scellé sur un account_id.

export * from "./errors";
export * from "./storage-port";
export * from "./email-port";
export * from "./whatsapp-port";
export * from "./file-deletions";
export * from "./result";
export * from "./pagination";
export * from "./helpers";
export * from "./temps";
export * from "./events";
export * from "./reference";

export * from "./folders";
export * from "./knowledge";
export * from "./contacts";
export * from "./channels";
export * from "./conversations";
export * from "./fiche-conversation";
export * from "./identite-email";
export * from "./reprise";
export * from "./reprise-passage";
export * from "./subjects";
export * from "./subject-conversations";
export * from "./messages";
export * from "./reception";
export * from "./annuaire-messagerie";
export * from "./lecture-groupes";
export * from "./deduplication";
export * from "./mesure-stockage";
export * from "./nettoyage";
export * from "./tasks";
export * from "./attachments";
export * from "./actions";
export * from "./queries";
export * from "./triage";
export * from "./structuration";
export * from "./relecture";
export * from "./lecture";
export * from "./lecture-ecriture";
export * from "./brouillon";
export * from "./reply-match";
export * from "./decisions";
export * from "./accounts";
export * from "./catchup";
export * from "./prise-en-main";
export * from "./brief";
export * from "./echange";
export * from "./questions";
export * from "./echanges-relvo";
export * from "./releve-ignorees";
export * from "./migration-gmail";
export * from "./notifications";
export * from "./admin";
export * from "./dictee";
