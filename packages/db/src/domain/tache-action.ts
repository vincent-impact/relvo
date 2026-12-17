// UNE TÂCHE, UNE ACTION (M38.2). Une tâche ne dit plus qu'elle porte une ou
// plusieurs décisions : elle porte UNE action, dérivée de son état —
//
//   • ouvrir le message : elle est née d'un message, et rien n'est attendu du
//     dirigeant que de le lire ;
//   • décider : un choix lui est demandé — il se prend DANS LA CONVERSATION,
//     jamais dans la tâche ;
//   • répondre : une réponse est attendue ; c'est aussi ce que devient
//     « décider » une fois le choix fait.
//
// Une tâche ajoutée à la main n'en a aucune, une tâche faite non plus. La
// règle est pure : l'écran, le brief et l'échange la lisent d'ici, et disent
// donc la même chose.

export const ACTIONS_DE_TACHE = [
  "ouvrir-le-message",
  "decider",
  "repondre",
] as const;
export type ActionDeTache = (typeof ACTIONS_DE_TACHE)[number];

/** Le mot de chaque action, tel que l'écran et Relvo le disent. */
export const LIBELLE_ACTION_DE_TACHE: Record<ActionDeTache, string> = {
  "ouvrir-le-message": "Ouvrir le message",
  decider: "Décider",
  repondre: "Répondre",
};

export type EtatDeTachePourAction = {
  /** Seule une tâche ouverte agit. */
  ouverte: boolean;
  /** Posée à la main, sans message d'origine. */
  manuelle: boolean;
  /** Les choix encore attendus du dirigeant. */
  decisionsRestantes: number;
  /** La conversation où la tâche se répond — et où elle se décide —, ou rien. */
  repondreDans: string | null;
  /** Le message d'où elle vient, s'il se lit encore. */
  messageDOrigine: string | null;
};

/**
 * L'action d'une tâche, ou rien. Un choix attendu passe avant la réponse : on
 * ne répond pas avant d'avoir décidé. Sans conversation où répondre — elle est
 * ignorée, ou la tâche ne s'accomplit pas par un message —, il reste à ouvrir
 * le message d'origine.
 */
export function actionDeLaTache(
  t: EtatDeTachePourAction,
): ActionDeTache | null {
  if (!t.ouverte || t.manuelle) return null;
  if (t.repondreDans) {
    return t.decisionsRestantes > 0 ? "decider" : "repondre";
  }
  return t.messageDOrigine ? "ouvrir-le-message" : null;
}
