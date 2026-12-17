import { z } from "zod";
import { ROLES_CONTACT, TacheProposee } from "../schemas";

// LA SORTIE DE LA LECTURE (M31.2) — ce que le modèle rend en UN appel : ses
// réponses aux cinq questions, puis la mémoire. Le code décide ensuite
// (`./decision`) : rien de ce qui est rendu ici n'écrit seul.
//
// Mode strict du fournisseur : tous les champs sont présents, ce qui peut
// manquer est `null` (`../schemas`).

export const NATURES_LECTURE = [
  "professionnel",
  "personnel",
  "publicite",
  "automatique",
  "indesirable",
] as const;
export type NatureLecture = (typeof NATURES_LECTURE)[number];

/** Les natures qui relèvent du bruit : elles nourrissent la série d'ignorance. */
export const NATURES_DE_BRUIT: readonly NatureLecture[] = [
  "publicite",
  "automatique",
  "indesirable",
];

/**
 * Une tâche que la lecture propose : celle que le pipeline sait déjà écrire —
 * type, date, HEURE, fin, raison, décisions avec leurs réponses suggérées —,
 * moins la provenance : la lecture ne lit ni précédent ni document.
 */
export const TacheLecture = TacheProposee.omit({ provenance: true });
export type TacheLecture = z.infer<typeof TacheLecture>;

/**
 * Ce qui fait mériter un sujet (M31.6) : cela va se suivre, cela engage, il y
 * a une pièce à garder — ou, même pour une seule tâche, la chose est urgente
 * et ses conséquences peuvent être lourdes.
 */
export const CRITERES_OUVERTURE = [
  "suivi",
  "engagement",
  "piece",
  "urgence",
] as const;

/**
 * Où en est un sujet après une lecture (M31.12) : en cours, en attente d'un
 * tiers — de qui, de quoi —, ou réglé. Relvo propose, le dirigeant valide.
 */
export const ETATS_SUJET = ["en_cours", "en_attente", "regle"] as const;

export const SortieLecture = z.object({
  /** Les nouveaux messages n'apportent rien : une politesse, un accusé, une réaction. */
  creux: z.boolean(),
  // 1 · Continuité
  continuite: z.enum(["forte", "faible", "nulle"]),
  /** Le lien cité — seulement quand la continuité est forte. */
  lien: z.string().nullable(),
  /** La référence d'un sujet précédent de la conversation que les messages reprennent. */
  precedent: z.string().nullable(),
  preuve_precedent: z.string().nullable(),
  // 2 · Liaison
  liaison_sujet: z.string().nullable(),
  liaison_force: z.enum(["fort", "faible", "nul"]),
  /** La chose commune, nommée — seulement quand le lien est fort. */
  liaison_commun: z.string().nullable(),
  // 3 · Ouverture
  merite_sujet: z.boolean(),
  critere: z.enum(CRITERES_OUVERTURE).nullable(),
  titre_sujet: z.string().nullable(),
  dossier: z.string().nullable(),
  /** À l'ouverture : un nom libre, quand aucun dossier du compte ne convient. */
  dossier_propose: z.string().nullable(),
  /** À l'ouverture : ce qui manque à Relvo pour bien suivre ce sujet, en une question. */
  question: z.string().nullable(),
  // 4 · Action
  taches: z.array(TacheLecture),
  action: z.enum(["a_traiter", "a_considerer", "rien_a_faire"]),
  /** La chose presse — sur signal explicite seulement. */
  urgent: z.boolean(),
  // 5 · Résolution
  taches_reglees: z.array(z.string()),
  taches_sans_objet: z.array(z.string()),
  /** Où en est le sujet que les messages rejoignent ou ouvrent. */
  etat_sujet: z.enum(ETATS_SUJET),
  /** De qui on attend quoi — seulement « en_attente ». */
  attente: z.string().nullable(),
  // Mémoire
  nature: z.enum(NATURES_LECTURE),
  actualite: z.object({ titre: z.string(), resume: z.string() }).nullable(),
  resume_sujet: z.string().nullable(),
  /** L'interlocuteur, tel que les messages le donnent à lire. */
  contact: z
    .object({
      prenom: z.string().nullable(),
      nom: z.string().nullable(),
      entreprise: z.string().nullable(),
      role: z.enum(ROLES_CONTACT),
      telephone: z.string().nullable(),
      email: z.string().nullable(),
    })
    .nullable(),
});
export type SortieLecture = z.infer<typeof SortieLecture>;

// LA SORTIE POUR UN GROUPE (M34.1) — les mêmes cinq questions, et deux choses
// de plus : les messages que Relvo DÉSIGNE (eux seuls entrent dans le sujet
// rejoint ou ouvert), et, sur chaque tâche, le message qui la demande.

/** Une tâche née d'un groupe dit quel message la demande : elle le suit. */
export const TacheLectureGroupe = TacheLecture.extend({
  /** Le numéro du nouveau message qui demande cette action. */
  message: z.number().int(),
});
export type TacheLectureGroupe = z.infer<typeof TacheLectureGroupe>;

/** Les réponses qui disent OÙ vont les messages : la désignation les suit dans l'objet rendu. */
const OU_VONT_LES_MESSAGES = {
  creux: true,
  continuite: true,
  lien: true,
  precedent: true,
  preuve_precedent: true,
  liaison_sujet: true,
  liaison_force: true,
  liaison_commun: true,
  merite_sujet: true,
  critere: true,
  titre_sujet: true,
  dossier: true,
  dossier_propose: true,
  question: true,
} as const;

export const SortieLectureGroupe = z.object({
  ...SortieLecture.pick(OU_VONT_LES_MESSAGES).shape,
  /** Les numéros des nouveaux messages qui parlent de la chose retenue — vide sans sujet. */
  messages_du_sujet: z.array(z.number().int()),
  ...SortieLecture.omit(OU_VONT_LES_MESSAGES).shape,
  taches: z.array(TacheLectureGroupe),
});
export type SortieLectureGroupe = z.infer<typeof SortieLectureGroupe>;

// LA SORTIE SUR UNE BOÎTE PARTAGÉE (M36.6) — les mêmes réponses, et une de
// plus, juste après « creux » : l'activité dont relèvent les messages. Elle
// n'est demandée que là ; partout ailleurs la sortie est celle d'avant, au
// champ près.

const ACTIVITE = {
  /** Le nom de l'activité dont relèvent les messages, parmi celles de la boîte. */
  activite: z.string().nullable(),
};

export const SortieLectureActivites = z.object({
  ...SortieLecture.pick({ creux: true }).shape,
  ...ACTIVITE,
  ...SortieLecture.omit({ creux: true }).shape,
});

export const SortieLectureGroupeActivites = z.object({
  ...SortieLectureGroupe.pick({ creux: true }).shape,
  ...ACTIVITE,
  ...SortieLectureGroupe.omit({ creux: true }).shape,
});

/** Une sortie de lecture, avec l'activité nommée quand la boîte est partagée. */
export type AvecActivite<S> = S & { activite?: string | null };
