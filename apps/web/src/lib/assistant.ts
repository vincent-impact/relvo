// LA PAGE ASSISTANT (M44.3, planches `M-Assistant`, `M-Assistant-Limites`) —
// ce que dit chacune de ses trois cartes, d'après l'état du compte et de
// l'appareil. Pur : la page (`app/(shell)/(app)/assistant`) le rend, un test le
// tient. C'est Relvo qui parle, à la première personne.

import type { EtatPush } from "@/lib/push-appareil";

export const ASSISTANT = "/assistant";

/** L'assistant : ce qu'il fait, et ce qui continue quand il est coupé. */
export function motDeLAssistant(actif: boolean): string {
  return actif
    ? "Je lis vos messages, j’ouvre les sujets et je relève vos tâches. Coupé, les messages arrivent quand même et vous triez à la main."
    : "Je ne touche plus à vos messages. Ils arrivent quand même et vous triez à la main.";
}

/** Où en sont les notifications de CE téléphone : l'état de l'appareil, ou son chargement. */
export type EtatDesNotifications = { kind: "chargement" } | EtatPush;

export type CarteDesNotifications = {
  /** L'interrupteur se touche : l'appareil peut s'abonner. */
  reglable: boolean;
  actif: boolean;
  mot: string;
  /** Ce téléphone s'abonnera une fois Relvo installé : la carte y mène. */
  aInstaller: boolean;
};

/**
 * La carte des notifications. Quand ce téléphone ne peut pas s'abonner, elle
 * le dit et dit quoi faire — l'interrupteur reste, éteint : on voit ce qu'on
 * n'a pas.
 */
export function carteDesNotifications(
  etat: EtatDesNotifications,
): CarteDesNotifications {
  switch (etat.kind) {
    case "pret":
      return {
        reglable: true,
        actif: etat.actif,
        mot: "Le brief du matin et mes questions. Pas d’alerte à chaque message.",
        aInstaller: false,
      };
    case "refuse":
      return {
        reglable: false,
        actif: false,
        aInstaller: false,
        mot: "Les notifications sont bloquées pour Relvo dans les réglages du téléphone. Autorisez-les là, puis revenez ici.",
      };
    case "impossible":
      return {
        reglable: false,
        actif: false,
        aInstaller: etat.raison === "ios-non-installe",
        mot:
          etat.raison === "ios-non-installe"
            ? "Sur iPhone, les notifications demandent que Relvo soit installé sur l’écran d’accueil."
            : etat.raison === "sans-cle"
              ? "Les notifications ne sont pas disponibles pour le moment."
              : "Ce navigateur ne reçoit pas de notifications.",
      };
    default:
      return {
        reglable: false,
        actif: false,
        aInstaller: false,
        mot: "Le brief du matin et mes questions. Pas d’alerte à chaque message.",
      };
  }
}

export type CarteDeLEspace = {
  /** « 38 % » — un pourcentage, jamais des octets ni des euros (invariant n° 38). */
  chiffre: string;
  pourcent: number;
  plein: boolean;
  /** Ce qu'un lecteur d'écran reçoit de la jauge. */
  dire: string;
  mot: string;
};

/** L'espace : la part du quota du compte, et ce que « plein » change. */
export function carteDeLEspace(espace: {
  pourcent: number;
  plein: boolean;
}): CarteDeLEspace {
  const pourcent = espace.plein ? 100 : espace.pourcent;
  return {
    chiffre: `${pourcent} %`,
    pourcent,
    plein: espace.plein,
    dire: `${pourcent} % de l’espace est utilisé`,
    mot: espace.plein
      ? "L’espace est plein. Je reçois toujours tout, mais je ne garde plus les nouvelles pièces. Chacune se charge encore quand vous l’ouvrez."
      : "Je garde les pièces de vos sujets. Les autres restent dans vos messageries et se chargent quand vous les ouvrez.",
  };
}
