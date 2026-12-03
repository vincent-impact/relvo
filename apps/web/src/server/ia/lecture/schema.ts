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
  /** À l'ouverture : les clés du registre d'étiquettes du compte qui s'appliquent. */
  etiquettes: z.array(z.string()),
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
