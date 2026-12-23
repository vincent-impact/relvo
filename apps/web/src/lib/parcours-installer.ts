import { enLettres } from "@/lib/nombres";
import { adresseDuParcours, INSTALLER } from "@/lib/parcours";

// « INSTALLER RELVO » (M46.8, planches `B-Installer-*`) — ses règles pures,
// tenues par `test/parcours-installer.test.ts`. Relvo est une application qu'on
// pose sur l'écran d'accueil : c'est de là, sur iPhone, qu'il peut prévenir.
//
// • SUR IPHONE, trois gestes dans Safari, montrés un par un, et l'on finit
//   DANS L'APPLICATION INSTALLÉE : c'est elle qui peut demander les
//   notifications, et elle ne partage rien avec Safari — le compte garde où
//   l'on en est, et l'application rouvre le parcours à son dernier écran.
// • AILLEURS, un écran : le téléphone installe d'un geste, puis le dernier.
//
// REJOUÉ, il repart de son premier écran comme tous les autres — aussi dans
// l'application installée : seule la REPRISE, quand l'application rouvre le
// parcours pour le finir, s'ouvre sur le dernier (`departDInstaller`).
//
// Les notifications se demandent ici, à la fin, et nulle part ailleurs ; elles
// se règlent ensuite dans Assistant.

export const ECRANS_D_INSTALLER = [
  "presentation",
  "partager",
  "ecran-d-accueil",
  "installe",
] as const;
export type EcranDInstaller = (typeof ECRANS_D_INSTALLER)[number];

/** Le rang d'un écran dans l'état gardé par le compte — le même sur tout appareil. */
export function rangDeLEcranDInstaller(ecran: EcranDInstaller): number {
  return ECRANS_D_INSTALLER.indexOf(ecran);
}

export type Plateforme = "iphone" | "autre";

/** Sur quoi l'on est, d'après ce que le navigateur dit de lui. */
export function plateformeDe(userAgent: string | null | undefined): Plateforme {
  return /iPhone|iPad|iPod/i.test(userAgent ?? "") ? "iphone" : "autre";
}

/** Les écrans que CET appareil montre, dans l'ordre. */
export function ecransDe(plateforme: Plateforme): readonly EcranDInstaller[] {
  return plateforme === "iphone"
    ? ECRANS_D_INSTALLER
    : ["presentation", "installe"];
}

/**
 * L'ÉCRAN OÙ L'ON EST : le rang que le parcours tient, ramené à un écran que
 * cet appareil montre.
 */
export function ecranDInstaller(e: {
  etape: number;
  plateforme: Plateforme;
}): EcranDInstaller {
  const voulu = ECRANS_D_INSTALLER[e.etape] ?? "presentation";
  return ecransDe(e.plateforme).includes(voulu) ? voulu : "presentation";
}

/**
 * LE RANG OÙ LE PARCOURS S'OUVRE. L'application installée qui le rouvre pour
 * le finir (`reprise`) va droit au dernier écran : il n'y a plus rien à
 * installer, il reste à dire oui aux notifications. Sinon là où la page le
 * dit — le premier écran, quand on le rejoue.
 */
export function departDInstaller(depart: number, reprise: boolean): number {
  return reprise ? rangDeLEcranDInstaller("installe") : depart;
}

/** L'écran d'avant sur cet appareil, ou null sur le premier. */
export function ecranDAvant(
  ecran: EcranDInstaller,
  plateforme: Plateforme,
): EcranDInstaller | null {
  const ecrans = ecransDe(plateforme);
  const i = ecrans.indexOf(ecran);
  return i > 0 ? (ecrans[i - 1] ?? null) : null;
}

/**
 * Ce que le compte garde du parcours : l'application l'a-t-elle déjà rouvert,
 * et Relvo a-t-il déjà été ouvert depuis son icône (`installee`).
 */
export type BrouillonDInstaller = { rouvert: boolean; installee: boolean };

/** Le brouillon gardé par le compte, relu sans lui faire confiance. */
export function lireLeBrouillonDInstaller(
  brouillon: unknown,
): BrouillonDInstaller {
  const b =
    brouillon && typeof brouillon === "object"
      ? (brouillon as Record<string, unknown>)
      : {};
  return { rouvert: b.rouvert === true, installee: b.installee === true };
}

type EtatDInstaller = {
  etape: number;
  faitLe: Date | null;
  brouillon?: unknown;
};

/**
 * RELVO EST INSTALLÉ, d'après ce que le compte en garde : l'application s'est
 * ouverte une fois depuis son icône. C'est ce que le parcours sert à faire —
 * un compte qui l'avait installé avant les parcours n'a rien à rejouer
 * (`dejaFaitsDuCompte`).
 */
