// LES RÈGLES DE LA DICTÉE côté appareil (M22.2, M22.3) — pures, tenues par
// `test/ia-dictee.test.ts`. Le geste : on MAINTIENT le micro pour parler, on
// RELÂCHE pour envoyer — la transcription part à Relvo comme un message, sans
// relecture (revu avec le dirigeant après le premier essai). Les phrases sont
// celles tranchées ; celles que la route envoie (assistant coupé, inférence
// absente) arrivent toutes faites et passent telles quelles. Rien de
// technique ne traverse : ni code, ni trace.

export const PHRASES_DICTEE = {
  /** Le fournisseur n'a rien compris, ou le texte est vide. */
  incompris: "Je n'ai pas compris. Réessayez.",
  /** `getUserMedia` refusé. */
  permission:
    "Relvo n'a pas accès au micro. Autorisez-le dans les réglages de votre téléphone.",
  /** Le bouton a été relâché avant la durée minimale : on explique le geste. */
  maintenir: "Maintenez le micro pour parler, relâchez pour envoyer.",
  /** Au-delà de la durée ou de la taille maximale (l'appareil s'arrête avant ; la route le redit). */
  tropLong: "La dictée est trop longue. Réessayez en une minute au plus.",
  /** Le réseau. */
  reseau: "Pas de réseau pour l'instant. Réessayez dès que vous êtes connecté.",
  /** Tant qu'on maintient le micro : toute la page écoute. */
  ecoute: "Je vous écoute",
  /** Le geste qui reste, pendant l'enregistrement. */
  enregistre: "Relâchez pour envoyer",
  /** Le micro relâché, le temps de la transcription. */
  transcrit: "Un instant…",
  ecrit: "J’écris ce que vous avez dit",
} as const;

/** Les dernières secondes d'une dictée se comptent : avant, la durée ne se montre pas. */
export const DICTEE_DECOMPTE_S = 10;

/**
 * Ce que l'écran d'écoute dit (M43.8, planche `R-Ecoute`) : « Je vous écoute »
 * et le geste qui reste, tant qu'on maintient ; près du bout, ce qu'il reste de
 * temps ; relâché, que Relvo écrit ce qu'il a entendu.
 */
export function motsDeLEcoute(
  etat: "enregistre" | "transcrit",
  dureeS: number,
  dureeMaxS: number,
): { titre: string; dessous: string } {
  if (etat === "transcrit") {
    return { titre: PHRASES_DICTEE.transcrit, dessous: PHRASES_DICTEE.ecrit };
  }
  const reste = Math.max(0, Math.ceil(dureeMaxS - dureeS));
  return {
    titre: PHRASES_DICTEE.ecoute,
    dessous:
      reste <= DICTEE_DECOMPTE_S
        ? `${PHRASES_DICTEE.enregistre} · encore ${reste} s`
        : PHRASES_DICTEE.enregistre,
  };
}

export type ErreurDictee =
  | "permission"
  | "trop-court"
  | "trop-long"
  | "reseau"
  | "incompris"
  /** La route a répondu par une phrase (assistant coupé, inférence absente). */
  | "serveur";

/** La phrase du composer pour une erreur de l'appareil ou de la route. */
export function phraseDictee(
  erreur: ErreurDictee,
  messageServeur?: string | null,
): string {
  switch (erreur) {
    case "permission":
      return PHRASES_DICTEE.permission;
    case "trop-court":
      return PHRASES_DICTEE.maintenir;
    case "trop-long":
      return PHRASES_DICTEE.tropLong;
    case "reseau":
      return PHRASES_DICTEE.reseau;
    case "serveur":
      return messageServeur?.trim() || PHRASES_DICTEE.incompris;
    default:
      return PHRASES_DICTEE.incompris;
  }
}

/**
 * Le type MIME que `MediaRecorder` acceptera, dans l'ordre où Relvo les
 * préfère (iOS ne donne que `audio/mp4`). Null : pas de dictée sur cet
 * appareil, le disque ne s'affiche pas — un bouton sans effet se retire.
 */
export function typeAudioSupporte(
  candidats: readonly string[],
  isTypeSupported: (type: string) => boolean,
): string | null {
  for (const t of candidats) {
    try {
      if (isTypeSupported(t)) return t;
    } catch {
      // Un navigateur sans `isTypeSupported` : on passe au suivant.
    }
  }
  return null;
}
