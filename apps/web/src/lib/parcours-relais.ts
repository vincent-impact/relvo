import { ACTIVITES } from "@/lib/activites";
import { JOUR_DE_LA_FIN_DE_L_AGREGATEUR } from "@/lib/agregateur";
import { BOITE, type Parcours, adresseDuParcours } from "@/lib/parcours";
import {
  type BrouillonDeBoite,
  type EchecDeLaBoite,
  MOTS_DE_LA_BOITE,
  echecDeLaBoite,
} from "@/lib/parcours-boite";

// « RELIER UNE BOÎTE E-MAIL », POUR UNE BOÎTE QUE LE COMPTE A DÉJÀ (M45.10) —
// une boîte reliée avant que Relvo ne lise le courrier lui-même passe encore
// par un intermédiaire, et son autorisation ne se transfère pas : il faut la
// relier à nouveau, avec Google. Le geste n'existe que pour les boîtes que
// Relvo a PROPOSÉ de relier (`domain/migration-gmail.ts`).
//
// C'est le même parcours, plus court : ce qui va se passer, les quatre
// captures de Google — la première dit de VÉRIFIER l'adresse, Google s'ouvre
// déjà sur elle —, puis « c'est fait ». Il ne demande pas quelles activités la
// boîte sert et ne montre aucune lecture : rien de cela ne change. Revenu de
// Google avec une autre adresse, il le dit — et la boîte continue d'être lue
// comme avant.
//
// Pur — un test le tient (`parcours-relais.test.ts`).

export const ECRANS_DU_RELAIS = [
  "presentation",
  "adresse",
  "avertissement",
  "continuer",
  "cases",
  "reliee",
] as const;
export type EcranDuRelais = (typeof ECRANS_DU_RELAIS)[number];

export function rangDeLEcranDuRelais(ecran: EcranDuRelais): number {
  return ECRANS_DU_RELAIS.indexOf(ecran);
}

/**
 * Le parcours, à la taille de ce passage : six écrans, cinq étapes — le
 * dernier dit que c'est fait, il ne demande rien.
 */
export const AU_RELAIS: Parcours = {
  ...BOITE,
  ecrans: ECRANS_DU_RELAIS.length,
  taille: "5 étapes",
};

/** Ce que l'adresse du parcours dit de plus : la boîte à relier à nouveau. */
export const BOITE_A_RELIER = "relais";

/** L'adresse du parcours pour CETTE boîte, et la page où ramène sa croix. */
export function adresseDuRelais(channelId: string, retour?: string): string {
  const base = adresseDuParcours(BOITE.cle, retour);
  return `${base}${base.includes("?") ? "&" : "?"}${BOITE_A_RELIER}=${encodeURIComponent(channelId)}`;
}

export const MOTS_DU_RELAIS = {
  /** Sur la ligne de la boîte, en tête de son bloc dans sa feuille. */
  aRelier: "À relier avec Google",
  feuille: {
    phrase: `Je la lis encore par un intermédiaire, qui s’arrête le ${JOUR_DE_LA_FIN_DE_L_AGREGATEUR}. Reliez-la à nouveau avec Google avant\u00a0: je la lirai moi-même, et rien ne se perd.`,
    geste: "Relier avec Google",
  },
  presentation: {
    texte: "Je la lirai moi-même, sans intermédiaire.",
  },
  adresse: { titre: "Vérifiez l’adresse." },
  reliee: {
    faits: [
      "Je la lis moi-même, dès maintenant.",
      "Vos conversations, vos sujets et vos tâches n’ont pas bougé.",
    ],
    annonce: "La suite",
    passer: "Passer à la suite",
    activite: "Revenir à l’activité",
    accueil: MOTS_DE_LA_BOITE.lecture.accueil,
  },
  /** Sous un échec : rien n'a changé pour la boîte. */
  enAttendant:
    "En attendant, je continue de la lire comme avant : vous ne manquez aucun message.",
} as const;

/** « Relions contact@exemple.fr avec Google. » */
export function titreDuRelais(nom: string): string {
  return `Relions ${nom} avec Google.`;
}

/**
 * Ce qui va se passer, en trois phrases : c'est la même boîte, rien ne se
 * perd, elle sert toujours ses activités. `sert` : leurs noms, déjà réunis ;
 * rien pour une boîte qui n'en sert aucune.
 */
