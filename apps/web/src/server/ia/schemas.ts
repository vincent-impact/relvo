import { z } from "zod";

// Ce que les sollicitations ont en commun dans leur SORTIE (M7, tranche 1) :
// les énumérés, la tâche proposée, le brouillon. Défini une fois, ici, et
// consommé par le pipeline comme par l'évaluation (`05 §11.8`). La sortie de
// la lecture en cinq questions vit avec elle (`./lecture/schema`).
//
// Contrainte du mode strict du fournisseur : tous les champs sont présents,
// aucun n'est « optionnel » — ce qui peut manquer est `null`. C'est aussi ce
// qui rend une sortie comparable d'un appel à l'autre.

/**
 * La NATURE — de quoi il s'agit, TOUJOURS posée. Cinq valeurs, pas
 * trente-six : c'est ce que l'utilisateur lit. Un domaine ne se pose que sur
 * « professionnel ».
 */
export const NATURES = [
  "professionnel",
  "publicite",
  "automatique",
  "personnel",
  "indesirable",
] as const;
export type Nature = (typeof NATURES)[number];
/**
 * Le schéma de sortie parle français, la base anglais (énumérés Prisma) : la
 * traduction se fait ici, une fois. Les valeurs de droite sont celles de
 * `TriageNature`.
 */
export const NATURE_EN_BASE = {
  professionnel: "professional",
  publicite: "advertising",
  automatique: "automatic",
  personnel: "personal",
  indesirable: "unwanted",
} as const satisfies Record<Nature, string>;
/** Miroir de `TaskKind` (Prisma) — le schéma de sortie n'importe pas le client. */
export const TYPES_TACHE = [
  "decision",
  "reply",
  "check",
  "call",
  "inform",
  "follow_up",
  "other",
] as const;
/** Miroir de `ContactRole` (Prisma). */
export const ROLES_CONTACT = [
  "supplier",
  "customer",
  "employee",
  "administration",
  "partner",
  "other",
] as const;

const dateIso = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "date au format AAAA-MM-JJ")
  .nullable();
const heure = z
  .string()
  .regex(/^\d{2}:\d{2}$/, "heure au format HH:MM")
  .nullable();

/**
 * Une DÉCISION que le message demande au dirigeant (`05 §3.1`) : portée par la
 * tâche qui se répond, affichée en formulaire dans le fil, jamais en crochets
 * dans le texte d'une réponse.
 */
export const DecisionProposee = z.object({
  question: z
    .string()
    .describe("La question, courte, telle qu'on la poserait au dirigeant."),
  precision: z
    .string()
    .nullable()
    .describe("Ce qui aide à décider — montant, délai, quantité — ou null."),
  options: z
    .array(z.string())
    .describe(
      "2 à 4 réponses possibles, complètes et courtes (« Oui, commandez », « Non »), la plus probable en premier.",
    ),
});
export type DecisionProposee = z.infer<typeof DecisionProposee>;

export const TacheProposee = z.object({
  titre: z.string(),
  type: z.enum(TYPES_TACHE),
  /** Échéance (`start_date`). Null si rien d'extractible — jamais inventée (`05 §2.5`). */
  date: dateIso,
  heure,
  date_fin: dateIso,
  heure_fin: heure,
  /** « le fournisseur demande un retour avant jeudi » (`05 §2.4`). */
  raison: z.string(),
  /** Référence du précédent ou du document d'où la tâche est déduite, sinon null. */
  provenance: z.string().nullable(),
  /** Les décisions que le message demande pour cette tâche ; vide si aucune (`05 §3.1`). */
  decisions: z
    .array(DecisionProposee)
    .describe(
      "Seulement sur une tâche qui se répond (reply, decision) et seulement si le message demande une décision au dirigeant ; vide sinon.",
    ),
});
export type TacheProposee = z.infer<typeof TacheProposee>;

/**
 * Sortie du BROUILLON (`05 §3.1`, §10.4) — la réponse rédigée, et les
 * CITATIONS : ce sur quoi elle s'appuie, parmi ce que le modèle a eu sous les
 * yeux. Portées par le schéma de sortie, jamais par une fonctionnalité
 * propriétaire — même chemin, même garantie de conformité que l'extraction.
 * Résolues ensuite contre le cadre (`pipeline/proposition.ts`,
 * `retenirSources`) : une source inconnue n'est jamais une citation.
 */
export const SortieBrouillon = z.object({
  /** La réponse seule : texte prêt à envoyer, sans objet ni signature. */
  texte: z.string(),
  /** Titres EXACTS des instructions ou documents lus, ou références de précédents, sur lesquels le texte s'appuie. Vide sinon. */
  sources: z
    .array(z.string())
    .describe(
      "Les titres EXACTS des instructions ou des documents du compte ou du domaine, ou la référence d'un précédent, dont ce texte tire une information ou une règle — rien d'autre, et vide si le texte ne s'appuie sur aucun.",
    ),
});
export type SortieBrouillon = z.infer<typeof SortieBrouillon>;
