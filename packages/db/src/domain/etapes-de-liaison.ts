// LES ÉTAPES D'UNE MESSAGERIE À RELIER À NOUVEAU — une boîte à passer au
// relais Gmail (M24.9), un WhatsApp à passer au serveur de l'organisation
// (M51.15). L'étape d'une telle question porte l'identifiant du canal.
//
// ⚠️ FICHIER PUR, SANS AUCUN IMPORT, et il doit le rester : le retrait d'un
// canal (`channels.ts`) le lit, et `channels.ts` est chargé tel quel par des
// tests de l'application qui doublent le reste du domaine — une dépendance de
// plus les fige (`PITFALLS.md` #100).

export const ETAPE_MIGRATION_GMAIL = "migration-gmail";
export const ETAPE_PASSAGE_WHATSAPP = "passage-whatsapp";

export function etapeDeMigration(channelId: string): string {
  return `${ETAPE_MIGRATION_GMAIL}/${channelId}`;
}

/** Le canal que vise une étape de migration ; null pour toute autre étape. */
export function canalDeLEtapeDeMigration(step: string | null): string | null {
  const prefixe = `${ETAPE_MIGRATION_GMAIL}/`;
  return step?.startsWith(prefixe) ? step.slice(prefixe.length) : null;
}

export function etapeDePassage(channelId: string): string {
  return `${ETAPE_PASSAGE_WHATSAPP}/${channelId}`;
}

/** Le canal que vise une étape de passage ; null pour toute autre étape. */
export function canalDeLEtapeDePassage(step: string | null): string | null {
  const prefixe = `${ETAPE_PASSAGE_WHATSAPP}/`;
  return step?.startsWith(prefixe) ? step.slice(prefixe.length) : null;
}

/**
 * Le canal qu'une question demande de RELIER À NOUVEAU — une boîte, ou
 * WhatsApp. Une telle question ne se répond ni ne s'écarte : seule la liaison
 * la ferme.
 */
export function canalARelier(step: string | null): string | null {
  return canalDeLEtapeDeMigration(step) ?? canalDeLEtapeDePassage(step);
}

/**
 * Les étapes des questions qui visent CE canal : il s'en va, elles n'ont plus
 * rien à attendre — et le dirigeant ne saurait ni y répondre ni les écarter.
 */
export function etapesQuiAttendentLeCanal(channelId: string): string[] {
  return [etapeDeMigration(channelId), etapeDePassage(channelId)];
}

/**
 * QUAND L'AGRÉGATEUR S'ARRÊTE — décidé par le dirigeant : le lundi 4 janvier
 * 2027, à l'heure de Paris. Ce qu'il sert encore ce jour-là ne lit plus rien.
 * Les questions qui proposent de relier à nouveau, et les écrans, le disent.
 * À retirer avec le code de l'agrégateur (M51.17).
 */
export const FIN_DE_L_AGREGATEUR = new Date("2027-01-03T23:00:00.000Z");

/** « le lundi 4 janvier » — la date, telle qu'une phrase la dit. */
export function jourDeLaFinDeLAgregateur(): string {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  }).format(FIN_DE_L_AGREGATEUR);
}
