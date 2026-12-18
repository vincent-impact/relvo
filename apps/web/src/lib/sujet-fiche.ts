import {
  type EtatDeSujet,
  ETATS_VISIBLES,
  etatsDeLigne,
} from "@/lib/sujet-ligne";

// ─────────────────────────────────────────────────────────────────────────────
// LA FICHE D'UN SUJET (M40, planches `F-*`) — ce que son en-tête dit, sans
// React : où le sujet est rangé, avec qui et par quelles boîtes, ses états.
//
// La fiche dit la même chose que la ligne du sujet dans la liste
// (`lib/sujet-ligne.ts`), en plus grand : mêmes mots, mêmes dates. Seule
// l'urgence change de forme — sur la fiche, c'est un bouton.
// ─────────────────────────────────────────────────────────────────────────────

/** Où le sujet est rangé, tel que la pastille de tête le montre. */
export type RangementDeFiche = {
  /** Le nom de l'activité — absent pour un compte qui n'a pas d'activité. */
  activite: string | null;
  /** Le nom du dossier ; son chemin pour un dossier de l'ancien arbre. */
  dossier: string;
  /** La clé d'icône du dossier. */
  icone: string | null;
};

/**
 * La pastille de tête : « Activité › Dossier ». Un sujet sans dossier n'en a
 * pas — la fiche invite alors à le ranger, et ne redit pas son activité.
 */
export function rangementDeFiche(sujet: {
  activite: { name: string } | null;
  dossier: { name: string; icon: string | null } | null;
  /** Le chemin du dossier dans l'ancien arbre (« Clients › Franchises »). */
  chemin?: string | null;
}): RangementDeFiche | null {
  if (!sujet.dossier) return null;
  return {
    activite: sujet.activite?.name ?? null,
    dossier: sujet.activite
      ? sujet.dossier.name
      : (sujet.chemin ?? sujet.dossier.name),
    icone: sujet.dossier.icon,
  };
}

/** Ce qu'un lecteur d'écran dit de la pastille. */
export function nomDuRangement(r: RangementDeFiche | null): string {
  if (!r) return "Ranger dans un dossier";
  return r.activite
    ? `Activité : ${r.activite}. Dossier : ${r.dossier}. Changer`
    : `Dossier : ${r.dossier}. Changer`;
}

/**
 * Avec qui, et par où : « Atelier Lumen, Me Roche · contact@, direction@ ».
 * Tous les interlocuteurs, toutes les boîtes — la ligne de la liste n'en dit
 * qu'un de chaque.
 */
export function provenanceDeFiche(
  interlocuteurs: readonly string[],
  boites: readonly string[],
): string | null {
  const parties = [interlocuteurs, boites]
    .map((noms) => [...new Set(noms.filter(Boolean))].join(", "))
    .filter(Boolean);
  return parties.length ? parties.join(" · ") : null;
}

/**
 * Les états à côté du bouton « Urgent » : ceux de la ligne, sans l'urgence —
 * qui est ce bouton — ni « Nouveau » — ouvrir la fiche, c'est l'avoir vu. Aucun
 * pour un sujet terminé ou à la corbeille, qui dit sa fin autrement.
 */
export function etatsDeFiche(sujet: {
  status: string;
  waitingForReply: boolean;
  resolutionSuggested: boolean;
}): EtatDeSujet[] {
  if (sujet.status !== "open") return [];
  return etatsDeLigne({ ...sujet, urgent: false, isNew: false }).slice(
    0,
    ETATS_VISIBLES,
  );
}
