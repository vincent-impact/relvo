import { ACTIVITES } from "@/lib/activites";
import { ficheDeLActivite } from "@/lib/construction";
import { BOITE, WHATSAPP, adresseDuParcours } from "@/lib/parcours";

// La PAGE DE RETOUR d'une connexion de boîte (M5, M13.2, M24.2) : d'où
// l'utilisateur est parti vers le fournisseur — la fiche d'une activité
// (M45.3 : la boîte qu'on y relie la sert), ou l'échange avec Relvo quand
// c'est une question de Relvo qui rouvre Google (la migration d'une boîte), le
// parcours « Relier une boîte e-mail » (M46.5) ou « Relier WhatsApp » (M46.7),
// qui reprend où il en était ; la
// page Activités quand on ne sait plus d'où il venait — et ce
// qu'on lui dit en revenant : `connected=1` (la page se
// rafraîchit jusqu'à voir la lecture), ou `erreur=<motif>` (la page le dit).
// Le même vocabulaire pour l'agrégateur et pour le relais Gmail.

const DEPUIS_UNE_ACTIVITE = "activite:";

export type RetourConnexion =
  | "activites"
  | "relvo"
  | "parcours"
  | "parcours-whatsapp"
  | `${typeof DEPUIS_UNE_ACTIVITE}${string}`;

const RETOURS = {
  activites: ACTIVITES,
  relvo: "/relvo?from=%2F",
  parcours: adresseDuParcours(BOITE.cle),
  "parcours-whatsapp": adresseDuParcours(WHATSAPP.cle),
} as const;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Le retour vers la fiche d'une activité : la boîte qu'on relie de là la sert. */
export function retourVersLActivite(activityId: string): RetourConnexion {
  return `${DEPUIS_UNE_ACTIVITE}${activityId}`;
}

/** L'activité d'où l'on est parti — `null` pour les autres pages de retour. */
export function activiteDuRetour(retour: RetourConnexion): string | null {
  return retour.startsWith(DEPUIS_UNE_ACTIVITE)
    ? retour.slice(DEPUIS_UNE_ACTIVITE.length)
    : null;
}

/** Une page de retour que l'on connaît — ce qui arrive du navigateur se vérifie. */
export function estUnRetour(v: unknown): v is RetourConnexion {
  if (typeof v === "string" && Object.hasOwn(RETOURS, v)) return true;
  return (
    typeof v === "string" &&
    v.startsWith(DEPUIS_UNE_ACTIVITE) &&
    UUID.test(v.slice(DEPUIS_UNE_ACTIVITE.length))
  );
}

/** Les motifs d'un retour en échec, tels que la page les dit. */
export const MOTIFS_DE_RETOUR = {
  refus: "Vous n’avez pas autorisé Relvo : la boîte n’est pas reliée.",
  perimetres:
    "Relvo a besoin de lire la boîte et d’y répondre : cochez les deux autorisations proposées par Google.",
  "deja-reliee": "Cette boîte est déjà reliée à Relvo.",
  "autre-boite":
    "Ce n’est pas la même boîte : reconnectez celle de cette messagerie, ou reliez l’autre à part.",
  google: "Google n’a pas répondu. Réessayez dans un instant.",
  perdu: "La connexion a expiré en route. Recommencez depuis le bouton.",
  fournisseur: "La connexion de la boîte a échoué.",
} as const;
export type MotifDeRetour = keyof typeof MOTIFS_DE_RETOUR;

export function estUnMotifDeRetour(v: unknown): v is MotifDeRetour {
  return typeof v === "string" && v in MOTIFS_DE_RETOUR;
}

export function pageDeRetour(
  retour: RetourConnexion,
  resultat: { connected: true } | { erreur: MotifDeRetour },
): string {
  const activite = activiteDuRetour(retour);
  const page = activite
    ? ficheDeLActivite(activite)
    : RETOURS[retour as keyof typeof RETOURS];
  const sep = page.includes("?") ? "&" : "?";
  return "connected" in resultat
    ? `${page}${sep}connected=1`
    : `${page}${sep}erreur=${resultat.erreur}`;
}
