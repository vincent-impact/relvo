// UN ÉCHANGE DE RELVO (M43.2, planches `R-Echange`, `R-Echange-Fin`,
// `R-Lecture`) — ses règles pures, tenues par `test/echange-relvo.test.ts` :
// où il en est, dit sous son nom ; le mot de son bouton quand on y coche des
// dossiers ; le mot du retour quand il est terminé.

/**
 * Où en est un échange de Relvo, en deux ou trois mots sous son nom : Relvo y
 * travaille, il y pose une question — laquelle sur combien —, on l'a remis à
 * plus tard, ou c'est terminé. La prise en main dit elle-même ce qu'il lui
 * reste : ses étapes naissent à mesure, on n'en connaît pas le compte.
 */
export function etatDeLEchange(
  e: {
    nature: string;
    sousTitre: string;
    enCours: boolean;
    /** Les questions encore ouvertes, et celles déjà traitées. */
    ouvertes: number;
    passees: number;
    /** Le rang, parmi les ouvertes, de celle qui est à l'écran ; null quand il n'y en a pas. */
    rang: number | null;
  } | null,
): string {
  if (!e) return "Terminé";
  if (e.rang === null) {
    if (e.enCours) return "En cours";
    return e.ouvertes > 0 ? "Remis à plus tard" : "Terminé";
  }
  if (e.nature === "prise-en-main") return e.sousTitre;
  const total = e.passees + e.ouvertes;
  return total === 1
    ? "Une question"
    : `Question ${e.passees + e.rang + 1} sur ${total}`;
}

/** Le bouton d'une question où l'on coche des dossiers à créer. */
export function motDeCreation(coches: number): string {
  if (coches === 0) return "Créer ces dossiers";
  return coches === 1 ? "Créer ce dossier" : `Créer ces ${coches} dossiers`;
}

/** Terminé, l'échange rend la page d'où l'on vient — et la nomme. */
export function motDuRetour(href: string): string {
  const chemin = href.split("?")[0];
  if (chemin === "/") return "Revenir à l’accueil";
  if (chemin === "/fil") return "Revenir aux sujets";
  if (chemin === "/conversations") return "Revenir aux conversations";
  if (chemin === "/relvo" || chemin === "/relvo/historique")
    return "Revenir à Relvo";
  return "Revenir";
}

/** Ce que Relvo dit d'une lecture, en une ligne sur sa carte, quand elle ne tourne plus. */
export function motDeLecture(status: string): string {
  switch (status) {
    case "pending":
      return "Ça commence";
    case "done":
      return "Lecture terminée";
    case "capped":
      return "Lecture en pause";
    default:
      return "Lecture interrompue";
  }
}

/** Où en est un échange RELU, sous son nom : quand, et ce qui en est sorti. */
export function etatDuRelu(quand: string, quoi: string): string {
  return `${quand.charAt(0).toUpperCase()}${quand.slice(1)} · ${quoi}`;
}

/**
 * Ce qu'une lecture finie a donné, ligne par ligne, avec la page où le voir —
 * en tête de l'échange relu (« Ce qui en est sorti »).
 */
export function resultatsDeLecture(l: {
  subjectsOpened: number;
  conversationsIgnored: number;
}): { texte: string; href: string | null }[] {
  return [
    ...(l.subjectsOpened > 0
      ? [
          {
            texte: `${l.subjectsOpened} ${l.subjectsOpened > 1 ? "sujets ouverts" : "sujet ouvert"}`,
            href: "/fil",
          },
        ]
      : []),
    ...(l.conversationsIgnored > 0
      ? [
          {
            texte: `${l.conversationsIgnored} ${l.conversationsIgnored > 1 ? "conversations ignorées" : "conversation ignorée"}`,
            href: "/conversations?filtre=ignorees",
          },
        ]
      : []),
  ];
}

/** Ce que Relvo dit d'une lecture finie qu'on relit. */
export function finDeLecture(l: {
  titre: string;
  messagesImported: number;
  questions: number;
}): string[] {
  const boite = l.titre.replace(/^Lecture de /, "");
  return [
    `J’ai fini de lire ${boite} : ${l.messagesImported} ${l.messagesImported > 1 ? "messages" : "message"} sur les deux dernières semaines.`,
    ...(l.questions === 0
      ? ["Je n’avais aucune question sur cette boîte."]
      : []),
  ];
}
