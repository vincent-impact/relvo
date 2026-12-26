import type { ChannelConfigStatus } from "@relvo/db";

// L'état d'une session WAHA, traduit dans le vocabulaire du domaine (M51.5).
// UNE seule table, lue par le webhook d'état et par la réconciliation d'une
// fiche — deux lectures de la même vérité ne doivent jamais diverger
// (PITFALLS #53). Vocabulaire lu dans la documentation du serveur et vu à
// l'essai : STOPPED · STARTING · SCAN_QR_CODE · WORKING · FAILED ·
// PASSKEY_REQUIRED · PASSKEY_CONFIRMATION_REQUIRED.
//
// Module PUR : l'énuméré n'est importé qu'en type.

/**
 * Un état de session → un statut du domaine, ou `null` quand il ne dit rien
 * de durable : on ne DEVINE pas un état.
 *
 *   · `WORKING` : reliée.
 *   · `FAILED` : WhatsApp a refusé la session — à reconnecter (ou bloquée :
 *     le motif le dit, M51.10).
 *   · `SCAN_QR_CODE`, les deux états de clé d'accès : la session attend une
 *     liaison. Pour un canal déjà relié, c'est « à reconnecter » ; pour un
 *     canal qu'on relie, c'est le parcours en route, et l'appelant le sait.
 *   · `STARTING`, `STOPPED` : un passage — le serveur redémarre, la session
 *     aussi. Rien à en conclure.
 */
export function statutDepuisWaha(
  etat: string | null | undefined,
): ChannelConfigStatus | null {
  switch ((etat ?? "").trim().toUpperCase()) {
    case "WORKING":
      return "connected";
    case "FAILED":
    case "SCAN_QR_CODE":
    case "PASSKEY_REQUIRED":
    case "PASSKEY_CONFIRMATION_REQUIRED":
      return "error";
    default:
      return null;
  }
}

/**
 * Un échec de session est-il un BLOCAGE du numéro par WhatsApp ? Le serveur
 * le dit par son motif (`data.reason.event: "TemporaryBan"`) et sa durée
 * (`Expire`, en nanosecondes ; zéro quand WhatsApp ne la donne pas). Rend
 * jusqu'à quand, ou `null` si ce n'est pas un blocage. Fonction PURE — lue
 * dans la documentation du serveur, jamais vue en vrai.
 */
export function blocageDepuisWaha(
  data: unknown,
  maintenant: Date,
): { jusqua: Date | null } | null {
  const motif = (data as { reason?: unknown } | null | undefined)?.reason;
  if (!motif || typeof motif !== "object") return null;
  if ((motif as { event?: unknown }).event !== "TemporaryBan") return null;
  const duree = Number((motif as { Expire?: unknown }).Expire);
  return {
    jusqua:
      Number.isFinite(duree) && duree > 0
        ? new Date(maintenant.getTime() + duree / 1_000_000)
        : null,
  };
}

/**
 * Un échec de session dit-il que WhatsApp REFUSE LA VERSION du serveur
 * (`data.reason.event: "ClientOutdated"`) ? Toutes les sessions tombent alors
 * à la fois, et aucun dirigeant n'y peut rien : c'est à l'administrateur de
 * monter la version (M51.13). Fonction PURE — lue dans la documentation du
 * serveur, jamais vue en vrai.
 */
export function versionRefusee(data: unknown): boolean {
  const motif = (data as { reason?: unknown } | null | undefined)?.reason;
  return (
    !!motif &&
    typeof motif === "object" &&
    (motif as { event?: unknown }).event === "ClientOutdated"
  );
}