export function relvoEstInstalle(
  etat: Pick<EtatDInstaller, "brouillon"> | null | undefined,
): boolean {
  return lireLeBrouillonDInstaller(etat?.brouillon).installee;
}

/**
 * L'APPLICATION INSTALLÉE ROUVRE LE PARCOURS, une fois : commencé dans le
 * navigateur, pas fini, et pas déjà rouvert. C'est le seul moyen d'en
 * atteindre la fin sur iPhone.
 */
export function aFinirDansLApplication(etat: EtatDInstaller | null): boolean {
  return (
    etat != null &&
    etat.etape > 0 &&
    !etat.faitLe &&
    !lireLeBrouillonDInstaller(etat.brouillon).rouvert
  );
}

/**
 * CE QUE L'APPLICATION INSTALLÉE FAIT EN S'OUVRANT : elle rouvre le parcours
 * s'il est à finir chez elle, et le compte retient qu'elle est installée —
 * une fois, il n'y a rien à récrire ensuite. Un parcours joué jusqu'au bout
 * n'a plus rien à retenir : il est fait.
 */
export function ouvertureDansLApplication(etat: EtatDInstaller | null): {
  rouvrir: boolean;
  /** Ce que le compte doit garder, ou null quand il le sait déjà. */
  aGarder: BrouillonDInstaller | null;
} {
  const rouvrir = aFinirDansLApplication(etat);
  const garde = lireLeBrouillonDInstaller(etat?.brouillon);
  if (etat?.faitLe || (garde.installee && !rouvrir)) {
    return { rouvrir, aGarder: null };
  }
  return {
    rouvrir,
    aGarder: { rouvert: garde.rouvert || rouvrir, installee: true },
  };
}

/** Le parcours, depuis la carte des notifications de l'Assistant. */
export function installerDepuis(retour: string): string {
  return adresseDuParcours(INSTALLER.cle, retour);
}

export const MOTS_D_INSTALLER = {
  presentation: {
    titre: "Installons Relvo sur votre téléphone.",
    iphone:
      "Une icône sur l’écran d’accueil, comme une application. C’est ce qui me permet de vous prévenir.",
    autre:
      "Une icône sur l’écran d’accueil, comme une application. Votre téléphone vous demandera de confirmer.",
    /** Le navigateur n'offre pas d'installer d'un geste : on dit où c'est. */
    sansInvite:
      "Une icône sur l’écran d’accueil, comme une application. Dans le menu de votre navigateur, touchez « Installer l’application » ou « Ajouter à l’écran d’accueil ».",
    installer: "Installer",
    plusTard: "Plus tard",
  },
  partager: {
    titre: "Touchez Partager.",
    texte: "Le bouton est dans la barre de Safari, en bas de l’écran.",
  },
  ecranDAccueil: {
    titre: "Puis « Sur l’écran d’accueil ».",
    texte: "Validez avec Ajouter, puis ouvrez Relvo depuis sa nouvelle icône.",
    /** Les lignes de la feuille de partage, celle à toucher au milieu. */
    lignes: [
      "Copier",
      "Ajouter aux favoris",
      "Sur l’écran d’accueil",
      "Imprimer",
    ],
    aToucher: "Sur l’écran d’accueil",
  },
  installe: {
    titre: "Me voilà sur votre écran d’accueil.",
    action: "Voir mes tâches",
  },
  /** Sur iPhone, encore dans Safari : la fin se joue dans l'application. */
  aOuvrir: {
    titre: "Ouvrez-moi depuis ma nouvelle icône.",
    texte:
      "Je vous y attends pour finir : c’est de là que je peux vous prévenir.",
    action: "Voir mes tâches",
  },
  prevenir: {
    titre: "Je vous préviens ?",
    texte:
      "Chaque matin, vos tâches du jour, et mes questions quand j’en ai. Jamais une alerte à chaque message.",
    oui: "Me prévenir",
    non: "Non merci",
    active:
      "C’est activé. Chaque matin, vos tâches du jour, et mes questions quand j’en ai.",
    plusTard: "Vous pourrez l’activer dans Paramètres, sous Assistant.",
    erreur: "Je n’ai pas pu activer les notifications. Réessayez.",
  },
  hote: "app.relvo.net",
  nom: "Relvo",
} as const;

/** « Les cinq parcours sont faits. Vous les retrouvez dans Paramètres. » */
export function tousLesParcours(combien: number): string {
  return `Les ${enLettres(combien)} parcours sont faits. Vous les retrouvez dans Paramètres.`;
}
