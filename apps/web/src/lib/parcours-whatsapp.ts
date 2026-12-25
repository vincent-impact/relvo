// « RELIER WHATSAPP » (M46.7) — ce que le parcours décide sans écran, tenu par
// `test/parcours-whatsapp.test.ts`.
//
// COPIÉ SUR « RELIER UNE BOÎTE E-MAIL » : ses trois étapes, dessinées ; puis
// l'annonce qu'il va MONTRER les écrans avant d'y aller (`tutoriel`) ; puis
// quatre captures, le geste désigné sur chacune — la page du code, WhatsApp,
// la saisie, et le retour ; le dernier part chez l'agrégateur.
//
// WhatsApp se relie PAR UN CODE, pas par un QR code : sur un téléphone, on ne
// scanne pas son propre écran. Le numéro et le code se donnent sur la page de
// l'agrégateur, réglée sur le code seul (`ecarts`, « WhatsApp se relie par un
// code, sur la page de l'agrégateur ») : le parcours MONTRE, y envoie, et
// constate lui-même que c'est relié.

export const ECRANS_DE_WHATSAPP = [
  "presentation",
  "tutoriel",
  "numero",
  "appareils",
  "code",
  "revenir",
  "relie",
] as const;
export type EcranDeWhatsApp = (typeof ECRANS_DE_WHATSAPP)[number];

export function rangDeLEcranWhatsApp(ecran: EcranDeWhatsApp): number {
  return ECRANS_DE_WHATSAPP.indexOf(ecran);
}

/** L'écran d'où l'on part chez l'agrégateur : la dernière capture. */
export const DEPART_DE_WHATSAPP: EcranDeWhatsApp = "revenir";

/**
 * Les quatre captures : de vrais écrans — la page du code, puis WhatsApp —,
 * découpés et montés, le geste désigné dessus. Deux gestes sur les trois
 * premières, numérotés : la manœuvre tient en quatre écrans.
 */
export const CAPTURES_DE_WHATSAPP: Record<
  "numero" | "appareils" | "code" | "revenir",
  { image: string; dit: string; titre: string; texte: string }
> = {
  numero: {
    image: "/parcours/whatsapp-1.png",
    dit: "Capture de la page du code : le champ du numéro est désigné, puis le code, à copier",
    titre: "Donnez votre numéro, puis copiez le code.",
    texte:
      "La page est en anglais. Votre numéro s’écrit avec +33, sans le premier 0. Puis un appui long sur le code le copie.",
  },
  appareils: {
    image: "/parcours/whatsapp-2.png",
    dit: "Capture de WhatsApp : la ligne « Appareils connectés » est désignée, puis le bouton « Connecter un appareil »",
    titre: "Dans WhatsApp, ouvrez les appareils connectés.",
    texte:
      "Sur iPhone, l’onglet « Vous » ; sur Android, le menu à trois points. Puis « Connecter un appareil ».",
  },
  code: {
    image: "/parcours/whatsapp-3.png",
    dit: "Capture de WhatsApp : le lien « Connecter plutôt avec un numéro de téléphone » est désigné, puis les cases où le code se saisit",
    titre: "Pas le QR code : le lien du bas.",
    texte:
      "WhatsApp ouvre l’appareil photo. Touchez « Connecter plutôt avec un numéro de téléphone », puis collez le code.",
  },
  revenir: {
    image: "/parcours/whatsapp-4.png",
    dit: "Capture de la page du code, qui affiche « Connection failed » : sa croix, en haut à gauche, est désignée",
    titre: "Puis revenez ici.",
    texte:
      "La page du code peut afficher une erreur alors que tout s’est bien passé. Fermez-la : c’est moi qui vous dis quand c’est relié.",
  },
};

export const MOTS_DE_WHATSAPP = {
  presentation: {
    titre: "Relions WhatsApp.",
    texte: "Il n’y a que trois étapes.",
    /** Les trois étapes, une vignette dessinée chacune (`dessins/whatsapp.ts`). */
    etapes: [
      "Nous allons connecter ensemble votre WhatsApp à mes services.",
      "Vous recevez un code, à saisir dans WhatsApp.",
      "Je lis vos conversations et vos groupes, et je les range.",
    ],
    avertissement:
      "Je me relie comme WhatsApp Web, par les appareils connectés. Un usage intensif peut amener WhatsApp à bloquer un numéro : c’est rare, mais à savoir.",
  },
  /**
   * AVANT LES CAPTURES : Relvo dit qu'il va montrer les écrans, un à un, avant
   * qu'on y aille — c'est ce qui fait accepter d'en voir quatre.
   */
  tutoriel: {
    titre: "Avant de nous lancer dans la connexion.",
    texte:
      "Je vais vous montrer les écrans que vous allez voir : la page du code, puis WhatsApp.",
  },
  partir: "Recevoir mon code",
  echec: {
    titre: "Ce n’est pas fait.",
    cadre: "WhatsApp n’est pas relié",
    message:
      "Le code n’a pas été saisi à temps, ou la page a été fermée. Demandez-en un autre.",
    reessayer: "Recevoir un autre code",
    revoir: "Revoir les captures",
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
 * finir : l'écran d'où l'on part. RELIÉ, et arrêté sur l'écran d'où l'on
 * part : le dernier écran — la page de l'agrégateur peut dire « échec » alors
 * que le code est passé, et ne ramener nulle part ; c'est le compte qui fait
 * foi (`PITFALLS.md` #97). Relié avant d'y arriver, le parcours se relit.
 */
export function repriseDeWhatsApp(e: {
  etape: number;
  relie: boolean;
  /** L'adresse dit qu'on revient de l'agrégateur, connecté. */
  connecte: boolean;
}): number {
  const fin = rangDeLEcranWhatsApp("relie");
  if (e.connecte) return fin;
  const depart = rangDeLEcranWhatsApp(DEPART_DE_WHATSAPP);
  if (e.relie && e.etape >= depart) return fin;
  const etape = Number.isInteger(e.etape) ? e.etape : 0;
  return Math.min(Math.max(etape, 0), depart);
}
