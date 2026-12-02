// L'IDENTITÉ D'UNE CONVERSATION E-MAIL, MODÈLE « UNE CONVERSATION PAR PERSONNE »
// (M30.1, M30.2). Module PUR : aucune base, aucune horloge.
//
//   · AVEC UNE PERSONNE, la conversation est son adresse, tous objets
//     confondus, et toutes les boîtes du compte sont « vous ».
//   · À PLUSIEURS, c'est le FIL du fournisseur, titré par son objet, dont les
//     participants peuvent changer ; sans identifiant de fil, l'objet en tient
//     lieu. Un fil reste propre à SA boîte : le fournisseur numérote les fils
//     boîte par boîte.
//   · LE FIL DÉCIDE : dans un fil à plusieurs, une réponse à une seule personne
//     reste dans le fil. Un échange commencé avec une personne devient un fil
//     au premier message qui ajoute des destinataires — les messages d'avant
//     restent dans la conversation de la personne.
//
// Cette identité ne vaut que pour un compte BASCULÉ (`Account.basculeAt`). Les
// autres gardent `conversationIdentity` (`./conversations`). La réception et
// la reprise de l'existant (`./reprise`) rangent par la même fonction,
// `rangerEmail` : l'une lit ce qu'elle connaît en base, l'autre en mémoire.

/** Préfixe de la clé d'une conversation avec UNE PERSONNE. */
export const CLE_PERSONNE = "email-personne:";
/** Préfixe de la clé d'un FIL à plusieurs. */
export const CLE_FIL = "email-fil:";
/** L'adresse d'une conversation où il n'y a que le dirigeant (ses boîtes entre elles). */
export const ADRESSE_SOI = "soi";

export type GenreEmail = "personne" | "fil";

/**
 * Ce fournisseur donne-t-il un IDENTIFIANT DE FIL ? Le relais Gmail, oui : son
 * `threadId`, le même pour tous les messages d'un fil. L'agrégateur, non : ce
 * qu'il envoie est l'identifiant du message auquel on répond — différent à
 * chaque réponse, absent du premier message. Pour ses boîtes, l'objet tient
 * lieu de fil : s'y fier éclaterait un fil en autant de conversations.
 */
export function fournisseurDonneLeFil(
  provider: string | null | undefined,
): boolean {
  return provider === "gmail";
}

/**
 * Le genre d'une conversation e-mail, lu de sa clé : `personne`, `fil`, ou
 * `ancien` — l'identité d'avant la bascule (objet + destinataires). `null`
 * pour toute autre conversation.
 */
export function genreDeLaCle(key: string): GenreEmail | "ancien" | null {
  if (key.startsWith(CLE_PERSONNE)) return "personne";
  if (key.startsWith(CLE_FIL)) return "fil";
  if (key.startsWith("email:")) return "ancien";
  return null;
}

/** La clé de la conversation avec une personne — la même dans toutes les boîtes. */
export function cleDePersonne(adresse: string): string {
  return `${CLE_PERSONNE}${adresse.trim().toLowerCase()}`;
}

/** La clé d'un fil que le fournisseur identifie. */
export function cleDuFil(channelId: string, thread: string): string {
  return `${CLE_FIL}${channelId}:fil:${thread}`;
}

/** Le préfixe des clés de tous les fils d'une boîte. */
export function prefixeDesFils(channelId: string): string {
  return `${CLE_FIL}${channelId}:`;
}

/**
 * La clé d'un fil SANS identifiant chez le fournisseur : son objet, et les
 * participants de son premier message — ce qui distingue deux « Facture » de
 * gens différents. Les participants peuvent changer ensuite : la clé, non.
 */
export function cleDuFilParObjet(
  channelId: string,
  objet: string,
  participants: readonly string[],
): string {
  return `${CLE_FIL}${channelId}:objet:${objet}:${[...participants].sort().join(",")}`;
}

