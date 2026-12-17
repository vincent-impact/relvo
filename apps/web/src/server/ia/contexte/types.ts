import type { Secteur } from "../produit";

// Types d'ENTRÉE du module de contexte (M7.3). Ce sont des projections
// EXPLICITES, champ par champ, jamais des entités Prisma : ce qui entre dans un
// prompt est décidé ici, et un champ ajouté en base n'y entre pas par accident
// (même réflexe que PITFALLS.md #41, côté modèle). Les chargeurs qui remplissent
// ces types depuis la base arrivent avec l'orchestration (tranche 4).
//
// Conventions : dates en ISO 8601 (chaîne), identifiants techniques absents —
// une référence lisible (`SUB-0142`) suffit au modèle et aux outils.

export type CompteContexte = {
  /** Le dirigeant, nommé comme tel — jamais présenté comme « l'entreprise ». */
  dirigeant: string;
  /** Raison sociale, quand le compte en porte une. */
  entreprise: string | null;
  /** Adresses des messageries connectées : ce sur quoi un fil a été REÇU. */
  messageries: readonly string[];
  secteurs: readonly Secteur[];
  /** Les dossiers du compte par leur chemin, en ordre d'arbre, Général exclu (M23.5). */
  domaines: readonly DomaineResume[];
  /**
   * Les ACTIVITÉS du compte, dans leur ordre, chacune avec ses dossiers par
   * nom (M36.10). Présent quand le compte en a : il se décrit alors par elles.
   */
  activites?: readonly ActiviteResume[];
  /** Instructions de « Général » — transversales, chargées pour tous les sujets. */
  instructionsGenerales: readonly InstructionContexte[];
  /** Préférences observées, recalculées depuis le journal (`02`, Account). */
  preferencesObservees: string | null;
};

export type DomaineResume = { nom: string; description: string | null };

export type ActiviteResume = {
  nom: string;
  /** Ce qu'elle fait, en quelques mots — nul quand ce n'est pas un métier. */
  metier: string | null;
  dossiers: readonly string[];
};

export type SujetResume = {
  reference: string;
  titre: string;
  /** Le sujet attend une réponse : c'est ce qui fait reconnaître un accusé ou une confirmation (`05 §1.2`). */
  enAttente?: boolean;
};

export type InstructionContexte = {
  titre: string;
  contenu: string;
  /** Le dossier de la chaîne qui la porte (M23.2) — absent pour une instruction de « Général ». */
  dossier?: string;
};

export type DocumentContexte = {
  nom: string;
  /** Le dossier de la chaîne qui le porte (M23.2). */
  dossier?: string;
  /** Étiquette posée par Relvo à la réception, si le nom n'est pas parlant. */
  etiquette: string | null;
  /** Résumé de Relvo, quand il existe — jamais le fichier entier ici. */
  resume: string | null;
};

/**
 * Couche Domaine : la CHAÎNE des dossiers du sujet (M23.2), du premier niveau
 * sous Général au dossier du sujet. Les instructions et documents sont ceux de
 * toute la chaîne, du plus général au plus précis, le plus précis en dernier.
 */
export type DomaineContexte = {
  /**
   * L'activité du sujet, quand il en a une (M36.8) : les instructions sont les
   * siennes, et `chemin` se lit « Activité › Dossier ».
   */
  activite?: string;
  /** Le dossier du sujet, le plus précis. */
  nom: string;
  /** Les noms de la chaîne, sans Général ; absent ou vide → le seul `nom`. */
  chemin?: readonly string[];
  description: string | null;
  instructions: readonly InstructionContexte[];
  documents: readonly DocumentContexte[];
};

export type MessageContexte = {
  /** « Nom <adresse> » ou identifiant brut, tel que reçu. */
  expediteur: string;
  /** ISO 8601. */
  recuLe: string;
  objet: string | null;
  contenu: string;
  sens?: "entrant" | "sortant";
  piecesJointes?: readonly { nom: string; etiquette: string | null }[];
};

export type TacheContexte = {
  titre: string;
  type: string;
  /** AAAA-MM-JJ ou null. */
  date: string | null;
  source: "relvo" | "moi";
  terminee?: boolean;
  /** ISO 8601, pour ordonner une fiche de clôture. */
  termineeLe?: string | null;
  /** Les décisions que la tâche porte, et ce que le dirigeant a répondu (`05 §3.1`). */
  decisions?: readonly { question: string; reponse: string | null }[];
};

export type ContactResume = {
  nom: string;
  entreprise: string | null;
  role: string | null;
};

/** Fiche SUJET (`05 §10.1`) — ce que Relvo relit, jamais l'historique. */
export type SujetContexte = {
  reference: string;
  titre: string;
  domaine: string | null;
  statut: "ouvert" | "validé" | "fermé";
  priorite: "normal" | "urgent";
  enAttente: boolean;
  /** Relvo a suggéré la clôture et l'utilisateur n'a pas encore tranché (`05 §5.5`). */
  resolutionSuggeree?: boolean;
  /** ISO 8601. */
  ouvertLe: string;
  situation: {
    ouOnEnEst: string | null;
    prochaineEtape: string | null;
    attente: string | null;
    /** AAAA-MM-JJ. */
    echeance: string | null;
  };
  resume: string | null;
  taches: readonly TacheContexte[];
  contacts: readonly ContactResume[];
  /** Ordonnés par horodatage croissant ; la fiche n'en garde que les derniers. */
  messages: readonly MessageContexte[];
};

/** Fiche CONTACT (`05 §10.1`). */
export type ContactContexte = {
  nom: string;
  /** Fiche automatique, créée par Relvo à l'ouverture : nom, entreprise et rôle sont à déduire du message. */
  aCompleter?: boolean;
  /** Signature du dernier message entrant — l'hygiène la retire du fil, la fiche la garde pour compléter le contact. */
  signature?: string | null;
  entreprise: string | null;
  role: string | null;
  noteRelvo: string | null;
  domaineHabituel: string | null;
  /** Délai de réponse constaté, en jours, dérivé des messages ; null si inconnu. */
  delaiReponseJours: number | null;
  sujetsOuverts: readonly SujetResume[];
  derniersValides: readonly SujetResume[];
  /** Antécédents de tri : raisons d'ignorance déjà posées sur ses fils, avec leur nombre. */
  antecedentsTri: readonly { raison: string; nombre: number }[];
};

/** Brief du COMPTE — pour l'échange, jamais pour le pipeline (`05 §10.1`). */
export type BriefCompte = {
  sujetsOuverts: number;
  sujetsUrgents: readonly SujetResume[];
  /** Les trois cases de l'accueil : aujourd'hui, sans date, en retard. */
  tachesDuJour: number;
  tachesSansDate: number;
  tachesEnRetard: number;
  /** Les tâches dont l'action est « Répondre », et « Décider ». */
  reponsesAttendues: number;
  decisionsAPrendre: number;
  conversationsATrier: number;
  /** Messages reçus depuis minuit (heure française), et sur sept jours. */
  messagesRecusAujourdhui: number;
  messagesRecus7j: number;
};

export type InstantContexte = {
  /** ISO 8601 — l'instant de l'appel, ou l'horodatage du message pour l'évaluation. */
  maintenant: string;
  /** Page d'origine, pour l'échange seulement. */
  page?: string | null;
};
