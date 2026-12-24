// CE QU'UNE LECTURE PROPOSE (M46.5, 05 §9.6) — les mots de ses propositions,
// pour les deux écrans qui les montrent : le dernier du parcours « Relier une
// boîte e-mail » et l'annonce de la fin d'une lecture. Pur — tenu par
// `propositions-de-lecture.test.ts`. Ce qui se propose se décide dans le
// domaine (`propositionsDeLecture`) ; ici, comment on le dit.

export type GenreDeProposition =
  | "dossier-a-ajouter"
  | "dossier-a-retirer"
  | "mot-a-ajouter"
  | "mot-a-retirer";

/** Une proposition, telle que le domaine la rend. */
export type Proposition = {
  genre: GenreDeProposition;
  nom: string;
  raison: string | null;
  /** Les sujets qui entreraient dans le dossier : ceux qui l'appellent, ceux que Relvo désigne. */
  sujets: number;
  activityId: string;
  /** La lecture qui la fait : c'est elle qui sait quels sujets ranger. */
  lectureId: string;
  icone: string | null;
};

/** Ce qu'une lecture finie propose pour l'activité qu'elle sert. */
export type PropositionsDeLaLecture = {
  activite: { id: string; nom: string; couleur: string } | null;
  constat: string | null;
  propositions: Proposition[];
};

export const AUCUNE_PROPOSITION: PropositionsDeLaLecture = {
  activite: null,
  constat: null,
  propositions: [],
};

export const MOTS_DES_PROPOSITIONS = {
  titre: "Ce que je vous propose",
  /** Devant ce que Relvo a compris de l'activité. */
  constat: (activite: string) => `Ce que j’ai compris de ${activite}`,
  groupes: {
    "dossier-a-ajouter": "Des dossiers à ajouter",
    "dossier-a-retirer": "Des dossiers qui ne servent pas",
    "mot-a-ajouter": "Des mots à ajouter à son métier",
    "mot-a-retirer": "Des mots à retirer de son métier",
  },
  /** Le geste de chaque proposition, et ce qu'il devient une fois pris. */
  gestes: {
    "dossier-a-ajouter": { mot: "Créer", fait: "Créé" },
    "dossier-a-retirer": { mot: "Retirer", fait: "Retiré" },
    "mot-a-ajouter": { mot: "Ajouter", fait: "Ajouté" },
    "mot-a-retirer": { mot: "Retirer", fait: "Retiré" },
  },
} as const satisfies {
  groupes: Record<GenreDeProposition, string>;
  gestes: Record<GenreDeProposition, { mot: string; fait: string }>;
  [autre: string]: unknown;
};

/** L'ordre où les propositions se lisent : ce qu'on ajoute, ce qu'on retire, puis les mots. */
export const ORDRE_DES_PROPOSITIONS: readonly GenreDeProposition[] = [
  "dossier-a-ajouter",
  "dossier-a-retirer",
  "mot-a-ajouter",
  "mot-a-retirer",
];

/** La clé d'une proposition : ce qu'elle ferait, à quoi. */
export function cleDeLaProposition(p: Proposition): string {
  return `${p.genre}:${p.activityId}:${p.nom.toLowerCase()}`;
}

/** Ce qu'une ligne dit sous son nom : la raison de Relvo, quand il en donne une. */
export function detailDeLaProposition(p: Proposition): string | null {
  return p.raison;
}

/**
 * Les sujets d'un dossier à ajouter : combien y entreraient, puis — le dossier
 * créé — combien y sont rangés. Rien pour un dossier qui naît vide.
 */
export function sujetsDeLaProposition(
  p: Proposition,
  faite: boolean,
): string | null {
  if (p.genre !== "dossier-a-ajouter" || p.sujets <= 0) return null;
  if (faite) {
    return p.sujets > 1 ? `${p.sujets} sujets rangés` : "1 sujet rangé";
  }
  return p.sujets > 1 ? `${p.sujets} sujets y entreront` : "1 sujet y entrera";
}

/** Ce que le bouton d'une ligne dit à qui ne voit pas l'écran. */
export function direLeGeste(p: Proposition): string {
  const mot = MOTS_DES_PROPOSITIONS.gestes[p.genre].mot;
  switch (p.genre) {
    case "dossier-a-ajouter":
      return `${mot} le dossier ${p.nom}`;
    case "dossier-a-retirer":
      return `${mot} le dossier ${p.nom}`;
    case "mot-a-ajouter":
      return `${mot} le mot ${p.nom}`;
    case "mot-a-retirer":
      return `${mot} le mot ${p.nom}`;
  }
}

/** Les propositions, rangées par genre, dans l'ordre où elles se lisent. */
export function propositionsParGenre(
  propositions: readonly Proposition[],
): { genre: GenreDeProposition; lignes: Proposition[] }[] {
  return ORDRE_DES_PROPOSITIONS.flatMap((genre) => {
    const lignes = propositions.filter((p) => p.genre === genre);
    return lignes.length > 0 ? [{ genre, lignes }] : [];
  });
}
