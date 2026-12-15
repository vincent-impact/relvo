import { MESSAGERIE } from "../config";
import {
  normaliserBlancs,
  retirerCitations,
  retirerSignature,
} from "../contexte/hygiene";
import { estMessagerie, type GenreConversation } from "./contexte";
import { estCreux, estNotice } from "./creux";

// CE QUI NE COÛTE AUCUN APPEL (M31.3) — avant toute lecture, le code décide si
// un appel au modèle est utile. Dans l'ordre :
//
//   1. LA CONVERSATION EST IGNORÉE — rien ne s'importe (la garde de réception,
//      `domain/reception.ts`). C'est aussi ce qui fait qu'un expéditeur déjà
//      jugé sans intérêt n'est plus relu : avec une conversation par adresse,
//      l'ignorer suffit — il n'y a pas de mémoire d'expéditeur à part.
//   2. LE FILTRE DE BRUIT — tous les messages sont reçus, et une règle sans
//      modèle les a tous écartés (`pipeline/bruit`) : ils restent sans sujet,
//      et allongent la série d'ignorance.
//   3. RIEN À LIRE — la salve n'est faite que de notices de la messagerie (un
//      appel vocal passé ou manqué, un message que l'agrégateur ne sait pas
//      afficher) ou de messages vides : même avec une tâche ouverte, il n'y a
//      rien qui puisse la régler.
//   4. LE MESSAGE CREUX — une politesse, un accusé, une réaction : il suit le
//      sujet de l'actualité et ne récrit rien. JAMAIS quand la conversation
//      porte une tâche ouverte : un « oui » peut la régler, et sans appel la
//      lecture ne le verrait pas.
//   5. Sinon, LA LECTURE — et le contexte dépend de l'état de la conversation :
//      les candidats larges de la liaison partent pour un nouveau fil, et tant
//      que l'actualité de la conversation n'a pas de sujet — une conversation
//      neuve n'en a pas. Dès qu'elle en a un, seuls les sujets du même contact
//      sont proposés.
//
// Module PUR, tenu par une table de cas (`test/ia-lecture.test.ts`).

/** Un message, tel que le code le voit avant toute lecture. */
export type MessageAvantLecture = {
  sens: "incoming" | "outgoing";
  texte: string;
  /** Le nombre de ses pièces jointes. */
  pieces: number;
  /** La règle sans modèle qui l'écarte, et la nature qu'elle pose — ou null. */
  bruit: { regle: string; nature: string | null } | null;
};

export type EntreeAvantLecture = {
  conversation: {
    genre: GenreConversation;
    ignoree: boolean;
    /**
     * Son actualité se rattache à un sujet. Faux pour une conversation neuve,
     * et tant que ce dont on y parle n'a été rangé nulle part.
     */
    actualiteAvecSujet: boolean;
    /** Ses tâches ouvertes, avec ou sans sujet. */
    tachesOuvertes: number;
  };
  messages: readonly MessageAvantLecture[];
  /**
   * L'e-mail ouvre un NOUVEAU FIL dans sa conversation : ni l'identifiant de
   * fil du fournisseur, ni son objet n'y ont déjà été vus. Toujours faux hors
   * e-mail.
   */
  nouveauFil: boolean;
};

export type AvantLecture =
  | { issue: "non-importe" }
  | { issue: "filtre"; regle: string; nature: string | null }
  /** Rien à lire : des notices d'appel, des messages vides. Suit le sujet de l'actualité, comme un message creux. */
  | { issue: "notice" }
  | { issue: "creux" }
  | {
      issue: "lire";
      /** Les candidats larges de la liaison partent : nouveau fil, ou actualité sans sujet. */
      large: boolean;
    };

/**
 * Un message est-il creux ? Un e-mail se juge NETTOYÉ de ses citations et de
 * sa signature — « Merci, bien reçu » suivi de tout le fil cité est creux — ;
 * une pièce jointe n'est jamais creuse.
 */
export function messageCreux(
  m: Pick<MessageAvantLecture, "texte" | "pieces">,
  genre: GenreConversation,
): boolean {
  if (m.pieces > 0) return false;
  // Dans un e-mail de deux lignes, la signature arrive dès la première moitié :
  // ici la formule de politesse coupe où qu'elle soit.
  const texte = estMessagerie(genre)
    ? m.texte
    : normaliserBlancs(retirerSignature(retirerCitations(m.texte), 0));
  return estCreux({ texte, pieces: 0 });
}

export function avantLecture(e: EntreeAvantLecture): AvantLecture {
  const c = e.conversation;
  if (c.ignoree) return { issue: "non-importe" };

  const tousEcartes =
    e.messages.length > 0 &&
    e.messages.every((m) => m.sens === "incoming" && m.bruit !== null);
  if (tousEcartes) {
    const { regle, nature } = e.messages[0]!.bruit!;
    return { issue: "filtre", regle, nature };
  }

  const rienALire =
    e.messages.length > 0 &&
    e.messages.every(
      (m) => m.pieces === 0 && (!m.texte.trim() || estNotice(m.texte)),
    );
  if (rienALire) return { issue: "notice" };

  if (
    c.tachesOuvertes === 0 &&
    e.messages.length > 0 &&
    e.messages.every((m) => messageCreux(m, c.genre))
  ) {
    return { issue: "creux" };
  }

  return {
    issue: "lire",
    large: !c.actualiteAvecSujet || (!estMessagerie(c.genre) && e.nouveauFil),
  };
}

/** Combien de « rien à faire » de bruit d'affilée avant d'ignorer une conversation, par canal. */
export const SERIE_AVANT_IGNORANCE = {
  email: 2,
  whatsapp: MESSAGERIE.verdictsAvantIgnorance,
} as const;

/**
 * La série d'ignorance fait-elle taire la conversation ? Jamais un fil à
 * plusieurs — il ne s'ignore pas de lui-même —, jamais une conversation qu'un
 * sujet suit ou qui porte une tâche ouverte. Un groupe de messagerie se tait
 * comme une personne : trois lectures de suite hors du champ professionnel
 * (M34 — ce qui compte dans sa série est dit par `deciderLecture`).
 */
export function serieFaitIgnorer(c: {
  genre: GenreConversation;
  serie: number;
  sujetsSuivis: number;
  tachesOuvertes: number;
}): boolean {
  if (c.genre === "email-fil") return false;
  if (c.sujetsSuivis > 0 || c.tachesOuvertes > 0) return false;
  return (
    c.serie >=
    (estMessagerie(c.genre)
      ? SERIE_AVANT_IGNORANCE.whatsapp
      : SERIE_AVANT_IGNORANCE.email)
  );
}

/**
 * QUAND UN GROUPE SE LIT SANS ATTENDRE LE MATIN (M34) — à la fin de la salve :
 * une mention du dirigeant (ou une réponse à l'un de ses messages) parmi ce
 * qui attend d'être lu, sinon un sujet en cours ou une tâche ouverte que le
 * groupe porte. Rien de tout cela : il attend la lecture du matin ou de la
 * mi-journée, au tarif différé.
 */
export function raisonDeLireAussitot(g: {
  /** Messages en attente qui mentionnent le dirigeant. */
  mentions: number;
  /** Sujets OUVERTS que le groupe porte — un sujet validé ne presse pas. */
  sujetsEnCours: number;
  tachesOuvertes: number;
}): "mention" | "salve" | null {
  if (g.mentions > 0) return "mention";
  return g.sujetsEnCours > 0 || g.tachesOuvertes > 0 ? "salve" : null;
}
