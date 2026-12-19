// « RELIER WHATSAPP » (M46.7, planches `B-WhatsApp-*`) — ce que le parcours
// décide sans écran, tenu par `test/parcours-whatsapp.test.ts`.
//
// WhatsApp se relie PAR UN CODE, pas par un QR code : sur un téléphone, on ne
// scanne pas son propre écran. Le numéro et le code se donnent sur la page de
// l'agrégateur, réglée sur le code seul (`ecarts`, « WhatsApp se relie par un
// code, sur la page de l'agrégateur ») : le parcours EXPLIQUE — ce qui va se
// passer, où le code se saisit dans WhatsApp —, y envoie, et dit au retour
// que c'est relié.

export const ECRANS_DE_WHATSAPP = ["presentation", "code", "relie"] as const;
export type EcranDeWhatsApp = (typeof ECRANS_DE_WHATSAPP)[number];

export function rangDeLEcranWhatsApp(ecran: EcranDeWhatsApp): number {
  return ECRANS_DE_WHATSAPP.indexOf(ecran);
}

export const MOTS_DE_WHATSAPP = {
  presentation: {
    titre: "Relions WhatsApp.",
    texte:
      "Vous donnez votre numéro sur la page suivante : elle vous donne un code à saisir dans WhatsApp.",
    avertissement:
      "Je me relie comme WhatsApp Web, par les appareils connectés. Un usage intensif peut amener WhatsApp à bloquer un numéro : c’est rare, mais à savoir.",
    action: "Continuer",
  },
  code: {
    titre: "Le code se saisit dans WhatsApp.",
    texte: "Trois gestes, sur ce téléphone. Retenez-les avant de partir.",
    /** Où saisir le code : l'écran de WhatsApp, puis ce qu'on y touche. */
    gestes: [
      { ou: "Le menu de WhatsApp", quoi: "Appareils connectés" },
      { ou: "Appareils connectés", quoi: "Connecter un appareil" },
      { ou: "La saisie du code", quoi: "Par numéro, puis le code" },
    ],
    partir: "Recevoir mon code",
    /** WhatsApp est déjà relié : on relit le parcours, on ne repart pas. */
    dejaRelie: "Continuer",
  },
  echec: {
    titre: "Ce n’est pas fait.",
    cadre: "WhatsApp n’est pas relié",
    message:
      "Le code n’a pas été saisi à temps, ou la page a été fermée. Demandez-en un autre.",
    reessayer: "Recevoir un autre code",
  },
  relie: {
    titre: "WhatsApp est relié.",
    points: [
      "Je lis vos conversations et vos groupes.",
      "Je range chacune dans la bonne activité, et je vous demande en cas de doute.",
      "Vos réponses partent de votre numéro, après votre accord.",
    ],
    accueil: "Aller à l’accueil",
    plusTard: "Plus tard",
  },
} as const;

/** Ce que le compte garde avant de partir chez l'agrégateur. */
export type BrouillonDeWhatsApp = {
  /** L'activité d'où le parcours est lancé. */
  activite: string | null;
  /** Où ramène la croix. */
  retour: string | null;
};

export const BROUILLON_DE_WHATSAPP_VIDE: BrouillonDeWhatsApp = {
  activite: null,
  retour: null,
};

const texte = (v: unknown) => (typeof v === "string" && v ? v : null);

/** Le brouillon tel que la base le rend : on n'en garde que ce qu'on connaît. */
export function lireLeBrouillonDeWhatsApp(brut: unknown): BrouillonDeWhatsApp {
  if (!brut || typeof brut !== "object") return BROUILLON_DE_WHATSAPP_VIDE;
  const b = brut as Record<string, unknown>;
  return { activite: texte(b.activite), retour: texte(b.retour) };
}

/**
 * OÙ L'ON REPREND. De retour de l'agrégateur, connecté : « WhatsApp est
 * relié » — même si la confirmation de l'agrégateur n'est pas encore arrivée,
 * il ne ramène là qu'après un code accepté. Revenu en échec, ou parti sans
 * finir : l'écran d'où l'on part. Déjà relié et joué jusqu'au bout : le
 * dernier écran ; sinon le parcours se relit depuis où on l'avait laissé.
 */
export function repriseDeWhatsApp(e: {
  etape: number;
  relie: boolean;
  /** L'adresse dit qu'on revient de l'agrégateur, connecté. */
  connecte: boolean;
}): number {
  const fin = rangDeLEcranWhatsApp("relie");
  if (e.connecte) return fin;
  if (e.relie && e.etape >= fin) return fin;
  const etape = Number.isInteger(e.etape) ? e.etape : 0;
  return Math.min(Math.max(etape, 0), rangDeLEcranWhatsApp("code"));
}
