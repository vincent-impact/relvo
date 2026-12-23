import {
  tool,
  type InferUITools,
  type ToolSet,
  type UIDataTypes,
  type UIMessage,
} from "ai";
import { z } from "zod";
import {
  completeTask,
  contactDisplayName,
  conversationsDeLaPersonne,
  createNote,
  createSubject,
  createTask,
  deleteNote,
  deleteTask,
  enrichSubjects,
  enrichTasks,
  getBriefProjection,
  getConversationCible,
  horodatageParis,
  isDomainError,
  listConversationItems,
  listFolders,
  listTasks,
  loadSubjectSheet,
  resolveSubject,
  PARTOUT,
  searchKnowledge,
  getMessageEnContexte,
  getMessagesDesignes,
  resoudrePersonne,
  searchMessages,
  searchSubjects,
  searchTasks,
  tacheDeReponseSurConversation,
  updateNote,
  updateSubject,
  updateSubjectPriority,
  updateSubjectStatus,
  updateTask,
  type Annulation,
  type ConnaissanceTrouvee,
  type Contact,
  type ConversationCible,
  type MessageEnContexte,
  type MessageTrouve,
  type Personne,
  type Origine,
  type TacheSnapshot,
  type Task,
  type TenantDb,
  cheminDe,
  createFolder,
  type FolderNode,
  listFolderOptions,
  loadFolderTree,
  moveFolder,
  resoudreDossier,
  COULEURS_ACTIVITE,
  cheminDuRangement,
  createActivity,
  createFolderInActivity,
  listActivityTree,
  moveFolderToActivity,
  reorderActivities,
  resoudreRangement,
  type RangementDit,
  ACTIONS_DE_TACHE,
  PASSAGE_ATTENDU,
  passageAttendu,
} from "@relvo/db";
import { motDeLaCase } from "@/lib/accueil";
import { type IconeDeParcours, tailleDuParcours } from "@/lib/parcours";
import { COMMENCER } from "@/lib/parcours-liste";
import { parcoursDuCompte } from "@/server/parcours";
import {
  type SubjectRowData,
  toSubjectRowData,
} from "@/components/shared/subject-row";
import { type TaskItemData, toTaskItemData } from "@/lib/task-item-data";
import type { ResultatBrouillon } from "../pipeline/brouillon";
import { instantDebutJourParis, instantFinJourParis } from "@relvo/db/temps";
import { ficheSujet } from "../contexte";
import {
  bornesPeriode,
  DATE_NUE,
  dateNueVersDate,
  HEURE_NUE,
  heureNue,
  PERIODES_TACHES,
  titreTaches,
  TYPES_TACHE,
  versCreateTaskInput,
} from "./conversions";

/**
 * Les parcours que Relvo propose dans l'échange (M46.2) : ceux de la chaîne.
 * Un test tient qu'ils sont tous au registre (`parcours-liste.test.ts`).
 */
export const PARCOURS_A_PROPOSER = [
  "decouvrir",
  "activite",
  "boite",
  "whatsapp",
  "installer",
] as const;

/** D'un parcours ouvert depuis l'échange, la croix ramène chez Relvo. */
const RETOUR_DE_L_ECHANGE = "/relvo";

// Les OUTILS de Relvo dans l'échange (M10.8, `05 §11.6`) — la palette entière :
// la lecture, et chaque geste d'écriture de l'interface. Chaque outil
// enveloppe UNE fonction du domaine — jamais une server action, jamais une
// règle réécrite — et rend une PROJECTION PRÊTE POUR L'ÉCRAN : le fil affiche
// un sujet avec la ligne de sujet, une tâche avec la ligne de tâche
// (01 §11, invariant 31), jamais une liste à puces.
//
// Un geste d'écriture porte sa PROVENANCE (`source: "chat"`, M10.13) dans le
// journal que la fonction écrit déjà, et son descripteur d'ANNULATION
// (M10.10) : ce que « Annuler » défera, par la même fonction que l'écran.
// L'acteur est le dirigeant : la tâche qu'il dicte est la sienne, Relvo n'est
// que la main.
//
// Les noms sont ceux de la conception, les descriptions parlent au modèle. Les
// arguments optionnels sont `nullable`, pas `optional` : c'est ce que le mode
// strict du fournisseur accepte.
//
// Un outil de LECTURE prend les critères que le dirigeant dit — un jour, une
// personne, un domaine, un canal, un état — jamais seulement un mot-clé
// (PITFALLS #68) : à filtres figés, le modèle invente un mot (« 2026-10-19 »,
// « email »), ne trouve rien, et le dit. Chaque critère réduit ce qui remonte.
// Un nom qui désigne PLUSIEURS contacts n'est jamais tranché en silence :
// l'outil rend les candidats, le modèle demande.

export type ContactLigne = {
  id: string;
  nom: string;
  entreprise: string | null;
  role: string | null;
  email: string | null;
  telephone: string | null;
};

export type ConversationLigne = {
  id: string;
  titre: string;
  canal: "email" | "whatsapp";
  interlocuteur: string | null;
  /** Heure française « AAAA-MM-JJ HH:MM », ou null. */
  dernierMessageLe: string | null;
  apercu: string;
  nonLus: number;
  /** Les sujets en cours dans ce fil. */
  sujets: string[];
  /** Sa boîte : « WhatsApp », « rh@exemple.fr ». */
  boite?: string;
  /** Avec une personne, un groupe de messagerie, ou un fil d'e-mails à plusieurs. */
  genre?: "personne" | "groupe" | "fil";
};

export type SortieOutil =
  | {
      type: "affaires";
      titre: string;
      sujets: SubjectRowData[];
      effaces?: number;
    }
  | {
      type: "affaire";
      sujet: SubjectRowData;
      /** La fiche en texte structuré, pour le modèle. */
      fiche: string;
      taches: TaskItemData[];
    }
  | { type: "taches"; titre: string; taches: TaskItemData[]; effaces?: number }
  | { type: "indicateurs"; lignes: { libelle: string; valeur: number }[] }
  | {
      type: "contacts";
      contacts: ContactLigne[];
      /** Posée quand un nom désigne plusieurs contacts : le modèle demande lequel. */
      precision?: string;
    }
  | { type: "contact"; contact: ContactLigne; sujets: SubjectRowData[] }
  /**
   * Une RECHERCHE de messages : de la matière pour Relvo, une ligne discrète
   * dans le fil — jamais des cartes (R19). `criteres` dit ce qui a été cherché.
   */
  | {
      type: "messages";
      messages: MessageTrouve[];
      criteres?: string;
      effaces?: number;
    }
  /** Un message relu avec ses voisins : une ligne discrète, comme une recherche. */
  | {
      type: "message";
      message: MessageTrouve;
      fil: MessageEnContexte["fil"];
    }
  /** Les messages que Relvo DÉSIGNE : les seuls qui se rendent en cartes. */
  | { type: "messages-montres"; messages: MessageTrouve[]; effaces?: number }
  | {
      type: "conversations";
      titre: string;
      conversations: ConversationLigne[];
      effaces?: number;
    }
  | { type: "memoire"; connaissances: ConnaissanceTrouvee[] }
  /** La lecture du courrier récent (M7.19), une ligne par boîte — rendue en carte vivante. */
  | { type: "lecture"; lectures: LectureLigne[] }
  // Les gestes — une phrase signée ✦, l'objet rendu, et ce que « Annuler » défait.
  // `efface` : ce que le geste a touché n'existe plus (`lib/echange-epuration`) —
  // la phrase reste, sa carte et sa porte s'en vont.
  | {
      type: "tache-creee";
      tache: TaskItemData;
      annulation: Annulation;
      efface?: true;
    }
  | {
      type: "tache-modifiee";
      tache: TaskItemData;
      annulation: Annulation;
      efface?: true;
    }
  | {
      type: "tache-cochee";
      tache: TaskItemData;
      annulation: Annulation;
      efface?: true;
    }
  | { type: "tache-supprimee"; titre: string; annulation: Annulation }
  | {
      type: "affaire-creee";
      sujet: SubjectRowData;
      annulation: Annulation;
      efface?: true;
    }
  | {
      type: "affaire-modifiee";
      sujet: SubjectRowData;
      /** Ce qui lui est arrivé, à lire après son intitulé : « est maintenant urgent », « est rangé dans Clients ». */
      geste: string;
      annulation: Annulation;
      efface?: true;
    }
  | {
      type: "brouillon";
      contact: string;
      conversationId: string;
      taskId: string;
      extrait: string;
      sources: string[];
      annulation: Annulation;
    }
  /** Un message ENVOYÉ à la demande du dirigeant — il ne s'annule pas. */
  | {
      type: "message-envoye";
      destinataire: string;
      canal: "email" | "whatsapp";
      conversationId: string;
      messageId: string;
      texte: string;
      efface?: true;
    }
  | {
      type: "note";
      geste: "créée" | "modifiée" | "supprimée";
      titre: string;
      /** Le dossier qui la porte, ou l'activité (M36.10). */
      domaine: string;
      /** Nul quand c'est une activité qui la porte, ou qu'elle vaut partout. */
      folderId: string | null;
      /** L'activité qui la porte : « Voir » ouvre ses instructions (M45.3). */
      activityId?: string;
      /** Elle n'a ni dossier ni activité : elle vaut partout (M43.7). */
      partout?: true;
      annulation: Annulation;
    }
  /** Les dossiers du compte, en ordre d'arbre, avec leur chemin (M23.7). */
  | { type: "dossiers"; dossiers: DossierLigne[] }
  /** Un dossier créé ou déplacé, un sujet rangé. */
  | {
      type: "dossier";
      geste: "créé" | "déplacé";
      nom: string;
      chemin: string;
      folderId: string;
      /** Son activité : « Voir » ouvre ses sujets. Absente dans l'arbre d'avant, qui n'a plus d'écran. */
      activityId?: string;
      annulation: Annulation;
    }
  /** Une activité créée, ou déplacée dans l'ordre des activités (M36.10). */
  | {
      type: "activite";
      geste: "créée" | "déplacée";
      nom: string;
      annulation: Annulation;
    }
  /**
   * Un PARCOURS que Relvo propose quand on lui demande comment faire (M46.2) :
   * une carte qui le nomme et l'ouvre. Il ne fait rien de lui-même.
   */
  | {
      type: "parcours-propose";
      cle: string;
      nom: string;
      icone: IconeDeParcours;
      /** « Parcours · 2 étapes » */
      dire: string;
      href: string;
      /** « Commencer », ou ce que dit le bouton d'un parcours déjà fait. */
      geste: string;
      /** Le compte a déjà ce que ce parcours fait : Relvo le dit. */
      dejaFait: boolean;
    }
  /**
   * Ce qu'un échange RELU montrait et que le nettoyage a effacé depuis (04 §11) :
   * il n'en reste que la mention, jamais le contenu.
   */
  | {
      type: "efface";
      quoi: "message" | "sujet" | "conversation";
      nombre: number;
    }
  | { type: "introuvable"; message: string }
  | { type: "erreur"; message: string };

