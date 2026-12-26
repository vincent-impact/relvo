import { JOUR_DE_LA_FIN_DE_L_AGREGATEUR } from "@/lib/agregateur";
import { type Parcours, WHATSAPP, adresseDuParcours } from "@/lib/parcours";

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

/** Ce que le compte garde du parcours, d'un écran à l'autre. */
export type BrouillonDeWhatsApp = {
  /** L'activité d'où le parcours est lancé. */
  activite: string | null;
  /** Où ramène la croix. */
  retour: string | null;
  /**
   * Quand un code a été demandé (M51.11), pour n'en donner que deux de suite.
   * ⚠️ Jamais le code lui-même : il s'affiche une fois et ne s'écrit nulle part.
   */
  codes?: readonly string[];
  /** Le WhatsApp qu'on relie à nouveau (M51.15), quand c'est un passage. */
  passage?: string | null;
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
  const codes = Array.isArray(b.codes)
    ? b.codes.filter((c): c is string => typeof c === "string")
    : [];
  return {
    activite: texte(b.activite),
    retour: texte(b.retour),
    ...(codes.length > 0 ? { codes } : {}),
    ...(texte(b.passage) ? { passage: texte(b.passage) } : {}),
  };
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

// ─────────────────────────────────────────────────────────────────────────────
// PAR UN CODE, DANS RELVO (M51.11) — quand WhatsApp est servi par le serveur de
// l'organisation. Il n'y a plus de page d'en face : le numéro se saisit ici, le
// code s'affiche ici, et l'écran passe de lui-même à « WhatsApp est relié ».
// AU PLUS COURT, à la demande du dirigeant après l'avoir joué sur son compte :
// TROIS écrans. On demande le code d'abord ; où le saisir se dit SOUS le code,
// avec une petite capture ; puis la fête. Plus d'écran qui annonce, plus de
// capture à part. Tant que l'agrégateur relie encore des messageries neuves,
// les deux parcours vivent côte à côte.

export const ECRANS_PAR_CODE = ["numero", "saisie", "relie"] as const;
export type EcranParCode = (typeof ECRANS_PAR_CODE)[number];

/**
 * Le parcours, à la taille de cette façon de relier : trois écrans, deux
 * gestes — demander le code, le saisir. Le dernier dit que c'est fait.
 */
export const PAR_CODE: Parcours = {
  ...WHATSAPP,
  ecrans: ECRANS_PAR_CODE.length,
  taille: "2 étapes",
};

export function rangParCode(ecran: EcranParCode): number {
  return ECRANS_PAR_CODE.indexOf(ecran);
}

/**
 * Où l'on reprend. Relié : le dernier écran. Sinon, au plus l'écran du
 * NUMÉRO : celui du code ne se reprend pas — le code ne s'écrit nulle part, il
 * faut le redemander.
 */
export function repriseParCode(e: { etape: number; relie: boolean }): number {
  if (e.relie) return rangParCode("relie");
  const etape = Number.isInteger(e.etape) ? e.etape : 0;
  return Math.min(Math.max(etape, 0), rangParCode("numero"));
}

/** Un code vaut ce temps-là : au-delà, la session ne l'attend plus. */
export const VIE_D_UN_CODE_MS = 150_000;
/** Deux codes de suite, pas un troisième : WhatsApp bloque un numéro après trop d'essais. */
export const CODES_DE_SUITE = 2;
/** Au bout de ce temps, les essais passés ne comptent plus. */
export const ATTENTE_APRES_DEUX_CODES_MS = 6 * 3_600_000;

/** Les demandes de code qui comptent encore, les plus anciennes d'abord. */
function demandesRecentes(codes: readonly string[] | undefined, now: Date) {
  return (codes ?? [])
    .map((c) => Date.parse(c))
    .filter(
      (t) =>
        Number.isFinite(t) && now.getTime() - t < ATTENTE_APRES_DEUX_CODES_MS,
    )
    .sort((a, b) => a - b);
}

/**
 * Peut-on demander un code ? Deux de suite au plus ; ensuite il faut attendre
 * — et on dit jusqu'à quand. `reste` : combien on peut encore en demander.
 */
export function codesPermis(
  codes: readonly string[] | undefined,
  now: Date,
): { permis: boolean; reste: number; reprise: Date | null } {
  const recentes = demandesRecentes(codes, now);
  const reste = Math.max(0, CODES_DE_SUITE - recentes.length);
  return {
    permis: reste > 0,
    reste,
    reprise:
      reste > 0 ? null : new Date(recentes[0]! + ATTENTE_APRES_DEUX_CODES_MS),
  };
}

/** Les demandes à garder après une de plus — on oublie celles qui ne comptent plus. */
export function codesApres(
  codes: readonly string[] | undefined,
  now: Date,
): string[] {
  return [
    ...demandesRecentes(codes, now).map((t) => new Date(t).toISOString()),
    now.toISOString(),
  ];
}

/** Ce que la session dit pendant qu'on relie, vu de l'écran. */
export type EtatDeLaLiaison = "attente" | "reliee" | "cle-d-acces" | "echec";

/** Les deux captures de WhatsApp qui restent, dans l'ordre où on les fait. */
/**
 * La seule capture de cette façon de relier : l'écran de WhatsApp où l'on se
 * trompe — le lien qui évite le QR code, puis les cases du code. Montrée en
 * petit, SOUS le code, à côté des gestes.
 */
export const CAPTURE_DU_CODE = {
  image: CAPTURES_DE_WHATSAPP.code.image,
  dit: CAPTURES_DE_WHATSAPP.code.dit,
} as const;

export const MOTS_PAR_CODE = {
  numero: {
    titre: MOTS_DE_WHATSAPP.presentation.titre,
    texte:
      "Donnez-moi votre numéro : je vous donne un code à saisir dans WhatsApp.",
    /** Ce qu'il faut savoir avant de relier : comment Relvo se relie, et le risque. */
    avertissement: MOTS_DE_WHATSAPP.presentation.avertissement,
    champ: "Votre numéro WhatsApp",
    exemple: "06 12 34 56 78",
    /** Ce que Relvo fait du numéro et du code — dit avant de les demander. */
    promesse:
      "Votre numéro me sert à demander ce code à WhatsApp. Le code s’affiche ici une seule fois : je ne le garde pas.",
    recevoir: "Recevoir le code",
    illisible:
      "Je ne reconnais pas ce numéro. Écrivez-le comme sur votre téléphone : 06 12 34 56 78.",
  },
  saisie: {
    titre: "Saisissez ce code dans WhatsApp.",
    copier: "Copier le code",
    copie: "Code copié",
    attente: "J’attends WhatsApp…",
    ouvrir: "Ouvrir WhatsApp",
    /** Sous le code : où le saisir, en trois gestes, à côté de la capture. */
    ou: {
      titre: "Où le saisir",
      gestes: [
        // Les guillemets tiennent à leur mot : une ligne ne finit pas sur « seul.
        "Dans WhatsApp, ouvrez «\u00a0Appareils connectés\u00a0», puis «\u00a0Connecter un appareil\u00a0».",
        "Touchez le lien sous l’appareil photo, pas le QR code.",
        "Collez le code.",
      ],
    },
    /** Sous quel nom Relvo apparaît dans WhatsApp : on ne le choisit pas. */
    appareil:
      "Dans vos appareils connectés, je m’appellerai «\u00a0Firefox (Ubuntu)\u00a0».",
    expire: "Ce code n’est plus valable.",
    autre: "Recevoir un autre code",
    /** Le second code est le dernier avant de devoir attendre. */
    dernier: "C’est le dernier code que je peux demander pour l’instant.",
  },
  attendre: {
    titre: "Attendons un peu.",
    cadre: "Deux codes n’ont pas abouti",
    message:
      "WhatsApp bloque un numéro après trop d’essais : je n’en demande pas un troisième. Réessayez dans quelques heures.",
  },
  cle: {
    titre: "Ce compte demande un ordinateur.",
    cadre: "WhatsApp demande une clé d’accès",
    message:
      "Pour relier un appareil à ce compte, WhatsApp exige une clé d’accès, qui ne se donne que depuis un ordinateur. Je ne peux pas le faire depuis ce téléphone.",
  },
  bloque: {
    titre: "Il faut attendre.",
    cadre: "Bloqué par WhatsApp",
    message:
      "WhatsApp a bloqué ce numéro pour un temps. Le relier à nouveau ne lève pas le blocage : il n’y a rien à faire qu’attendre.",
  },
  echec: {
    titre: "Ce n’est pas fait.",
    cadre: "WhatsApp n’est pas relié",
    message:
      "Le code n’a pas été saisi à temps, ou WhatsApp l’a refusé. Vous pouvez en demander un autre.",
  },
} as const;

// ── LE PASSAGE AU SERVEUR DE L'ORGANISATION (M51.15) ────────────────────────
// Un WhatsApp relié avant que Relvo ne le lise lui-même passe encore par un
// intermédiaire, et sa liaison ne se transfère pas : il faut relier le
// téléphone à nouveau. L'agrégateur s'arrête : TOUT WhatsApp qu'il sert encore
// ouvre ce passage (`domain/passage-whatsapp.ts`). C'est le parcours par
// code, sans le numéro à saisir — Relvo le connaît, et le code ne vaut que
// pour lui —, et il finit sur ce qui n'a pas bougé.

/** Ce que l'adresse du parcours dit de plus : le WhatsApp à relier à nouveau. */
export const WHATSAPP_A_PASSER = "passage";

/** L'adresse du parcours pour CE WhatsApp, et la page où ramène sa croix. */
export function adresseDuPassage(channelId: string, retour?: string): string {
  const base = adresseDuParcours(WHATSAPP.cle, retour);
  return `${base}${base.includes("?") ? "&" : "?"}${WHATSAPP_A_PASSER}=${encodeURIComponent(channelId)}`;
}

/**
 * Un numéro en chiffres seuls, tel qu'on le lit : « +33 6 12 34 56 78 » pour
 * un numéro français, « +<chiffres> » sinon. Les espaces sont insécables : un
 * numéro ne se coupe pas en fin de ligne.
 */
export function numeroLisible(chiffres: string): string {
  const fr = /^33(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(chiffres);
  return fr ? `+33\u00a0${fr.slice(1).join("\u00a0")}` : `+${chiffres}`;
}

export const MOTS_DU_PASSAGE = {
  /** Sur la ligne de WhatsApp, en tête de son bloc dans sa feuille. */
  aRelier: "À relier à nouveau",
  feuille: {
    phrase: `Je le lis encore par un intermédiaire, qui s’arrête le ${JOUR_DE_LA_FIN_DE_L_AGREGATEUR}. Reliez votre téléphone à nouveau avant\u00a0: je le lirai moi-même, et rien ne se perd.`,
    geste: "Relier à nouveau",
  },
  numero: {
    titre: "Relions WhatsApp à nouveau.",
    /** Suivi du numéro : c'est pour lui que le code est demandé. */
    texte:
      "Je le lirai moi-même, sans intermédiaire : vos conversations restent. Je demande un code à WhatsApp pour le",
    promesse:
      "Le code s’affiche ici une seule fois : je ne le garde pas. Pendant un instant, WhatsApp montrera deux appareils connectés ; je retire l’ancien moi-même.",
  },
  bascule: {
    titre: "C’est presque fait.",
    texte:
      "WhatsApp est relié. Je range vos conversations à leur place : cela prend un instant, vous pouvez fermer cet écran.",
  },
  relie: {
    titre: "WhatsApp est relié à nouveau.",
    faits: [
      "Je le lis moi-même, dès maintenant.",
      "Vos conversations, vos sujets et vos tâches n’ont pas bougé.",
    ],
    revenir: "Revenir",
  },
} as const;
