import {
  readTaskDecisions,
  readTaskMetadata,
  type ActionDeTache,
  type Actor,
  type EnrichedTask,
} from "@relvo/db";

// Forme PLATE d'une tâche pour TaskItem — isolée dans un module serveur-safe (pas
// de "use client") car le mapper `toTaskItemData` est appelé côté serveur (cache,
// cf. @/server/cached). Importer une VALEUR depuis un module client la
// transformerait en référence client non exécutable sur le serveur.

export type TaskItemData = {
  id: string;
  title: string;
  /** Date d'échéance « YYYY-MM-DD », ou null. */
  startDate: string | null;
  /** Heure « HH:MM », ou null. */
  startTime: string | null;
  status: string;
  sourceActor: Actor;
  overdue?: boolean;
  /** Sujet rattaché (modale : afficher/changer), ou null. */
  subjectId?: string | null;
  /** Contexte « à plat » (hors fiche sujet) : titre du sujet + interlocuteur. */
  subjectTitle?: string | null;
  contactName?: string | null;
  /** Le premier niveau du dossier du sujet : son slug et sa couleur choisie →
   *  la pastille de la tâche. */
  folderSlug?: string | null;
  folderColor?: string | null;
  /** L'icône du dossier où le sujet est rangé, et s'il l'est : le badge du sujet (M38.1). */
  folderIcon?: string | null;
  inFolder?: boolean;
  /** Où elle se range, en clair (« Le Comptoir › Clients »), et par qui et par où elle est arrivée (« Karim Benali », « WhatsApp » ou « rh@exemple.fr ») : la feuille (M38.3). */
  rangement?: string | null;
  expediteur?: string | null;
  boite?: string | null;
  /** Quand la tâche est née (ISO) : l'ancienneté d'une tâche sans date. */
  createdAt?: string;
  /** Pourquoi Relvo propose cette tâche, et d'après quoi (M7.20) — null pour une tâche de l'utilisateur ou sans raison. */
  relvo?: RelvoTaskInfo | null;
  /** Le fil dans lequel la tâche se répond d'un appui (M7.7) — ouvre le composer avec le brouillon de Relvo. */
  replyConversationId?: string | null;
  /** Les décisions que la tâche porte (05 §3.1) : ce qui reste à décider, ce qui l'est. */
  decisions?: TaskDecisionInfo[];
  /** Le message d'où la tâche vient et son fil : « Voir le message » depuis la feuille (R16). */
  sourceMessageId?: string | null;
  sourceConversationId?: string | null;
  /** La conversation que la tâche porte : c'est par elle qu'une tâche sans
   *  sujet se situe (M33.4). */
  conversationId?: string | null;
  conversationTitle?: string | null;
  conversationCanal?: "email" | "whatsapp" | null;
  /** Posée à la main, sans message d'origine : elle garde le choix de son sujet (M33.1). */
  manuelle?: boolean;
  /** Son action, la seule : ouvrir le message, décider, répondre — ou rien (M38.2). */
  action?: ActionDeTache | null;
};

export type TaskDecisionInfo = { question: string; reponse: string | null };

/** Les décisions d'une tâche, en clair, depuis sa colonne `metadata`. */
export function taskDecisionsInfo(metadata: unknown): TaskDecisionInfo[] {
  return readTaskDecisions(metadata).map((d) => ({
    question: d.question,
    reponse: d.reponse,
  }));
}

export type RelvoTaskInfo = {
  /** « le fournisseur demande un retour avant jeudi ». */
  raison: string | null;
  /** « D'après SUB-0042 · Ouverture magasin Béziers », ou null. */
  provenance: string | null;
};

/**
 * La raison et la provenance d'une tâche, en clair, depuis sa colonne
 * `metadata` (02, Task). Une tâche sans les deux rend null : rien à montrer.
 */
export function relvoTaskInfo(metadata: unknown): RelvoTaskInfo | null {
  const m = readTaskMetadata(metadata);
  if (!m) return null;
  const p = m.provenance;
  const provenance = !p
    ? null
    : p.type === "precedent"
      ? `D'après ${p.reference} · ${p.libelle}`
      : p.type === "instruction"
        ? `D'après l'instruction « ${p.libelle} »`
        : p.type === "document"
          ? `D'après le document « ${p.libelle} »`
          : `D'après ${p.libelle}`;
  const raison = m.raison.trim() || null;
  return raison || provenance ? { raison, provenance } : null;
}

/** Mappe une tâche enrichie (couche domaine) vers la forme plate de TaskItem. */
export function toTaskItemData(e: EnrichedTask): TaskItemData {
  return {
    id: e.task.id,
    title: e.task.title,
    startDate: e.task.startDate
      ? e.task.startDate.toISOString().slice(0, 10)
      : null,
    startTime: e.task.startTime
      ? e.task.startTime.toISOString().slice(11, 16)
      : null,
    status: e.task.status,
    sourceActor: e.task.sourceActor,
    overdue: e.overdue,
    subjectId: e.subjectId,
    subjectTitle: e.subjectTitle,
    contactName: e.contactName,
    folderSlug: e.folderSlug,
    folderColor: e.folderColor,
    rangement: e.rangement,
    expediteur: e.expediteur,
    boite: e.boite,
    folderIcon: e.folderIcon,
    inFolder: e.inFolder,
    createdAt: e.task.createdAt.toISOString(),
    relvo: relvoTaskInfo(e.task.metadata),
    replyConversationId: e.replyConversationId,
    decisions: taskDecisionsInfo(e.task.metadata),
    sourceMessageId: e.sourceMessageId,
    sourceConversationId: e.sourceConversationId,
    conversationId: e.conversationId,
    conversationTitle: e.conversationTitle,
    conversationCanal: e.conversationCanal,
    manuelle: e.manuelle,
    action: e.action,
  };
}