/** Un dossier tel que l'échange le liste — ou une activité, en tête des siens (M36.10). */
export type DossierLigne = {
  id: string;
  nom: string;
  chemin: string;
  profondeur: number;
  affairesOuvertes: number;
  /** La ligne est une ACTIVITÉ : ses dossiers la suivent. */
  activite?: boolean;
  /** L'activité du dossier : sa ligne ouvre ses sujets. Absente dans l'arbre d'avant. */
  activityId?: string;
};

/** Une lecture du courrier récent, telle que la carte vivante la rend. */
export type LectureLigne = {
  boite: string;
  status: string;
  messagesImported: number;
  messagesTriaged: number;
  subjectsOpened: number;
  conversationsIgnored: number;
  candidatesTotal: number | null;
  importDone: boolean;
  stopReason: string | null;
  /** Le jour de la demande, en heure française. */
  demandeeLe: string;
};

export type ContexteOutils = {
  accountId: string;
  now: Date;
  /** La page d'origine : le sujet ouvert, par défaut de toute désignation. */
  subjectId: string | null;
  /**
   * Le compte est passé aux ACTIVITÉS (M36.10) : les outils parlent et
   * rangent en « Activité › Dossier ». Sinon, l'arbre des dossiers.
   */
  activites: boolean;
  /**
   * La rédaction d'un brouillon (M7.7), INJECTÉE : la route passe le pipeline
   * (`preparerBrouillon`), le jeu d'évaluation un simulacre — ce module reste
   * importable hors Next.
   */
  brouillon: (taskId: string) => Promise<ResultatBrouillon>;
  /**
   * L'envoi d'un message dans une conversation (05 §7.4), INJECTÉ comme le
   * brouillon : la route passe `envoyerDansConversation`, le jeu d'évaluation
   * un simulacre — rien ne part jamais d'un banc d'essai.
   */
  envoyer: (args: {
    conversationId: string;
    texte: string;
  }) => Promise<ResultatEnvoi>;
  /** Appelé dès qu'un outil a ÉCRIT : la route invalide le cache de données. */
  onEcriture?: () => void;
};

/** Ce qu'un envoi demandé à Relvo a donné : parti, ou refusé avec sa raison. */
export type ResultatEnvoi =
  | { issue: "envoye"; messageId: string }
  | { issue: "refuse"; message: string };

/** Ce que le serveur attache à un message de Relvo : le tier du tour, et ce qui l'a arrêté avant la fin. */
export type MetaRelvo = {
  tier?: "extraction" | "raisonnement";
  arret?: "plafond" | "longueur";
};

const CHAT: Origine = { source: "chat" };

const designation = {
  reference: z
    .string()
    .nullable()
    .describe(
      "La référence du sujet (« SUB-00142 »), si le dirigeant la donne.",
    ),
  titre: z
    .string()
    .nullable()
    .describe(
      "Un bout du titre du sujet, sinon. Null pour le sujet de la page ouverte.",
    ),
};

const designationTache = {
  tache_id: z
    .string()
    .nullable()
    .describe(
      "L'identifiant de la tâche, s'il est connu d'un résultat précédent.",
    ),
  tache_titre: z
    .string()
    .nullable()
    .describe(
      "Sinon, un bout de son titre ; cherchée parmi les tâches ouvertes du sujet désigné ou de la page.",
    ),
};

function erreur(e: unknown): SortieOutil {
  if (isDomainError(e)) return { type: "erreur", message: e.message };
  throw e;
}

/** Le dirigeant a dit qu'une instruction vaut partout, pas pour une activité. */
function ditPartout(domaine: string | null): boolean {
  const q = (domaine ?? "").trim().toLowerCase();
  return q === "partout" || q === "général" || q === "general";
}

/**
 * Ce que Relvo lit quand on lui demande un parcours qu'un compte en attente de
 * son passage aux activités n'a pas (M37) : la phrase du domaine est écrite
 * pour un écran — ici il faut lui dire qu'il n'y a RIEN à annoncer.
 */
const PAS_DE_PARCOURS_AVANT_LE_PASSAGE = `Refusé : aucun parcours ne se propose et aucune carte ne s'affiche. Ce compte ne crée pas encore d'activité — ses activités arrivent toutes faites, avec ses sujets rangés dedans ; il pourra en ajouter ensuite. Dis-le au dirigeant en une phrase, sans annoncer de parcours. Ce qui s'écrit pour lui à l'écran : « ${PASSAGE_ATTENDU} »`;

function introuvable(message: string): SortieOutil {
  return { type: "introuvable", message };
}

function contactLigne(c: {
  id: string;
  firstName: string | null;
  lastName: string;
  company: string | null;
  role: string | null;
  email: string | null;
  phone: string | null;
}): ContactLigne {
  return {
    id: c.id,
    nom: c.firstName ? `${c.firstName} ${c.lastName}` : c.lastName,
    entreprise: c.company,
    role: c.role,
    email: c.email,
    telephone: c.phone,
  };
}

/** Ce qu'il faut pour remettre une tâche comme elle était (annulation). */
export function snapshotTache(t: Task): TacheSnapshot {
  return {
    subjectId: t.subjectId,
    title: t.title,
    description: t.description,
    kind: t.kind,
    startDate: t.startDate ? t.startDate.toISOString().slice(0, 10) : null,
    startTime: t.startTime ? t.startTime.toISOString().slice(11, 16) : null,
    endDate: t.endDate ? t.endDate.toISOString().slice(0, 10) : null,
    endTime: t.endTime ? t.endTime.toISOString().slice(11, 16) : null,
  };
}

