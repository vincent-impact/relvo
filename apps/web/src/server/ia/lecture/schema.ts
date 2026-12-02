import { z } from "zod";
import { TacheProposee } from "../schemas";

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
  // 4 · Action
  taches: z.array(TacheLecture),
  action: z.enum(["a_traiter", "a_considerer", "rien_a_faire"]),
  // 5 · Résolution
  taches_reglees: z.array(z.string()),
  taches_sans_objet: z.array(z.string()),
  sujet_regle: z.boolean(),
  // Mémoire
  nature: z.enum(NATURES_LECTURE),
  actualite: z.object({ titre: z.string(), resume: z.string() }).nullable(),
  resume_sujet: z.string().nullable(),
});
export type SortieLecture = z.infer<typeof SortieLecture>;