/** Un fil déjà connu, tel que la réception (la base) ou la reprise (la mémoire) le voit. */
export type FilConnu<R = string> = {
  /** Ce qui le désigne chez l'appelant : l'identifiant de sa conversation. */
  ref: R;
  /** L'identifiant de fil du fournisseur ; `null` pour un fil tenu par son objet. */
  thread: string | null;
  participants: readonly string[];
};

/** Ce que l'on sait d'un e-mail au moment de le ranger. */
export type FaitsEmail = {
  channelId: string;
  /** Les adresses qui ne sont pas « vous » : interlocuteur et destinataires,
   *  toutes les boîtes du compte retirées — minuscules, sans doublon, triées. */
  autres: readonly string[];
  /** L'AUTRE tel qu'il a été reçu, quand `autres` est vide (un e-mail entre
   *  ses propres boîtes). */
  interlocuteur: string | null;
  /** L'identifiant de fil du fournisseur, s'il en donne un. */
  thread: string | null;
  /** L'objet normalisé (`normalizeSubjectLine`) ; vide sans objet. */
  objet: string;
};

/** Les fils que ce message pourrait rejoindre, lus par l'appelant. */
export type FilsCandidats<R = string> = {
  /** Le fil de la boîte qui porte CET identifiant de fil. */
  filDuThread: FilConnu<R> | null;
  /** Les fils de la boîte qui portent CET objet, du plus récent au plus ancien. */
  filsDeLObjet: readonly FilConnu<R>[];
};

export type RangementEmail<R = string> =
  | { genre: "personne"; key: string; adresse: string }
  | { genre: "fil"; rejoint: FilConnu<R> }
  | {
      genre: "fil";
      rejoint: null;
      key: string;
      thread: string | null;
      participants: string[];
    };

/**
 * Range un e-mail : dans la conversation d'une personne, dans un fil qu'il
 * rejoint, ou dans un fil qu'il ouvre. Ne lève jamais : un message qu'on ne
 * saurait pas ranger serait un message perdu à la réception.
 *
 * Dans l'ordre :
 *   1. son identifiant de fil est celui d'un fil connu → il le rejoint, à
 *      plusieurs ou non (LE FIL DÉCIDE) ;
 *   2. l'OBJET tient lieu d'identifiant quand celui-ci manque — au message, ou
 *      au fil : il rejoint le fil de même objet dont l'un des participants est
 *      de ce message. Un message qui porte un identifiant ne rejoint ainsi
 *      qu'un fil qui n'en a pas ; et seul, il ne le fait pas — son identifiant
 *      dit qu'il n'est pas d'un fil ;
 *   3. à plusieurs, il ouvre un fil ;
 *   4. sinon, c'est la conversation de la personne.
 */
export function rangerEmail<R = string>(
  faits: FaitsEmail,
  candidats: FilsCandidats<R>,
): RangementEmail<R> {
  const thread = faits.thread?.trim() || null;
  const aPlusieurs = faits.autres.length >= 2;

  if (thread && candidats.filDuThread) {
    return { genre: "fil", rejoint: candidats.filDuThread };
  }

  if (!thread || aPlusieurs) {
    // Sans objet, rien ne tient lieu d'identifiant : deux e-mails sans objet
    // ne sont pas le même fil pour autant.
    const parObjet = faits.objet
      ? candidats.filsDeLObjet.find(
          (f) =>
            (!thread || f.thread === null) &&
            f.participants.some((p) => faits.autres.includes(p)),
        )
      : undefined;
    if (parObjet) return { genre: "fil", rejoint: parObjet };
  }

  if (aPlusieurs) {
    const participants = [...faits.autres].sort();
    return {
      genre: "fil",
      rejoint: null,
      key: thread
        ? cleDuFil(faits.channelId, thread)
        : cleDuFilParObjet(faits.channelId, faits.objet, participants),
      thread,
      participants,
    };
  }

  const adresse =
    faits.autres[0] ??
    (faits.interlocuteur?.trim().toLowerCase() || ADRESSE_SOI);
  return { genre: "personne", key: cleDePersonne(adresse), adresse };
}