export function outilsRelvo(db: TenantDb, ctx: ContexteOutils) {
  const a = () => ctx.now.toISOString();
  const ecrit = () => ctx.onEcriture?.();
  /** Ce qu'un outil dit de lui au modèle, selon le monde du compte : l'arbre des dossiers, ou les activités. */
  const selon = (arbre: string, activites: string) =>
    ctx.activites ? activites : arbre;
  /** Ce que désigne l'argument `domaine` d'une lecture. */
  const domaineLu = selon(
    "le chemin ou le nom d'un dossier du compte",
    "une activité, ou un de ses dossiers (« Activité › Dossier », ou le nom du dossier s'il est seul à le porter)",
  );

  // ── Les activités (M36.10) ─────────────────────────────────────────────

  /** Les activités et leurs dossiers, en une phrase — ce que le modèle propose quand un nom ne désigne rien. */
  async function nomsDesRangements(): Promise<string> {
    return (await listActivityTree(db))
      .map((x) =>
        x.dossiers.length
          ? `${x.name} (dossiers : ${x.dossiers.map((d) => d.name).join(", ")})`
          : `${x.name} (aucun dossier)`,
      )
      .join(" ; ");
  }

  /**
   * Le rangement dit — « Activité », « Activité › Dossier », ou un dossier seul
   * à porter ce nom —, ou le message qui demande lequel (PITFALLS #68).
   */
  async function rangementDit(
    nom: string,
  ): Promise<{ rangement: RangementDit } | { message: string }> {
    const r = resoudreRangement(await listActivityTree(db), nom);
    if (r.rangement) return { rangement: r.rangement };
    if (r.candidats.length > 1) {
      return {
        message: `« ${nom.trim()} » désigne plusieurs rangements : ${r.candidats
          .map(cheminDuRangement)
          .join(" ; ")}. Demander lequel.`,
      };
    }
    return {
      message: `Aucune activité ni dossier « ${nom.trim()} ». Les activités : ${await nomsDesRangements()}.`,
    };
  }

  /**
   * L'ACTIVITÉ dite — ou celle du dossier dit. Sans nom : la seule du compte ;
   * à plusieurs, on ne devine pas, on demande.
   */
  async function activiteDite(
    nom: string | null,
    pour: string,
  ): Promise<{ activite: { id: string; name: string } } | { message: string }> {
    if (nom?.trim()) {
      const r = await rangementDit(nom);
      return "rangement" in r ? { activite: r.rangement.activite } : r;
    }
    const activites = await listActivityTree(db);
    if (activites.length === 1) {
      return { activite: { id: activites[0]!.id, name: activites[0]!.name } };
    }
    return {
      message: `Dans quelle activité ${pour} ? Le demander. Les activités : ${activites.map((x) => x.name).join(", ")}.`,
    };
  }

  /** Les activités, chacune suivie de ses dossiers, avec leurs sujets en cours. */
  async function lignesActivites(): Promise<DossierLigne[]> {
    return (await listActivityTree(db)).flatMap((x) => [
      {
        id: x.id,
        nom: x.name,
        chemin: x.name,
        profondeur: 1,
        affairesOuvertes:
          x.sansDossier.enCours + x.dossiers.reduce((n, d) => n + d.enCours, 0),
        activite: true,
      },
      ...x.dossiers.map((d) => ({
        id: d.id,
        nom: d.name,
        chemin: `${x.name} › ${d.name}`,
        profondeur: 2,
        affairesOuvertes: d.enCours,
        activityId: x.id,
      })),
    ]);
  }

  /** Le filtre d'une lecture par rangement : un dossier, ou toute une activité. */
  async function filtreDuRangement(
    nom: string | null,
  ): Promise<
    { folderId: string | null; activityId: string | null } | { message: string }
  > {
    if (!nom?.trim()) return { folderId: null, activityId: null };
    if (!ctx.activites) {
      const r = await dossierDit(nom);
      return "dossier" in r ? { folderId: r.dossier.id, activityId: null } : r;
    }
    const r = await rangementDit(nom);
    if (!("rangement" in r)) return r;
    return r.rangement.dossier
      ? { folderId: r.rangement.dossier.id, activityId: null }
      : { folderId: null, activityId: r.rangement.activite.id };
  }

  /** Le sujet désigné, ou celle de la page ; un message sinon. */
  async function sujetDesigne(args: {
    reference: string | null;
    titre: string | null;
  }): Promise<{ id: string } | { message: string }> {
    if (!args.reference && !args.titre) {
      if (ctx.subjectId) return { id: ctx.subjectId };
      return { message: "Aucun sujet désigné : demander laquelle." };
    }
    const trouve = await resolveSubject(db, args);
    return (
      trouve ?? { message: "Aucun sujet ne correspond : demander laquelle." }
    );
  }

  /**
   * LA CONVERSATION où écrire : celle qu'un identifiant désigne (rendu par
   * search_messages ou list_conversations), sinon celle de la PERSONNE dite —
   * son fil de messagerie ou sa conversation e-mail. Aucun sujet n'est requis.
   * Une personne jointe par deux canaux ne se tranche pas en silence.
   */
  async function conversationDite(args: {
    conversation_id: string | null;
    personne: string | null;
    canal: "email" | "whatsapp" | null;
  }): Promise<{ cible: ConversationCible } | { message: string }> {
    let cible: ConversationCible | null = null;
    if (args.conversation_id) {
      cible = await getConversationCible(db, args.conversation_id);
      if (!cible) {
        return { message: "Aucune conversation ne porte cet identifiant." };
      }
    } else if (args.personne?.trim()) {
      const r = await resoudrePersonne(db, {
        accountId: ctx.accountId,
        nom: args.personne,
      });
      if (!r.personne) return { message: r.message };
      const conversations = await conversationsDeLaPersonne(db, {
        personne: r.personne,
        canal: args.canal,
      });
      const par =
        args.canal === "email" ? " e-mail" : args.canal ? " WhatsApp" : "";
      if (conversations.length === 0) {
        return {
          message: `Aucune conversation${par} avec ${r.personne.nom} : je ne peux écrire que dans une conversation qui existe déjà. Le dire au dirigeant, sans ouvrir de sujet.`,
        };
      }
      if (conversations.length > 1) {
        return {
          message: `${r.personne.nom} a une conversation e-mail et une conversation WhatsApp : demander par laquelle écrire.`,
        };
      }
      cible = conversations[0]!;
    } else {
      return {
        message: "Aucune conversation désignée : demander à qui écrire.",
      };
    }
    if (cible.ignoree) {
      return {
        message: `La conversation avec ${cible.interlocuteur} est ignorée : il faut la réactiver avant d'y écrire. Le dire au dirigeant.`,
      };
    }
    return { cible };
  }

  async function lignesAffaires(ids: string[]): Promise<SubjectRowData[]> {
    if (ids.length === 0) return [];
    const rows = await db.subject.findMany({ where: { id: { in: ids } } });
    const parId = new Map(rows.map((r) => [r.id, r]));
    const ordonnes = ids.map((id) => parId.get(id)).filter((r) => r != null);
    return (await enrichSubjects(db, ordonnes)).map(toSubjectRowData);
  }

  async function ligneTache(task: Task): Promise<TaskItemData> {
    const [t] = await enrichTasks(db, [task], ctx.now);
    return toTaskItemData(t!);
  }

  /** La tâche désignée : par identifiant, sinon par titre parmi les ouvertes du sujet. */
  async function tache(args: {
    tache_id: string | null;
    tache_titre: string | null;
    reference: string | null;
    titre: string | null;
  }): Promise<Task | { message: string }> {
    if (args.tache_id) {
      const t = await db.task.findFirst({ where: { id: args.tache_id } });
      if (t) return t;
    }
    const q = args.tache_titre?.trim();
    if (!q) return { message: "Aucune tâche désignée : demander laquelle." };
    const cible =
      args.reference || args.titre || ctx.subjectId
        ? await sujetDesigne(args)
        : null;
    const subjectId = cible && "id" in cible ? cible.id : undefined;
    const t = await db.task.findFirst({
      where: {
        status: "open",
        title: { contains: q, mode: "insensitive" },
        ...(subjectId ? { subjectId } : {}),
      },
      orderBy: [{ startDate: "asc" }, { createdAt: "desc" }],
    });
    return (
      t ?? { message: `Aucune tâche ouverte « ${q} » : demander laquelle.` }
    );
  }

  /** Le dossier nommé, sinon « Général » — pour y ÉCRIRE une instruction. */
  async function domaine(nom: string | null) {
    return (
      (await domaineNomme(nom)) ??
      (await listFolders(db)).find((f) => f.isDefault) ??
      null
    );
  }

  /**
   * Le dossier que le dirigeant dit — un chemin, ou un nom quand il est seul à
   * le porter —, ou null : un repli silencieux fausserait la réponse, et un nom
   * porté par plusieurs dossiers se demande (PITFALLS #68, `dossierDit`).
   */
  async function domaineNomme(nom: string | null) {
    const q = nom?.trim();
    if (!q) return null;
    if (q.toLowerCase() === "général" || q.toLowerCase() === "general") {
      return (await listFolders(db)).find((f) => f.isDefault) ?? null;
    }
    return resoudreDossier(await loadFolderTree(db), q).dossier;
  }

  /** Le dossier dit, ou le message qui demande lequel : introuvable, ou plusieurs. */
  async function dossierDit(
    nom: string,
  ): Promise<{ dossier: FolderNode } | { message: string }> {
    const tree = await loadFolderTree(db);
    const r = resoudreDossier(tree, nom);
    if (r.dossier) return { dossier: r.dossier };
    if (r.candidats.length > 1) {
      return {
        message: `Plusieurs dossiers s'appellent « ${nom.trim()} » : ${r.candidats
          .map((c) => cheminDe(tree, c.id))
          .join(" ; ")}. Demander lequel.`,
      };
    }
    return {
      message: `Aucun dossier « ${nom.trim()} ». Les dossiers : ${await nomsDesDomaines()}.`,
    };
  }

  async function nomsDesDomaines(): Promise<string> {
    return (await listFolderOptions(db)).map((f) => f.path).join(", ");
  }

  async function lignesDossiers(): Promise<DossierLigne[]> {
    const [options, ouverts] = await Promise.all([
      listFolderOptions(db),
      db.subject.groupBy({
        by: ["folderId"],
        where: { status: "open" },
        _count: { _all: true },
      }),
    ]);
    const parDossier = new Map(ouverts.map((g) => [g.folderId, g._count._all]));
    return options.map((o) => ({
      id: o.id,
      nom: o.name,
      chemin: o.path,
      profondeur: o.depth,
      // Les sujets du dossier et de ses fils : sa portée.
      affairesOuvertes: options
        .filter((x) => x.id === o.id || x.chainIds.includes(o.id))
        .reduce((n, x) => n + (parDossier.get(x.id) ?? 0), 0),
    }));
  }

  /**
   * Les contacts qu'une désignation peut viser : chaque mot du nom dans le
   * prénom, le nom ou l'entreprise (« Karim Benali » trouve Karim Benali,
   * pas tous les Karim), une adresse, une entreprise. Les plus récents d'abord.
   */
  async function contactsCandidats(args: {
    nom?: string | null;
    email?: string | null;
    entreprise?: string | null;
  }): Promise<Contact[]> {
    const mots = (args.nom ?? "")
      .trim()
      .split(/\s+/)
      .filter((m) => m.length > 1);
    const email = args.email?.trim() || null;
    const entreprise = args.entreprise?.trim() || null;
    if (mots.length === 0 && !email && !entreprise) return [];
    return db.contact.findMany({
      where: {
        AND: [
          ...mots.map((mot) => ({
            OR: [
              { firstName: { contains: mot, mode: "insensitive" as const } },
              { lastName: { contains: mot, mode: "insensitive" as const } },
              { company: { contains: mot, mode: "insensitive" as const } },
            ],
          })),
          ...(email
            ? [
                {
                  OR: [
                    {
                      email: { contains: email, mode: "insensitive" as const },
                    },
                    { additionalEmails: { has: email.toLowerCase() } },
                  ],
                },
              ]
            : []),
          ...(entreprise
            ? [
                {
                  company: {
                    contains: entreprise,
                    mode: "insensitive" as const,
                  },
                },
              ]
            : []),
        ],
      },
      orderBy: { updatedAt: "desc" },
      take: 6,
    });
  }

  /**
   * UN contact, ou ce qui empêche de le choisir : aucun, ou plusieurs — un
   * nom complet qui correspond exactement à un seul candidat tranche.
   */
  async function contactUnique(args: {
    nom?: string | null;
    email?: string | null;
    entreprise?: string | null;
  }): Promise<
    | { contact: Contact }
    | { contact: null; candidats: Contact[]; message: string }
  > {
    const candidats = await contactsCandidats(args);
    if (candidats.length === 1) return { contact: candidats[0]! };
    const nom = args.nom?.trim().toLowerCase();
    const exacts = nom
      ? candidats.filter((c) => contactDisplayName(c).toLowerCase() === nom)
      : [];
    if (exacts.length === 1) return { contact: exacts[0]! };
    if (candidats.length === 0) {
      const dit = args.nom ?? args.email ?? args.entreprise ?? "";
      return {
        contact: null,
        candidats,
        message: `Aucun contact « ${dit.trim()} ».`,
      };
    }
    return {
      contact: null,
      candidats,
      message: `Plusieurs contacts correspondent : ${candidats
        .map(
          (c) => contactDisplayName(c) + (c.company ? ` (${c.company})` : ""),
        )
        .join(", ")}. Demander lequel.`,
    };
  }

  /**
   * Une instruction, par son titre d'abord, sinon par son contenu — avec son
   * DOMICILE : le dossier qui la porte, ou l'activité (M36.10).
   */
  async function note(titre: string) {
    const q = titre.trim();
    const include = {
      folder: { select: { id: true, name: true } },
      activity: { select: { id: true, name: true } },
    };
    const instruction = { kind: "note" } as const;
    const n =
      (await db.knowledgeDocument.findFirst({
        where: { ...instruction, name: { contains: q, mode: "insensitive" } },
        include,
      })) ??
      (await db.knowledgeDocument.findFirst({
        where: {
          ...instruction,
          content: { contains: q, mode: "insensitive" },
        },
        include,
        orderBy: { updatedAt: "desc" },
      }));
    if (!n) return null;
    // Sans dossier ni activité, elle vaut partout (M43.7).
    const domicile = n.folder ?? n.activity;
    return {
      ...n,
      domicile: {
        nom: domicile?.name ?? PARTOUT,
        folderId: n.folder?.id ?? null,
        activityId: n.folder ? null : (n.activity?.id ?? null),
        partout: !domicile,
      },
    };
  }

  const outils = {
    // ── Lecture ──────────────────────────────────────────────────────────
    list_subjects: tool({
      description:
        "Liste les sujets du dirigeant. `filtre` : urgentes, ou en_attente (celles qui attendent une réponse). `statut` : ouvertes (défaut), validees, fermees, toutes. `recherche` : des mots du titre ou du résumé. `domaine` : " +
        domaineLu +
        " — avec tout ce qu'il contient. `contact` : le nom d'un contact (« mes sujets avec Karim »). `depuis` / `jusquAu` : des jours AAAA-MM-JJ en heure française sur la dernière activité (« ce qui a bougé cette semaine » ; la date du jour est dans le contexte). Sans critère : les sujets ouverts, urgentes d'abord. Ce qui est à trier : list_conversations.",
      inputSchema: z.object({
        filtre: z.enum(["urgentes", "en_attente"]).nullable(),
        statut: z
          .enum(["ouvertes", "validees", "fermees", "toutes"])
          .nullable(),
        recherche: z.string().nullable(),
        domaine: z.string().nullable(),
        contact: z.string().nullable(),
        depuis: z.string().regex(DATE_NUE).nullable(),
        jusquAu: z.string().regex(DATE_NUE).nullable(),
        limite: z.number().int().min(1).max(20).nullable(),
      }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          const rangement = await filtreDuRangement(args.domaine);
          if ("message" in rangement) return introuvable(rangement.message);
          let contactId: string | null = null;
          if (args.contact) {
            const c = await contactUnique({ nom: args.contact });
            if (!c.contact) return introuvable(c.message);
            contactId = c.contact.id;
          }
          const rows = await searchSubjects(db, {
            recherche: args.recherche,
            statut: args.statut,
            urgentes: args.filtre === "urgentes",
            enAttente: args.filtre === "en_attente",
            ...rangement,
            contactId,
            depuis: args.depuis,
            jusquAu: args.jusquAu,
            limite: args.limite ?? 10,
          });
          const titre =
            args.filtre === "urgentes"
              ? "Sujets urgents"
              : args.filtre === "en_attente"
                ? "Sujets en attente"
                : args.statut === "validees"
                  ? "Sujets terminés"
                  : args.statut === "fermees"
                    ? "Sujets à la corbeille"
                    : args.statut === "toutes"
                      ? "Sujets"
                      : "Sujets ouverts";
          return {
            type: "affaires",
            titre,
            sujets: (await enrichSubjects(db, rows)).map(toSubjectRowData),
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    get_subject: tool({
      description:
        "Lit la fiche d'un sujet : situation, résumé, tâches, contacts, derniers messages. À appeler avant de résumer, d'expliquer où en est un sujet, ou de répondre sur son contenu. Sans référence ni titre : le sujet de la page ouverte.",
      inputSchema: z.object(designation),
      execute: async (args): Promise<SortieOutil> => {
        try {
          const cible = await sujetDesigne(args);
          if ("message" in cible) return introuvable(cible.message);
          const [sheet, rows, taches] = await Promise.all([
            loadSubjectSheet(db, cible.id, { messages: 3 }),
            lignesAffaires([cible.id]),
            listTasks(db, { subjectId: cible.id, limit: 50 }),
          ]);
          const vivantes = taches.items.filter((t) => t.status !== "deleted");
          return {
            type: "affaire",
            sujet: rows[0]!,
            fiche: ficheSujet(sheet.sujet, { messages: 3 }),
            taches: (await enrichTasks(db, vivantes, ctx.now)).map(
              toTaskItemData,
            ),
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    list_tasks: tool({
      description:
        "Les tâches du dirigeant et ses rendez-vous, telles que l'accueil les montre. `periode` : aujourd_hui, demain, semaine (d'aujourd'hui à dimanche), en_retard, sans_date (« À faire » : les tâches sans date), sujet (toutes celles d'un sujet). Chaque tâche rendue dit où elle se range (`rangement` : son activité, puis le dossier de son sujet), ce qu'elle propose (`action` : repondre, decider, ouvrir-le-message — une seule, ou rien pour une tâche que le dirigeant a posée lui-même) et, sans sujet, la personne qu'elle concerne (`contactName`). `action` : seulement celles qui portent cette action — « à qui je dois répondre » (repondre), « qu'est-ce que j'ai à décider » (decider) ; c'est elle, et non `type`, qui dit ce qui est attendu du dirigeant. `activite` : seulement les tâches d'une activité, par son nom. Pour « lundi », « la semaine prochaine », « en novembre » : des jours explicites `depuis` / `jusquAu` (AAAA-MM-JJ, calculés depuis la date du jour du contexte), qui l'emportent sur la période. Sans période ni jours : toutes les tâches ouvertes, par échéance, les sans-date en dernier. `statut` faites : ce qui a été coché, les jours portant alors sur le jour où la tâche a été faite (« qu'est-ce que j'ai fait hier »). `type`, la nature de la tâche : call = appeler, reply = répondre, decision, check = vérifier, follow_up = relancer, inform, other. `recherche` : des mots du titre. Un sujet désigné (référence ou titre) limite à ses tâches. Les identifiants rendus servent à modifier, cocher ou supprimer une tâche ensuite.",
      inputSchema: z.object({
        periode: z.enum(PERIODES_TACHES).nullable(),
        depuis: z.string().regex(DATE_NUE).nullable(),
        jusquAu: z.string().regex(DATE_NUE).nullable(),
        statut: z.enum(["ouvertes", "faites"]).nullable(),
        type: z.enum(TYPES_TACHE).nullable(),
        action: z.enum(ACTIONS_DE_TACHE).nullable(),
        activite: z.string().nullable(),
        recherche: z.string().nullable(),
        ...designation,
        limite: z.number().int().min(1).max(30).nullable(),
      }),
      execute: async ({
        periode,
        depuis,
        jusquAu,
        statut,
        type,
        action,
        activite: nomActivite,
        recherche,
        limite,
        ...args
      }): Promise<SortieOutil> => {
        try {
          let subjectId: string | null = null;
          if (periode === "sujet" || args.reference || args.titre) {
            const cible = await sujetDesigne(args);
            if ("message" in cible) return introuvable(cible.message);
            subjectId = cible.id;
          }
          // Une activité dite : ses tâches, avec ou sans sujet. Un compte qui
          // n'a pas d'activités n'en a aucune à nommer.
          let activityId: string | null = null;
          if (nomActivite?.trim() && ctx.activites) {
            const r = await activiteDite(nomActivite, "chercher");
            if (!("activite" in r)) return introuvable(r.message);
            activityId = r.activite.id;
          }
          const bornes = bornesPeriode(periode, ctx.now, { depuis, jusquAu });
          const rows = await searchTasks(
            db,
            {
              recherche,
              ...bornes,
              type,
              statut,
              subjectId,
              activityId,
              action,
              limite: limite ?? 20,
            },
            ctx.now,
          );
          return {
            type: "taches",
            titre: titreTaches(periode, statut),
            taches: (await enrichTasks(db, rows, ctx.now)).map(toTaskItemData),
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    get_kpis: tool({
      description:
        "Les compteurs du jour : sujets ouverts, urgents, les trois compteurs de tâches de l'accueil (aujourd'hui, à faire sans date, en retard), les réponses attendues et les décisions à prendre, conversations à trier, messages reçus aujourd'hui et sur sept jours. Pour une question chiffrée.",
      inputSchema: z.object({}),
      execute: async (): Promise<SortieOutil> => {
        try {
          const b = await getBriefProjection(db, ctx.now);
          return {
            type: "indicateurs",
            lignes: [
              { libelle: "Sujets ouverts", valeur: b.sujetsOuverts },
              { libelle: "Sujets urgents", valeur: b.sujetsUrgents.length },
              // Les trois cases de l'accueil, dans leurs mots, puis ce que
              // leurs lignes proposent.
              { libelle: motDeLaCase("aujourdhui"), valeur: b.tachesDuJour },
              { libelle: motDeLaCase("afaire"), valeur: b.tachesSansDate },
              { libelle: motDeLaCase("retard"), valeur: b.tachesEnRetard },
              { libelle: "Réponses attendues", valeur: b.reponsesAttendues },
              { libelle: "Décisions à prendre", valeur: b.decisionsAPrendre },
              {
                libelle: "Conversations à trier",
                valeur: b.conversationsATrier,
              },
              {
                libelle: "Messages reçus aujourd'hui",
                valeur: b.messagesRecusAujourdhui,
              },
              {
                libelle: "Messages reçus sur sept jours",
                valeur: b.messagesRecus7j,
              },
            ],
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    list_contacts: tool({
      description:
        "Cherche dans l'annuaire : par nom, entreprise, adresse ou numéro. Sans recherche, les contacts récents.",
      inputSchema: z.object({
        recherche: z.string().nullable(),
        limite: z.number().int().min(1).max(20).nullable(),
      }),
      execute: async ({ recherche, limite }): Promise<SortieOutil> => {
        try {
          const q = recherche?.trim();
          const rows = await db.contact.findMany({
            where: q
              ? {
                  OR: [
                    { firstName: { contains: q, mode: "insensitive" } },
                    { lastName: { contains: q, mode: "insensitive" } },
                    { company: { contains: q, mode: "insensitive" } },
                    { email: { contains: q, mode: "insensitive" } },
                    { phone: { contains: q, mode: "insensitive" } },
                  ],
                }
              : undefined,
            orderBy: { updatedAt: "desc" },
            take: limite ?? 10,
          });
          return { type: "contacts", contacts: rows.map(contactLigne) };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    get_contact: tool({
      description:
        "La fiche d'un contact et ses sujets ouverts : par son nom (prénom, nom, ou les deux), son adresse ou son entreprise — au moins l'un des trois. Si plusieurs contacts correspondent, l'outil les rend tous : demander lequel, ne pas choisir.",
      inputSchema: z.object({
        nom: z.string().nullable(),
        email: z.string().nullable(),
        entreprise: z.string().nullable(),
      }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          const r = await contactUnique(args);
          if (!r.contact) {
            if (r.candidats.length === 0) return introuvable(r.message);
            return {
              type: "contacts",
              contacts: r.candidats.map(contactLigne),
              precision: r.message,
            };
          }
          const c = r.contact;
          const sujets = await db.subject.findMany({
            where: { status: "open", contactIds: { has: c.id } },
            orderBy: { lastActivityAt: "desc" },
            take: 10,
          });
          return {
            type: "contact",
            contact: contactLigne(c),
            sujets: (await enrichSubjects(db, sujets)).map(toSubjectRowData),
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    search_messages: tool({
      description:
        "Cherche dans les messages reçus et envoyés. Le résultat est pour TOI : le dirigeant n'en voit rien tant que tu n'as pas désigné un message avec show_messages. `personne` : le nom que le dirigeant dit (« Olivier », « Karim Benali »), une adresse ou un numéro — TOUJOURS la poser quand il nomme quelqu'un, jamais dans `recherche` : elle borne la recherche à ses messages et à ses conversations, tous canaux confondus, et ses derniers messages remontent même si aucun ne porte les mots. Si le nom désigne plusieurs personnes, l'outil rend les candidats : demander laquelle. `recherche` : les mots du SUJET cherché (« sauce curry retour ») — accents et pluriels indifférents, le message qui porte le plus de mots sort en premier, et `motsPortes` dit lesquels chaque message porte ; jamais une date, un nom de personne ni « email ». `depuis` / `jusquAu` : des jours AAAA-MM-JJ en heure française, pour « aujourd'hui », « hier », « cette semaine » (la date du jour est dans le contexte). `sens` : entrant (ce qu'il a reçu) ou sortant. `canal` : email ou whatsapp, seulement si le dirigeant le dit. `non_lus` : seulement les messages reçus non lus. Un sujet désigné (référence ou titre) limite à ses messages. Sans aucun critère : les derniers messages. Les horodatages rendus sont à l'heure française. Si rien ne correspond, ne retire pas la personne pour élargir : dis que tu ne trouves pas.",
      inputSchema: z.object({
        personne: z.string().nullable(),
        recherche: z.string().nullable(),
        depuis: z.string().regex(DATE_NUE).nullable(),
        jusquAu: z.string().regex(DATE_NUE).nullable(),
        sens: z.enum(["entrant", "sortant"]).nullable(),
        canal: z.enum(["email", "whatsapp"]).nullable(),
        non_lus: z.boolean().nullable(),
        affaire_reference: designation.reference,
        affaire_titre: designation.titre,
        limite: z.number().int().min(1).max(20).nullable(),
      }),
      execute: async ({
        personne: nomDit,
        recherche,
        depuis,
        jusquAu,
        sens,
        canal,
        non_lus: nonLus,
        affaire_reference: reference,
        affaire_titre: titre,
        limite,
      }): Promise<SortieOutil> => {
        try {
          let subjectId: string | null = null;
          if (reference || titre) {
            const cible = await resolveSubject(db, { reference, titre });
            if (!cible) {
              return introuvable(
                "Aucun sujet ne correspond : demander laquelle.",
              );
            }
            subjectId = cible.id;
          }
          // La personne AVANT le texte : un nom dit devient une personne, ou
          // des candidats que le modèle soumet au dirigeant.
          let personne: Personne | null = null;
          if (nomDit?.trim()) {
            const r = await resoudrePersonne(db, {
              accountId: ctx.accountId,
              nom: nomDit,
            });
            if (!r.personne) return introuvable(r.message);
            personne = r.personne;
          }
          return {
            type: "messages",
            criteres: [personne?.nom, recherche?.trim() || null]
              .filter(Boolean)
              .join(" · "),
            messages: await searchMessages(db, {
              accountId: ctx.accountId,
              recherche,
              depuis: depuis ? instantDebutJourParis(depuis) : null,
              jusquA: jusquAu ? instantFinJourParis(jusquAu) : null,
              personne,
              sens,
              canal,
              subjectId,
              nonLus,
              limite: limite ?? 10,
            }),
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    get_message: tool({
      description:
        "Relit UN message trouvé (son `id`, rendu par search_messages) : son texte en entier et ses voisins dans la conversation, du plus ancien au plus récent. Pour vérifier que tu tiens le bon avant d'en parler ou d'y répondre — un message court ne se comprend qu'avec ce qui le précède. Le dirigeant n'en voit rien.",
      inputSchema: z.object({ id: z.string().uuid() }),
      execute: async ({ id }): Promise<SortieOutil> => {
        try {
          const lu = await getMessageEnContexte(db, id);
          if (!lu)
            return introuvable("Aucun message ne porte cet identifiant.");
          return { type: "message", message: lu.message, fil: lu.fil };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    show_messages: tool({
      description:
        "MONTRE au dirigeant les messages que tu retiens, en cartes qu'il peut ouvrir : `ids`, leurs identifiants rendus par search_messages, dans l'ordre où tu veux les montrer. C'est le seul moyen qu'il voie un message — désigne seulement ceux qui répondent à sa question (un seul s'il cherche un message précis), jamais toute une recherche, et rien si aucun ne convient.",
      inputSchema: z.object({
        ids: z.array(z.string().uuid()).min(1).max(10),
      }),
      execute: async ({ ids }): Promise<SortieOutil> => {
        try {
          const messages = await getMessagesDesignes(db, ids);
          if (messages.length === 0) {
            return introuvable("Aucun message ne porte ces identifiants.");
          }
          return { type: "messages-montres", messages };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    list_conversations: tool({
      description:
        "Les conversations du dirigeant, la plus récente d'abord. `filtre` : a_trier (défaut — aucun sujet ne couvre leur dernier message : c'est ce que « à trier » veut dire), suivies (couvertes par un sujet), ignorees. `canal` : email ou whatsapp. Pour « qu'est-ce qui est à trier », « mes conversations WhatsApp ». Pour chercher dans le contenu, ou les messages d'une personne : search_messages.",
      inputSchema: z.object({
        filtre: z.enum(["a_trier", "suivies", "ignorees"]).nullable(),
        canal: z.enum(["email", "whatsapp"]).nullable(),
        limite: z.number().int().min(1).max(20).nullable(),
      }),
      execute: async ({ filtre, canal, limite }): Promise<SortieOutil> => {
        try {
          const filter =
            filtre === "suivies"
              ? "followed"
              : filtre === "ignorees"
                ? "ignored"
                : "unsorted";
          const page = await listConversationItems(db, {
            filter,
            ...(canal ? { channelType: canal } : {}),
            limit: limite ?? 10,
          });
          return {
            type: "conversations",
            titre:
              filtre === "suivies"
                ? "Conversations suivies"
                : filtre === "ignorees"
                  ? "Conversations ignorées"
                  : "Conversations à trier",
            conversations: page.items.map((c) => ({
              id: c.id,
              titre: c.title,
              canal: c.channelType,
              interlocuteur: c.interlocutorName ?? c.interlocutorRaw,
              dernierMessageLe: c.lastMessageAt
                ? horodatageParis(c.lastMessageAt)
                : null,
              apercu: c.preview,
              nonLus: c.unreadCount,
              sujets: c.sujets.map((s) => s.title),
              boite: c.boite,
              genre: c.genre,
            })),
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    search_knowledge: tool({
      description:
        "Cherche dans la mémoire de Relvo : les instructions du dirigeant (ses règles) et les documents qu'il a déposés. `recherche` : des mots. `domaine` : " +
        selon(
          "le chemin ou le nom d'un dossier du compte",
          "une activité — ses instructions sont les siennes, pas celles d'une autre",
        ) +
        ". `genre` : instructions ou documents. Sans critère : toute la Mémoire, la plus récente d'abord. Pour « qu'est-ce que je t'ai dit sur… », « quelles sont mes règles », « le document sur… ». Une instruction désactivée est rendue avec `active: false` : elle existe mais ne s'applique pas.",
      inputSchema: z.object({
        recherche: z.string().nullable(),
        domaine: z.string().nullable(),
        genre: z.enum(["instructions", "documents"]).nullable(),
        limite: z.number().int().min(1).max(20).nullable(),
      }),
      execute: async ({
        recherche,
        domaine: nomDomaine,
        genre,
        limite,
      }): Promise<SortieOutil> => {
        try {
          let folderId: string | null = null;
          let activityId: string | null = null;
          if (nomDomaine && ctx.activites) {
            // Dans une activité, ce qui se sait est à l'activité, pas à un dossier.
            const r = await activiteDite(nomDomaine, "chercher");
            if (!("activite" in r)) return introuvable(r.message);
            activityId = r.activite.id;
          } else if (nomDomaine) {
            const r = await dossierDit(nomDomaine);
            if (!("dossier" in r)) return introuvable(r.message);
            folderId = r.dossier.id;
          }
          return {
            type: "memoire",
            connaissances: await searchKnowledge(db, {
              recherche,
              folderId,
              activityId,
              genre,
              limite: limite ?? 10,
            }),
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    get_mail_reading: tool({
      description:
        "Où en est la lecture du courrier récent d'une boîte e-mail (celle que Relvo fait dès qu'une boîte est reliée) : en attente, en cours, terminée, arrêtée au garde-fou ; messages lus, fils lus sur le total, sujets ouverts, messages mis de côté. `boite` : le nom ou l'adresse d'une boîte, si le dirigeant la nomme ; sans critère, la dernière lecture de chaque boîte. Pour « où en es-tu de la lecture », « tu as fini de lire mes mails ? », « combien de sujets tu as ouvertes en lisant ».",
      inputSchema: z.object({
        boite: z.string().nullable(),
      }),
      execute: async ({ boite }): Promise<SortieOutil> => {
        try {
          const canaux = await db.channel.findMany({
            where: {
              type: "email",
              ...(boite?.trim()
                ? {
                    OR: [
                      { name: { contains: boite.trim(), mode: "insensitive" } },
                      {
                        identifier: {
                          contains: boite.trim(),
                          mode: "insensitive",
                        },
                      },
                    ],
                  }
                : {}),
            },
            orderBy: { createdAt: "asc" },
            include: {
              catchups: { orderBy: { requestedAt: "desc" }, take: 1 },
            },
          });
          if (boite?.trim() && canaux.length === 0) {
            return introuvable(`Aucune boîte « ${boite.trim()} ».`);
          }
          const lectures: LectureLigne[] = canaux
            .filter((c) => c.catchups[0])
            .map((c) => {
              const r = c.catchups[0]!;
              return {
                boite: c.name,
                status: r.status,
                messagesImported: r.messagesImported,
                messagesTriaged: r.messagesTriaged,
                subjectsOpened: r.subjectsOpened,
                conversationsIgnored: r.conversationsIgnored,
                candidatesTotal: r.candidatesTotal,
                importDone: r.importDone,
                stopReason: r.stopReason,
                demandeeLe: horodatageParis(r.requestedAt),
              };
            });
          if (lectures.length === 0) {
            return introuvable(
              "Aucune lecture du courrier : aucune boîte e-mail reliée, ou pas encore lue.",
            );
          }
          return { type: "lecture", lectures };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    propose_parcours: tool({
      description:
        "PROPOSE au dirigeant le PARCOURS qui fait ce qu'il demande, quand il demande COMMENT faire une de ces choses — une carte s'affiche, avec un bouton qui l'ouvre. `parcours` : `boite` (relier une boîte e-mail, en ajouter une), `whatsapp` (relier WhatsApp), `activite` (créer une activité, avec ses dossiers), `installer` (installer Relvo sur son téléphone, recevoir ou activer les notifications), `decouvrir` (ce que Relvo fait, revoir la présentation). Tu ne relies ni n'installes rien toi-même, et tu ne décris pas les étapes : le parcours les montre, et c'est le dirigeant qui l'ouvre — dis en une phrase ce qui l'attend, pas que tu l'ouvres. Si `dejaFait` revient vrai, c'est déjà fait sur son compte : dis-le, le parcours se rejoue s'il le veut. Seulement pour ces demandes-là.",
      inputSchema: z.object({
        parcours: z.enum(PARCOURS_A_PROPOSER),
      }),
      execute: async ({ parcours }): Promise<SortieOutil> => {
        try {
          // La chaîne seule : une mise à jour ne se propose pas, elle s'annonce.
          const lignes = await parcoursDuCompte(
            db,
            { createdAt: ctx.now },
            RETOUR_DE_L_ECHANGE,
          );
          const ligne = lignes.find((l) => l.parcours.cle === parcours);
          if (!ligne) {
            // « Créer une activité » ne se propose pas à un compte qui attend
            // son passage (M37) : Relvo dit pourquoi — un refus, dit pour lui,
            // sans quoi il annonce un parcours qu'aucune carte ne montre.
            return (await passageAttendu(db))
              ? { type: "erreur", message: PAS_DE_PARCOURS_AVANT_LE_PASSAGE }
              : introuvable("Ce parcours n'existe pas.");
          }
          return {
            type: "parcours-propose",
            cle: ligne.parcours.cle,
            nom: ligne.parcours.nom,
            icone: ligne.parcours.icone,
            dire: tailleDuParcours(ligne.parcours),
            href: ligne.href,
            geste: ligne.geste ?? COMMENCER,
            dejaFait: ligne.fait,
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    // ── Tâches ───────────────────────────────────────────────────────────
    create_task: tool({
      description:
        "Crée une tâche pour le dirigeant — ou un RENDEZ-VOUS, qui est une tâche avec une date et une heure. Rattachée à un sujet si elle est désignée ou si la page en ouvre une ; sinon sans sujet. Les dates et heures sont en heure française, telles que le dirigeant les dit.",
      inputSchema: z.object({
        titre: z
          .string()
          .describe("Court, à l'infinitif : « Rappeler le plombier »."),
        date: z
          .string()
          .nullable()
          .describe(
            "AAAA-MM-JJ, calculée depuis la date du jour ; null sans date dite.",
          ),
        heure: z
          .string()
          .nullable()
          .describe("HH:MM en heure française ; null sans heure dite."),
        heure_fin: z
          .string()
          .nullable()
          .describe("HH:MM, si une fin est dite."),
        type: z
          .enum(TYPES_TACHE)
          .nullable()
          .describe(
            "call = appeler, reply = répondre, decision, check = vérifier, follow_up = relancer, inform, other.",
          ),
        description: z.string().nullable(),
        affaire_reference: designation.reference,
        affaire_titre: designation.titre,
        activite: z
          .string()
          .nullable()
          .describe(
            "Pour une tâche SANS sujet, quand le compte a plusieurs activités : le nom de celle où la poser. Null sinon — la tâche d'un sujet prend la sienne.",
          ),
      }),
      execute: async ({
        affaire_reference: reference,
        affaire_titre: titreAffaire,
        activite: nomActivite,
        ...args
      }): Promise<SortieOutil> => {
        try {
          let subjectId: string | null = ctx.subjectId;
          if (reference || titreAffaire) {
            const s = await resolveSubject(db, {
              reference,
              titre: titreAffaire,
            });
            if (!s) {
              return introuvable(
                "Aucun sujet ne correspond : demander laquelle, ou créer la tâche sans sujet.",
              );
            }
            subjectId = s.id;
          }
          // Sans sujet, dans un compte passé aux activités : la tâche en a une.
          let activityId: string | null = null;
          if (!subjectId && ctx.activites) {
            const r = await activiteDite(nomActivite, "poser cette tâche");
            if (!("activite" in r)) return introuvable(r.message);
            activityId = r.activite.id;
          }
          const task = await createTask(
            db,
            {
              ...versCreateTaskInput(args, subjectId),
              ...(activityId ? { activityId } : {}),
            },
            CHAT,
          );
          ecrit();
          return {
            type: "tache-creee",
            tache: await ligneTache(task),
            annulation: { type: "tache", id: task.id, a: a() },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    update_task: tool({
      description:
        "Modifie une tâche : son titre, sa date, son heure (déplacer un rendez-vous), ou retire sa date. Ce qui n'est pas donné ne change pas.",
      inputSchema: z.object({
        ...designationTache,
        ...designation,
        nouveau_titre: z.string().nullable(),
        date: z.string().nullable().describe("AAAA-MM-JJ ; null = inchangée."),
        heure: z.string().nullable().describe("HH:MM ; null = inchangée."),
        heure_fin: z.string().nullable(),
        retirer_date: z
          .boolean()
          .nullable()
          .describe(
            "true pour retirer la date et l'heure : la tâche devient flottante.",
          ),
      }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          const t = await tache(args);
          if ("message" in t) return introuvable(t.message);
          const avant = snapshotTache(t);
          const date =
            args.date && DATE_NUE.test(args.date) ? args.date : avant.startDate;
          const heure =
            args.heure && HEURE_NUE.test(args.heure)
              ? args.heure
              : avant.startTime;
          const fin =
            args.heure_fin && HEURE_NUE.test(args.heure_fin)
              ? args.heure_fin
              : avant.endTime;
          const retirer = args.retirer_date === true;
          const apres = await updateTask(
            db,
            t.id,
            {
              ...(args.nouveau_titre?.trim()
                ? { title: args.nouveau_titre.trim() }
                : {}),
              startDate: retirer ? null : dateNueVersDate(date),
              startTime: retirer ? null : heureNue(date, heure),
              endDate: null,
              endTime: retirer ? null : heureNue(date, fin),
            },
            CHAT,
          );
          ecrit();
          return {
            type: "tache-modifiee",
            tache: await ligneTache(apres),
            annulation: {
              type: "tache-modifiee",
              id: t.id,
              precedent: avant,
              a: a(),
            },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    mark_task_done: tool({
      description:
        "Coche une tâche : le dirigeant dit qu'elle est faite. La dernière tâche cochée d'un sujet peut la régler.",
      inputSchema: z.object({ ...designationTache, ...designation }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          const t = await tache(args);
          if ("message" in t) return introuvable(t.message);
          const faite = await completeTask(db, t.id, "user", undefined, CHAT);
          ecrit();
          return {
            type: "tache-cochee",
            tache: await ligneTache(faite),
            annulation: { type: "tache-cochee", id: t.id, a: a() },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    mark_task_deleted: tool({
      description:
        "Supprime une tâche que le dirigeant ne veut plus voir. Seulement sur demande explicite.",
      inputSchema: z.object({ ...designationTache, ...designation }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          const t = await tache(args);
          if ("message" in t) return introuvable(t.message);
          const avant = snapshotTache(t);
          await deleteTask(db, t.id, CHAT);
          ecrit();
          return {
            type: "tache-supprimee",
            titre: t.title,
            annulation: {
              type: "tache-supprimee",
              id: t.id,
              precedent: avant,
              a: a(),
            },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    // ── Dossiers (M23.7) et activités (M36.10) — par les fonctions de l'interface ──
    list_folders: tool({
      description: selon(
        "Liste les dossiers du dirigeant, en arbre, avec leur chemin (« Clients › Franchises ») et le nombre de sujets ouverts qu'ils contiennent. Pour « quels dossiers j'ai ? », « où est rangé… ». Inutile avant de créer, déplacer ou ranger : ces outils disent eux-mêmes quand un dossier manque ou qu'un nom en désigne plusieurs.",
        "Liste les ACTIVITÉS du dirigeant, dans leur ordre, chacune suivie de ses dossiers (« Activité › Dossier »), avec le nombre de sujets en cours. Pour « quelles activités j'ai ? », « quels dossiers j'ai ? », « où est rangé… ». Inutile avant de créer, déplacer ou ranger : ces outils disent eux-mêmes quand un nom ne désigne rien, ou plusieurs choses.",
      ),
      inputSchema: z.object({}),
      execute: async (): Promise<SortieOutil> => {
        try {
          return {
            type: "dossiers",
            dossiers: ctx.activites
              ? await lignesActivites()
              : await lignesDossiers(),
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    create_folder: tool({
      description: selon(
        "Crée un dossier à la demande EXPLICITE du dirigeant (« crée un dossier Franchises dans Clients ») — jamais de ta propre initiative. `dans` : le chemin ou le nom du dossier père, ou null pour un dossier de premier niveau. Trois niveaux au plus.",
        "Crée un dossier dans une activité, à la demande EXPLICITE du dirigeant (« crée un dossier Fournisseurs dans Le Comptoir ») — jamais de ta propre initiative. `dans` : le nom de l'activité ; null si le compte n'en a qu'une. Un dossier ne contient pas d'autre dossier.",
      ),
      inputSchema: z.object({
        nom: z.string(),
        dans: z.string().nullable(),
      }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          if (ctx.activites) {
            const r = await activiteDite(args.dans, "créer ce dossier");
            if (!("activite" in r)) return introuvable(r.message);
            const f = await createFolderInActivity(db, {
              activityId: r.activite.id,
              name: args.nom.trim(),
            });
            ecrit();
            return {
              type: "dossier",
              geste: "créé",
              nom: f.name,
              chemin: `${r.activite.name} › ${f.name}`,
              folderId: f.id,
              activityId: r.activite.id,
              annulation: { type: "dossier", id: f.id, a: a() },
            };
          }
          let parentId: string | null = null;
          if (args.dans) {
            const r = await dossierDit(args.dans);
            if (!("dossier" in r)) return introuvable(r.message);
            parentId = r.dossier.id;
          }
          const f = await createFolder(db, { name: args.nom.trim(), parentId });
          ecrit();
          const tree = await loadFolderTree(db);
          return {
            type: "dossier",
            geste: "créé",
            nom: f.name,
            chemin: cheminDe(tree, f.id),
            folderId: f.id,
            annulation: { type: "dossier", id: f.id, a: a() },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    move_folder: tool({
      description: selon(
        "Range un dossier dans un autre, avec tout ce qu'il contient (« mets Narbonne dans Franchises »). `dossier` : le chemin ou le nom du dossier à déplacer. `dans` : le chemin ou le nom du père, ou null pour le remonter au premier niveau.",
        "Change un dossier d'activité, avec les sujets qu'il contient (« mets le dossier Traiteur dans Coaching »). `dossier` : « Activité › Dossier », ou son nom s'il est seul à le porter. `dans` : le nom de l'activité d'arrivée — jamais null, jamais un dossier : un dossier ne se range pas dans un autre.",
      ),
      inputSchema: z.object({
        dossier: z.string(),
        dans: z.string().nullable(),
      }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          if (ctx.activites) {
            const dit = await rangementDit(args.dossier);
            if (!("rangement" in dit)) return introuvable(dit.message);
            const { dossier, activite: depart } = dit.rangement;
            if (!dossier) {
              return introuvable(
                `« ${depart.name} » est une activité, pas un dossier : pour changer l'ordre des activités, move_activity.`,
              );
            }
            if (!args.dans?.trim()) {
              return introuvable(
                "Dans quelle activité ranger ce dossier ? Le demander.",
              );
            }
            const arrivee = await activiteDite(args.dans, "ranger ce dossier");
            if (!("activite" in arrivee)) return introuvable(arrivee.message);
            const f = await moveFolderToActivity(
              db,
              dossier.id,
              arrivee.activite.id,
              CHAT,
            );
            ecrit();
            return {
              type: "dossier",
              geste: "déplacé",
              nom: f.name,
              chemin: `${arrivee.activite.name} › ${f.name}`,
              folderId: f.id,
              activityId: arrivee.activite.id,
              annulation: {
                type: "dossier-change-d-activite",
                id: f.id,
                precedent: depart.id,
                a: a(),
              },
            };
          }
          const cible = await dossierDit(args.dossier);
          if (!("dossier" in cible)) return introuvable(cible.message);
          let parentId: string | null = null;
          if (args.dans) {
            const r = await dossierDit(args.dans);
            if (!("dossier" in r)) return introuvable(r.message);
            parentId = r.dossier.id;
          }
          const precedent = cible.dossier.parentId;
          const f = await moveFolder(db, cible.dossier.id, parentId, CHAT);
          ecrit();
          const tree = await loadFolderTree(db);
          return {
            type: "dossier",
            geste: "déplacé",
            nom: f.name,
            chemin: cheminDe(tree, f.id),
            folderId: f.id,
            annulation: {
              type: "dossier-deplace",
              id: f.id,
              precedent,
              a: a(),
            },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    // ── Activités (M36.10) — proposés seulement à un compte qui en a ───────
    create_activity: tool({
      description:
        "Crée une ACTIVITÉ — une entreprise, un projet du dirigeant — à sa demande EXPLICITE (« crée une activité Coaching ») — jamais de ta propre initiative. `couleur` : une de la palette, ou null pour la première encore libre. `metier` : ce qu'elle fait, en quelques mots, s'il le dit ; null sinon. Elle se pose en dernier.",
      inputSchema: z.object({
        nom: z.string(),
        couleur: z.enum(COULEURS_ACTIVITE).nullable(),
        metier: z.string().nullable(),
      }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          const prises = new Set(
            (await listActivityTree(db)).map((x) => x.color),
          );
          const cree = await createActivity(db, {
            name: args.nom.trim(),
            color:
              args.couleur ??
              COULEURS_ACTIVITE.find((c) => !prises.has(c)) ??
              COULEURS_ACTIVITE[0],
            metier: args.metier?.trim() || null,
          });
          ecrit();
          return {
            type: "activite",
            geste: "créée",
            nom: cree.name,
            annulation: { type: "activite", id: cree.id, a: a() },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    move_activity: tool({
      description:
        "Change l'ORDRE des activités (« mets Coaching en premier », « passe Le Comptoir après Coaching »). `activite` : celle qu'on déplace. `avant` : le nom de l'activité devant laquelle la poser, ou null pour la mettre en dernier. L'ordre est celui de toutes les listes ; ranger un sujet ou un dossier dans une activité, c'est move_subject et move_folder.",
      inputSchema: z.object({
        activite: z.string(),
        avant: z.string().nullable(),
      }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          const dite = await activiteDite(args.activite, "déplacer");
          if (!("activite" in dite)) return introuvable(dite.message);
          const ordre = (await listActivityTree(db)).map((x) => x.id);
          const sansElle = ordre.filter((id) => id !== dite.activite.id);
          let position = sansElle.length;
          if (args.avant?.trim()) {
            const repere = await activiteDite(args.avant, "la poser");
            if (!("activite" in repere)) return introuvable(repere.message);
            if (repere.activite.id === dite.activite.id) {
              return introuvable(
                "Une activité ne se pose pas devant elle-même : demander devant laquelle.",
              );
            }
            position = sansElle.indexOf(repere.activite.id);
          }
          sansElle.splice(position, 0, dite.activite.id);
          await reorderActivities(db, sansElle);
          ecrit();
          return {
            type: "activite",
            geste: "déplacée",
            nom: dite.activite.name,
            annulation: { type: "activites-ordre", precedent: ordre, a: a() },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    move_subject: tool({
      description: selon(
        "Range un sujet dans un dossier (« mets le sujet Narbonne dans Franchises », « classe ça dans Fournisseurs »). `domaine` : le chemin ou le nom du dossier, ou null pour la sortir de tout dossier.",
        "Range un sujet : dans une autre activité (« passe ce sujet dans Coaching » — il y arrive sans dossier), ou dans un dossier (« classe ça dans Fournisseurs » — il prend l'activité du dossier). `domaine` : le nom de l'activité, « Activité › Dossier », ou le nom d'un dossier s'il est seul à le porter ; null pour le sortir de son dossier — il reste dans son activité.",
      ),
      inputSchema: z.object({
        ...designation,
        domaine: z.string().nullable(),
      }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          const cible = await sujetDesigne(args);
          if (!("id" in cible)) return introuvable(cible.message);
          if (ctx.activites) {
            let vers: RangementDit | null = null;
            if (args.domaine?.trim()) {
              const r = await rangementDit(args.domaine);
              if (!("rangement" in r)) return introuvable(r.message);
              vers = r.rangement;
            }
            const avant = await db.subject.findFirst({
              where: { id: cible.id },
              select: { folderId: true, activityId: true },
            });
            const s = await updateSubject(
              db,
              cible.id,
              vers?.dossier
                ? { folderId: vers.dossier.id }
                : vers
                  ? { activityId: vers.activite.id, folderId: null }
                  : { folderId: null },
              CHAT,
            );
            ecrit();
            return {
              type: "affaire-modifiee",
              geste: vers
                ? `est rangé dans ${cheminDuRangement(vers)}`
                : "est sorti de son dossier",
              sujet: (await lignesAffaires([s.id]))[0]!,
              annulation: {
                type: "affaire-rangee",
                id: s.id,
                precedent: avant?.folderId ?? null,
                ...(avant?.activityId ? { activite: avant.activityId } : {}),
                a: a(),
              },
            };
          }
          let folderId: string | null = null;
          if (args.domaine) {
            const r = await dossierDit(args.domaine);
            if (!("dossier" in r)) return introuvable(r.message);
            folderId = r.dossier.id;
          }
          const avant = await db.subject.findFirst({
            where: { id: cible.id },
            select: { folderId: true },
          });
          const s = await updateSubject(db, cible.id, { folderId }, CHAT);
          ecrit();
          const tree = await loadFolderTree(db);
          return {
            type: "affaire-modifiee",
            geste: folderId
              ? `est rangé dans ${cheminDe(tree, folderId)}`
              : "est sorti de son dossier",
            sujet: (await lignesAffaires([s.id]))[0]!,
            annulation: {
              type: "affaire-rangee",
              id: s.id,
              precedent: avant?.folderId ?? null,
              a: a(),
            },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    // ── Sujets ─────────────────────────────────────────────────────────
    create_subject: tool({
      description: selon(
        "Ouvre un sujet à la demande du dirigeant : un titre court orienté métier, un dossier du compte s'il convient, un contact connu s'il est nommé, un résumé d'une phrase.",
        "Ouvre un sujet à la demande du dirigeant : un titre court orienté métier, son activité — et un de ses dossiers s'il convient —, un contact connu s'il est nommé, un résumé d'une phrase. Un sujet a toujours une activité : si le compte en a plusieurs et que rien ne dit laquelle, demande-la.",
      ),
      inputSchema: z.object({
        titre: z.string(),
        domaine: z
          .string()
          .nullable()
          .describe(
            selon(
              "Le chemin ou le nom d'un dossier du compte, ou null.",
              "L'activité, « Activité › Dossier », ou le nom d'un dossier s'il est seul à le porter ; null si le compte n'a qu'une activité.",
            ),
          ),
        contact: z
          .string()
          .nullable()
          .describe("Le nom d'un contact de l'annuaire, ou null."),
        resume: z.string().nullable(),
      }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          // Dans un compte passé aux activités, un sujet naît dans la sienne.
          let ou: { activityId: string; folderId: string | null } | null = null;
          if (ctx.activites) {
            if (args.domaine?.trim()) {
              const r = await rangementDit(args.domaine);
              if (!("rangement" in r)) return introuvable(r.message);
              ou = {
                activityId: r.rangement.activite.id,
                folderId: r.rangement.dossier?.id ?? null,
              };
            } else {
              const r = await activiteDite(null, "ouvrir ce sujet");
              if (!("activite" in r)) return introuvable(r.message);
              ou = { activityId: r.activite.id, folderId: null };
            }
          }
          const f =
            !ctx.activites && args.domaine ? await domaine(args.domaine) : null;
          let c: Contact | null = null;
          if (args.contact) {
            const r = await contactUnique({ nom: args.contact });
            if (!r.contact && r.candidats.length > 0) {
              return introuvable(r.message);
            }
            c = r.contact;
          }
          const s = await createSubject(
            db,
            {
              title: args.titre.trim(),
              summary: args.resume?.trim() || null,
              // « Général » ne contient jamais de sujet (invariant 42).
              folderId: ou ? ou.folderId : f && !f.isDefault ? f.id : null,
              ...(ou ? { activityId: ou.activityId } : {}),
              contactIds: c ? [c.id] : [],
            },
            CHAT,
          );
          ecrit();
          return {
            type: "affaire-creee",
            sujet: (await lignesAffaires([s.id]))[0]!,
            annulation: { type: "affaire", id: s.id, a: a() },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    update_subject_status: tool({
      description:
        "Change l'état d'un sujet à la demande du dirigeant : validee = le terminer (c'est fait) ; fermee = le mettre à la corbeille ; rouverte = le remettre en cours. Jamais de ta propre initiative.",
      inputSchema: z.object({
        ...designation,
        statut: z.enum(["validee", "fermee", "rouverte"]),
      }),
      execute: async ({ statut, ...args }): Promise<SortieOutil> => {
        try {
          const cible = await sujetDesigne(args);
          if ("message" in cible) return introuvable(cible.message);
          const avant = await db.subject.findFirst({
            where: { id: cible.id },
            select: { status: true },
          });
          const status =
            statut === "validee"
              ? "validated"
              : statut === "fermee"
                ? "closed"
                : "open";
          await updateSubjectStatus(db, cible.id, status, "user", CHAT);
          ecrit();
          return {
            type: "affaire-modifiee",
            sujet: (await lignesAffaires([cible.id]))[0]!,
            geste:
              statut === "validee"
                ? "est terminé"
                : statut === "fermee"
                  ? "est à la corbeille"
                  : "est remis en cours",
            annulation: {
              type: "statut",
              id: cible.id,
              precedent: avant?.status ?? "open",
              a: a(),
            },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    update_subject_priority: tool({
      description:
        "Marque un sujet urgent, ou lui retire l'urgence. L'urgent est rare : seulement à la demande du dirigeant.",
      inputSchema: z.object({ ...designation, urgent: z.boolean() }),
      execute: async ({ urgent, ...args }): Promise<SortieOutil> => {
        try {
          const cible = await sujetDesigne(args);
          if ("message" in cible) return introuvable(cible.message);
          const avant = await db.subject.findFirst({
            where: { id: cible.id },
            select: { priority: true },
          });
          await updateSubjectPriority(
            db,
            cible.id,
            urgent ? "urgent" : "normal",
            "user",
            CHAT,
          );
          ecrit();
          return {
            type: "affaire-modifiee",
            sujet: (await lignesAffaires([cible.id]))[0]!,
            geste: urgent ? "est maintenant urgent" : "n’est plus urgent",
            annulation: {
              type: "priorite",
              id: cible.id,
              precedent: avant?.priority ?? "normal",
              a: a(),
            },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    update_subject_summary: tool({
      description:
        "Récrit le résumé d'un sujet (une à deux phrases : de quoi il s'agit), à la demande du dirigeant ou quand il te dicte une précision à retenir sur le sujet.",
      inputSchema: z.object({ ...designation, resume: z.string() }),
      execute: async ({ resume, ...args }): Promise<SortieOutil> => {
        try {
          const cible = await sujetDesigne(args);
          if ("message" in cible) return introuvable(cible.message);
          const avant = await db.subject.findFirst({
            where: { id: cible.id },
            select: { summary: true },
          });
          await updateSubject(db, cible.id, { summary: resume.trim() }, CHAT);
          ecrit();
          return {
            type: "affaire-modifiee",
            sujet: (await lignesAffaires([cible.id]))[0]!,
            geste: "a un nouveau texte",
            annulation: {
              type: "resume",
              id: cible.id,
              precedent: avant?.summary ?? null,
              a: a(),
            },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    // ── Brouillon ────────────────────────────────────────────────────────
    create_message_draft: tool({
      description:
        "Prépare une RÉPONSE, ou un message : il se dépose dans la zone de réponse de la conversation, le dirigeant le relit et l'envoie lui-même — rien n'est envoyé. Pour « prépare », « rédige », « réponds-lui » quand il ne demande pas l'envoi. Désigne la conversation par la PERSONNE (`personne`, et `canal` s'il le dit) — l'outil trouve lui-même sa conversation directe, inutile de chercher avant —, par `conversation_id` (rendu par search_messages ou list_conversations ; le seul moyen de désigner un groupe), ou par un sujet (référence ou titre ; sans rien, celui de la page). Une conversation suffit : AUCUN sujet n'est nécessaire, n'en ouvre jamais un pour y déposer une réponse. `consigne` : ce que le message doit dire.",
      inputSchema: z.object({
        ...designation,
        personne: z
          .string()
          .nullable()
          .describe("Le nom que le dirigeant dit, une adresse ou un numéro."),
        canal: z.enum(["email", "whatsapp"]).nullable(),
        conversation_id: z.string().uuid().nullable(),
        consigne: z
          .string()
          .nullable()
          .describe(
            "Ce que la réponse doit dire, en une phrase : « relancer sur la livraison », « accepter le devis ».",
          ),
      }),
      execute: async ({
        consigne,
        personne,
        canal,
        conversation_id,
        ...args
      }): Promise<SortieOutil> => {
        try {
          const titre = consigne?.trim()
            ? `Répondre : ${consigne.trim()}`
            : "Répondre au contact";
          let t: Task;
          let destinataire: string | null = null;
          if (personne?.trim() || conversation_id) {
            // Dans la conversation de la personne, avec ou sans sujet : la
            // tâche de réponse s'accroche à son dernier message.
            const r = await conversationDite({
              conversation_id,
              personne,
              canal,
            });
            if ("message" in r) return introuvable(r.message);
            const { cible } = r;
            const tache = await tacheDeReponseSurConversation(
              db,
              { cible, titre },
              CHAT,
            );
            if (!tache) {
              return introuvable(
                `La conversation avec ${cible.interlocuteur} ne porte encore aucun message : rien à quoi répondre.`,
              );
            }
            destinataire = cible.aPlusieurs ? cible.titre : cible.interlocuteur;
            t = tache;
          } else {
            const cible = await sujetDesigne(args);
            if ("message" in cible) {
              return introuvable(
                `${cible.message} Ou désigner la personne à qui écrire : un sujet n'est pas nécessaire.`,
              );
            }
            const ouverte = await db.task.findFirst({
              where: {
                subjectId: cible.id,
                status: "open",
                kind: { in: ["reply", "decision"] },
              },
              orderBy: [{ createdAt: "desc" }],
            });
            t =
              ouverte ??
              (await createTask(
                db,
                {
                  subjectId: cible.id,
                  title: titre,
                  kind: "reply",
                  sourceActor: "user",
                },
                CHAT,
              ));
          }
          ecrit();
          const r = await ctx.brouillon(t.id);
          if (r.issue !== "redige" && r.issue !== "reutilise") {
            const motif =
              r.issue === "decisions-en-attente"
                ? "Cette réponse attend d'abord une décision du dirigeant, dans la conversation."
                : r.issue === "desactive" ||
                    r.issue === "inference-indisponible"
                  ? "Je ne peux pas rédiger pour l'instant."
                  : destinataire
                    ? `La conversation avec ${destinataire} est trouvée, mais la rédaction de la réponse a échoué. Le dire, sans chercher ailleurs.`
                    : "Je n'ai pas pu préparer cette réponse : aucune conversation ne porte ce sujet, ou la rédaction a échoué. Désigner la personne à qui écrire plutôt que le sujet.";
            return { type: "erreur", message: motif };
          }
          const conversationId = await db.action
            .findFirst({
              where: { id: r.actionId },
              select: { payload: true },
            })
            .then((x) => {
              const p = x?.payload as { conversationId?: string } | null;
              return p?.conversationId ?? null;
            });
          if (!conversationId) {
            return {
              type: "erreur",
              message:
                "La réponse est prête mais aucune conversation ne la porte.",
            };
          }
          if (!destinataire) {
            const sujet = t.subjectId
              ? await db.subject.findFirst({
                  where: { id: t.subjectId },
                  select: { contactIds: true },
                })
              : null;
            const c = sujet?.contactIds[0]
              ? await db.contact.findFirst({
                  where: { id: sujet.contactIds[0] },
                })
              : null;
            destinataire = c ? contactLigne(c).nom : "le contact";
          }
          return {
            type: "brouillon",
            contact: destinataire,
            conversationId,
            taskId: t.id,
            extrait:
              r.contenu.length > 280
                ? `${r.contenu.slice(0, 280)}…`
                : r.contenu,
            sources: r.sources,
            annulation: { type: "brouillon", actionId: r.actionId, a: a() },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    send_message: tool({
      description:
        "ENVOIE un message, pour de bon, dans une conversation qui existe — WhatsApp ou e-mail. SEULEMENT quand le dirigeant demande l'envoi (« envoie », « envoie-lui », « dis-lui que… ») : jamais de toi-même, jamais pour « prépare » ou « rédige » (create_message_draft). `texte` : le message EXACT qui part, sans rien autour. Un texte qu'il a dicté part tel quel. Un texte que TU as rédigé ne part qu'après qu'il l'a lu en entier dans le fil et qu'il a dit oui — sauf s'il t'a demandé d'envoyer sans le lui montrer ; s'il corrige, c'est le texte corrigé qui part. Désigne la conversation par la PERSONNE (`personne`, et `canal` s'il le dit) : l'outil trouve lui-même sa conversation directe, celle où elle a écrit en dernier — inutile de chercher avant. Un groupe, ou un fil à plusieurs, ne se désigne que par `conversation_id`. Aucun sujet n'est nécessaire, n'en ouvre pas. Un message parti ne se rattrape pas : dans le doute sur le destinataire, le canal ou le texte, demande au lieu d'envoyer. Si l'outil refuse, dis pourquoi, sans réessayer autrement.",
      inputSchema: z.object({
        personne: z
          .string()
          .nullable()
          .describe("Le nom que le dirigeant dit, une adresse ou un numéro."),
        canal: z.enum(["email", "whatsapp"]).nullable(),
        conversation_id: z.string().uuid().nullable(),
        texte: z.string().min(1).describe("Le message exact à envoyer."),
      }),
      execute: async ({
        personne,
        canal,
        conversation_id,
        texte,
      }): Promise<SortieOutil> => {
        try {
          const r = await conversationDite({
            conversation_id,
            personne,
            canal,
          });
          if ("message" in r) return introuvable(r.message);
          const { cible } = r;
          const envoi = await ctx.envoyer({
            conversationId: cible.id,
            texte,
          });
          if (envoi.issue !== "envoye") {
            return { type: "erreur", message: envoi.message };
          }
          ecrit();
          return {
            type: "message-envoye",
            destinataire: cible.aPlusieurs ? cible.titre : cible.interlocuteur,
            canal: cible.canal,
            conversationId: cible.id,
            messageId: envoi.messageId,
            texte: texte.trim(),
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    // ── Mémoire ──────────────────────────────────────────────────────────
    create_knowledge_note: tool({
      description: selon(
        "Écrit une instruction dans un dossier (la mémoire de Relvo), à la demande du dirigeant : une règle qu'il veut que tu appliques (« les devis au-dessus de 5 000 € passent par moi »). Dans un dossier du compte (son chemin ou son nom), sinon dans « Général » — une instruction donnée à un dossier vaut pour tout ce qu'il contient.",
        "Écrit une instruction (la mémoire de Relvo), à la demande du dirigeant : une règle qu'il veut que tu appliques (« les devis au-dessus de 5 000 € passent par moi »). Pour une ACTIVITÉ, elle vaut pour tout ce qui s'y range, et pour elle seule : `domaine` est le nom de l'activité. S'il dit qu'elle vaut partout, pour tout, toujours : `domaine` est « partout ». Null si le compte n'a qu'une activité — à plusieurs, et s'il n'a dit ni l'une ni « partout », demande.",
      ),
      inputSchema: z.object({
        titre: z.string(),
        contenu: z.string(),
        domaine: z.string().nullable(),
      }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          if (ctx.activites && ditPartout(args.domaine)) {
            // Sans dossier ni activité : elle vaut partout (M43.7).
            const n = await createNote(
              db,
              { name: args.titre.trim(), content: args.contenu.trim() },
              CHAT,
            );
            ecrit();
            return {
              type: "note",
              geste: "créée",
              titre: n.name,
              domaine: PARTOUT,
              folderId: null,
              partout: true,
              annulation: { type: "note", id: n.id, a: a() },
            };
          }
          if (ctx.activites) {
            const r = await activiteDite(
              args.domaine,
              "écrire cette instruction",
            );
            if (!("activite" in r)) return introuvable(r.message);
            const n = await createNote(
              db,
              {
                activityId: r.activite.id,
                name: args.titre.trim(),
                content: args.contenu.trim(),
              },
              CHAT,
            );
            ecrit();
            return {
              type: "note",
              geste: "créée",
              titre: n.name,
              domaine: r.activite.name,
              folderId: null,
              activityId: r.activite.id,
              annulation: { type: "note", id: n.id, a: a() },
            };
          }
          const f = await domaine(args.domaine);
          if (!f)
            return {
              type: "erreur",
              message: "Aucun dossier pour accueillir l'instruction.",
            };
          const n = await createNote(
            db,
            {
              folderId: f.id,
              name: args.titre.trim(),
              content: args.contenu.trim(),
            },
            CHAT,
          );
          ecrit();
          return {
            type: "note",
            geste: "créée",
            titre: n.name,
            domaine: f.name,
            folderId: f.id,
            annulation: { type: "note", id: n.id, a: a() },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    update_knowledge_note: tool({
      description:
        "Modifie une instruction, désignée par son titre : nouveau titre ou nouveau contenu.",
      inputSchema: z.object({
        titre: z.string().describe("Le titre actuel, ou un bout."),
        nouveau_titre: z.string().nullable(),
        contenu: z.string().nullable(),
      }),
      execute: async (args): Promise<SortieOutil> => {
        try {
          const n = await note(args.titre);
          if (!n)
            return introuvable(`Aucune instruction « ${args.titre.trim()} ».`);
          const precedent = { name: n.name, content: n.content };
          const apres = await updateNote(
            db,
            n.id,
            {
              ...(args.nouveau_titre?.trim()
                ? { name: args.nouveau_titre.trim() }
                : {}),
              ...(args.contenu !== null
                ? { content: args.contenu.trim() }
                : {}),
            },
            CHAT,
          );
          ecrit();
          return {
            type: "note",
            geste: "modifiée",
            titre: apres.name,
            domaine: n.domicile.nom,
            folderId: n.domicile.folderId,
            ...(n.domicile.activityId
              ? { activityId: n.domicile.activityId }
              : {}),
            ...(n.domicile.partout ? { partout: true as const } : {}),
            annulation: { type: "note-modifiee", id: n.id, precedent, a: a() },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),

    delete_knowledge_note: tool({
      description:
        "Supprime une instruction, désignée par son titre. Seulement sur demande explicite.",
      inputSchema: z.object({ titre: z.string() }),
      execute: async ({ titre }): Promise<SortieOutil> => {
        try {
          const n = await note(titre);
          if (!n) return introuvable(`Aucune instruction « ${titre.trim()} ».`);
          await deleteNote(db, n.id, CHAT);
          ecrit();
          return {
            type: "note",
            geste: "supprimée",
            titre: n.name,
            domaine: n.domicile.nom,
            folderId: n.domicile.folderId,
            ...(n.domicile.activityId
              ? { activityId: n.domicile.activityId }
              : {}),
            annulation: {
              type: "note-supprimee",
              precedent: {
                folderId: n.domicile.folderId,
                activityId: n.domicile.activityId,
                name: n.name,
                content: n.content,
              },
              a: a(),
            },
          };
        } catch (e) {
          return erreur(e);
        }
      },
    }),
  } satisfies ToolSet;

  // Un compte encore dans l'arbre des dossiers n'a pas d'activité à créer ni
  // à ordonner : ces outils ne lui sont pas montrés. Le type reste le même —
  // c'est celui des messages du fil, qui ne dépend pas du compte.
  if (!ctx.activites) {
    const sans: Partial<typeof outils> = outils;
    delete sans.create_activity;
    delete sans.move_activity;
  }
  return outils;
}

export type OutilsRelvo = ReturnType<typeof outilsRelvo>;
export type OutilsRelvoUI = InferUITools<OutilsRelvo>;

/** Le message de l'interface, typé par la palette : le fil sait quel outil a rendu quoi. */
export type RelvoUIMessage = UIMessage<MetaRelvo, UIDataTypes, OutilsRelvoUI>;
