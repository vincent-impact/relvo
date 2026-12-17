// « NOUVELLE TÂCHE » PROPOSE L'ACTIVITÉ (M38.4) — la règle, pure. Trois cas :
//
//  1. un sujet est choisi : la tâche a SON activité, on ne la choisit pas ;
//  2. sinon, celle qu'on touche dans la rangée — et tant qu'on n'a rien
//     touché, LA DERNIÈRE UTILISÉE, à défaut la première du compte ;
//  3. un compte à une seule activité n'a pas de rangée : il n'y a rien à
//     choisir.
//
// Le domaine tranche de toute façon (`createTask`) : une tâche a l'activité de
// son sujet, et il refuse ce qui la contredit. Ici, on ne fait que proposer.

export type ActiviteDeTache = { id: string; name: string; color: string };

/** Un sujet, tel que la feuille d'une tâche le montre et le propose. */
export type SujetDeTache = {
  id: string;
  reference: string;
  title: string;
  activityId: string | null;
  folderSlug: string | null;
  folderColor: string | null;
  folderIcon: string | null;
  inFolder: boolean;
  /** Où il se range, en clair : « Le Comptoir › Clients ». */
  rangement: string | null;
};

export type ChoixDActivite = {
  /** La rangée « Activité » se montre : il y a de quoi choisir. */
  rangee: boolean;
  /** Le sujet décide : les pastilles ne se touchent pas. */
  figee: boolean;
  /** L'activité de la tâche à créer ; `null` pour un compte sans activité. */
  activityId: string | null;
};

export function activiteDeLaNouvelleTache(e: {
  activites: ActiviteDeTache[];
  /** La dernière utilisée pour une tâche posée à la main. */
  derniere: string | null;
  /** Celle que le dirigeant a touchée dans la rangée. */
  choisie: string | null;
  /** Le sujet choisi, s'il y en a un. */
  sujet: { activityId: string | null } | null;
}): ChoixDActivite {
  const connue = (id: string | null) =>
    id && e.activites.some((a) => a.id === id) ? id : null;
  const rangee = e.activites.length > 1;
  const duSujet = connue(e.sujet?.activityId ?? null);
  if (duSujet) return { rangee, figee: true, activityId: duSujet };
  return {
    rangee,
    figee: false,
    activityId:
      connue(e.choisie) ?? connue(e.derniere) ?? e.activites[0]?.id ?? null,
  };
}
