// UN MESSAGE CREUX (M31.3) — une politesse, un accusé sans contenu, une
// réaction : il suit le sujet du précédent, sans appel au modèle. Module PUR.
// La règle est volontairement courte et prudente : dans le doute, le message
// part à la lecture, qui dira elle-même s'il est creux.

const FORMULES =
  /^(merci( beaucoup| bien| à (toi|vous))?|ok|okay|d'?accord|dac|top|super|parfait|nickel|bien re[çc]u|[çc]a marche|entendu|oui|non|avec plaisir|de rien|bonne (journ[ée]e|soir[ée]e|nuit)|[àa] (demain|bient[oô]t|plus tard|tout [àa] l'heure)|bonjour|bonsoir|salut|hello|coucou)[\s!.,…]*$/i;

/**
 * UNE NOTICE de la messagerie n'est pas un message : un appel vocal ou vidéo
 * reçu, passé, manqué, terminé ; ce que l'agrégateur ne sait pas afficher.
 * Elle ne se lit pas — même quand la conversation porte une tâche ouverte :
 * une notice ne règle rien.
 */
const NOTICES =
  /^\s*(?:(?:(?:incoming|outgoing|missed)\s+)?(?:voice|video)\s+call(?:\s+(?:ended|answered|missed|declined|rejected|cancell?ed))?|--\s*unipile cannot display this type of message.*)\s*$/i;

/**
 * L'AVIS D'UN GROUPE (M34.2) — « un membre a quitté le groupe », tel que
 * l'agrégateur l'écrit : un identifiant du réseau entre doubles accolades,
 * suivi de quelques mots en minuscules (« {{2612…@lid}} left the chat »).
 * Personne n'écrit cela ; ce n'est pas un message. La forme est étroite — des
 * identifiants et des mots en minuscules, rien d'autre : un avis qui porte un
 * nom, un titre ou une phrase part à la lecture.
 */
const AVIS_DE_GROUPE =
  /^\s*\{\{[^{}]+@[^{}]+\}\}(?: [a-z]+| \{\{[^{}]+@[^{}]+\}\}){1,8}\s*$/;

export function estNotice(texte: string): boolean {
  return NOTICES.test(texte) || AVIS_DE_GROUPE.test(texte);
}

/** Longueur au-delà de laquelle un message n'est jamais tenu pour creux sans lecture. */
export const CREUX_LONGUEUR_MAX = 40;

const sansLettres = (t: string) => !/[\p{L}\p{N}]/u.test(t);

/**
 * Vrai pour un message sans texte ni pièce, pour une suite d'émojis ou de
 * ponctuation, ou pour une formule brève (« merci », « ok », « à demain »).
 * Une pièce jointe sans texte n'est PAS creuse : c'est la pièce qui parle.
 */
export function estCreux(m: { texte: string; pieces: number }): boolean {
  const t = m.texte.trim();
  if (!t) return m.pieces === 0;
  if (t.length > CREUX_LONGUEUR_MAX) return false;
  if (sansLettres(t)) return true;
  const sansEmojis = t.replace(/[\p{Extended_Pictographic}️]/gu, "").trim();
  return FORMULES.test(sansEmojis || "ok");
}