export function pointsDuRelais(e: {
  adresse: string;
  sert: string | null;
}): [string, string, string] {
  return [
    `C’est la même boîte : chez Google, gardez bien ${e.adresse}.`,
    "Rien n’est relu, rien ne se perd : vos conversations, vos sujets et vos tâches restent.",
    e.sert
      ? `Elle sert toujours ${e.sert}. Rien ne part sans votre accord.`
      : MOTS_DE_LA_BOITE.sansAccord,
  ];
}

/** Sous la première capture : Google s'ouvre déjà sur l'adresse de la boîte. */
export function texteDeLAdresse(adresse: string): string {
  return `Google ouvre une page à lui, sur ${adresse}. C’est elle qu’il faut relier, pas une autre.`;
}

/** « contact@exemple.fr est reliée avec Google. » */
export function titreDeLaBoiteAuRelais(nom: string): string {
  return `${nom} est reliée avec Google.`;
}

/** « Il vous reste une boîte à relier de la même façon. » — rien quand il n'en reste pas. */
export function resteARelier(n: number): string | null {
  if (n <= 0) return null;
  return n === 1
    ? "Il vous reste une boîte à relier de la même façon."
    : `Il vous reste ${n} boîtes à relier de la même façon.`;
}

export type EchecDuRelais = EchecDeLaBoite & {
  /** Ce qui n'est pas fait, en tête de la carte. */
  cadre: string;
};

/**
 * UN RETOUR DE GOOGLE EN ÉCHEC. Une autre adresse choisie chez Google, c'est
 * « Ce n'est pas la bonne boîte » — on redit laquelle il faut ; pour le
 * reste, ce que le parcours en dit pour toute boîte (`echecDeLaBoite`).
 */
export function echecDuRelais(
  motif: string,
  phrase: string,
  boite: { nom: string; adresse: string },
): EchecDuRelais {
  const cadre = `${boite.nom} n’est pas reliée avec Google`;
  if (motif === "autre-boite") {
    return {
      cadre,
      titre: "Ce n’est pas la bonne boîte.",
      message: `Chez Google, vous avez choisi une autre adresse. C’est ${boite.adresse} qu’il faut relier.`,
    };
  }
  return { cadre, ...echecDeLaBoite(motif, phrase) };
}

/**
 * LA BOÎTE QUE CE PASSAGE RELIE À NOUVEAU : celle que l'adresse nomme ; à
 * défaut celle que le compte a gardée en partant chez Google — le retour de
 * Google arrive par une adresse neuve, qui ne la nomme plus. Ouvrir le
 * parcours pour une boîte DE PLUS n'en reprend aucune.
 */
export function boiteDuRelais(e: {
  demandee: string | null;
  brouillon: Pick<BrouillonDeBoite, "channelId" | "relais">;
  pourUneAutre: boolean;
}): string | null {
  if (e.demandee) return e.demandee;
  return e.brouillon.relais && !e.pourUneAutre ? e.brouillon.channelId : null;
}

/**
 * OÙ L'ON REPREND. La boîte est encore à relier : au début, ou là où ce
 * passage s'était arrêté — au plus tard sur l'écran qui part chez Google. Elle
 * est reliée : sur « c'est fait », si c'est ce passage qui l'a reliée ; sinon
 * il n'y a rien à montrer (`null`) — elle l'était déjà.
 */
export function repriseDuRelais(e: {
  etape: number;
  etat: "a-relier" | "reliee";
  /** Le compte a gardé CETTE boîte en avançant dans ce passage. */
  duPassage: boolean;
}): number | null {
  if (e.etat === "reliee") {
    return e.duPassage ? rangDeLEcranDuRelais("reliee") : null;
  }
  if (!e.duPassage) return 0;
  const ici = Number.isInteger(e.etape) && e.etape > 0 ? e.etape : 0;
  return Math.min(ici, rangDeLEcranDuRelais("cases"));
}

/**
 * OÙ L'ON VA, la boîte reliée : à la fiche de l'activité d'où l'on est parti ;
 * parti d'ailleurs — une question de Relvo, qui est close —, à l'accueil.
 */
export function sortieDuRelais(retour: string): { mot: string; vers: string } {
  return retour.startsWith(`${ACTIVITES}/`)
    ? { mot: MOTS_DU_RELAIS.reliee.activite, vers: retour }
    : { mot: MOTS_DU_RELAIS.reliee.accueil, vers: "/" };
}
