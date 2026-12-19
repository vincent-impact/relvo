import { Prisma } from "../generated/prisma/client";
import {
  AbsorptionStatus,
  Actor,
  ChannelType,
  ContactRole,
  ContactStatus,
  KnowledgeKind,
  MessageDirection,
  SubjectStatus,
  TaskKind,
  TaskStatus,
} from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { contactDisplayName } from "./contacts";
import { texteDuSujet } from "./sujet-texte";
import { avecLaCitation, mentionsLisibles } from "./annuaire-messagerie";
import { assertFound } from "./errors";
import { arbreOrdonne, chaineDe } from "./folders";
import { EVENT_TYPES, logEvent } from "./events";
import { secteursDuCompte } from "./metiers";
import { readTaskDecisions } from "./tasks";
import { getSenderProfile } from "./triage";

// LA FICHE D'UN SUJET (M7, tranche 5) — ce que Relvo LIT d'un sujet, de son
// dossier, de son contact et du compte avant de rédiger un brouillon ou de
// répondre dans l'échange, et ce qu'il a le droit d'écrire sur la fiche d'un
// contact. L'assemblage du contexte et l'appel vivent dans l'application ; ici
// ne vivent que les lectures et les écritures, testées contre la base.
//
//   1. Les PROJECTIONS sont explicites, champ par champ — jamais une entité
//      Prisma. Elles sont le miroir structurel des types du module de contexte.
//   2. UN CONTACT VÉRIFIÉ N'EST JAMAIS RÉÉCRIT. Relvo complète la fiche qu'il
//      a lui-même créée (statut `auto`) ; sur une fiche que l'utilisateur a
//      vérifiée, il ne pose que le rôle si aucun n'est écrit — la correction
//      l'emporte toujours (04 §10).

// ─────────────────────────────────────────────────────────────
// Les projections
// ─────────────────────────────────────────────────────────────

/** Miroir structurel de `CompteContexte` (application). */
export type SheetAccountProjection = {
  /** Le dirigeant, nommé comme tel — jamais présenté comme « l'entreprise ». */
  dirigeant: string;
  /** Raison sociale ; le compte n'en porte pas encore. */
  entreprise: string | null;
  /** Adresses des boîtes et numéros des messageries actifs : ce sur quoi le fil a été REÇU. */
  messageries: string[];
  secteurs: ("food" | "construction" | "other")[];
  domaines: { nom: string; description: string | null }[];
  /**
   * Les ACTIVITÉS du compte, dans leur ordre, chacune avec ses dossiers par
   * nom (M36.10). Présent quand le compte en a : c'est alors par elles qu'il
   * se décrit, et `domaines` porte les mêmes dossiers en « Activité › Dossier ».
   */
  activites?: { nom: string; metier: string | null; dossiers: string[] }[];
  instructionsGenerales: { titre: string; contenu: string }[];
  preferencesObservees: string | null;
};

/** Miroir structurel de `MessageContexte` (application). */
export type SheetMessageProjection = {
  expediteur: string;
  recuLe: string;
  objet: string | null;
  contenu: string;
  sens: "entrant" | "sortant";
};

/** Miroir structurel de `TacheContexte` (application). */
export type SheetTaskProjection = {
  titre: string;
  type: string;
  /** AAAA-MM-JJ ou null. */
  date: string | null;
  source: "relvo" | "moi";
  terminee: boolean;
  termineeLe: string | null;
  /** Les décisions que la tâche porte, et ce que le dirigeant a répondu (05 §3.1). */
  decisions?: { question: string; reponse: string | null }[];
};

/** Miroir structurel de `SujetContexte` (application), plus ce que l'écriture doit savoir. */
export type SheetSubjectProjection = {
  id: string;
  reference: string;
  titre: string;
  domaine: string | null;
  folderId: string | null;
  proposedFolder: string | null;
  statut: "ouvert" | "validé" | "fermé";
  priorite: "normal" | "urgent";
  enAttente: boolean;
  /** Relvo a suggéré la clôture et l'utilisateur n'a pas encore tranché (05 §5.5). */
  resolutionSuggeree: boolean;
  ouvertLe: string;
  situation: {
    attente: string | null;
    echeance: string | null;
  };
  /** Le texte du sujet : celui de l'utilisateur s'il a écrit le sien (M40.2). */
  resume: string | null;
  taches: SheetTaskProjection[];
  contacts: { nom: string; entreprise: string | null; role: string | null }[];
  messages: (SheetMessageProjection & {
    piecesJointes: { nom: string; etiquette: string | null }[];
  })[];
};

/** Miroir structurel de `ContactContexte` (application), plus le statut — qui décide ce que Relvo a le droit d'écrire. */
export type SheetContactProjection = {
  id: string;
  statut: ContactStatus;
  /** Le nom n'en est pas un — une adresse, un numéro — : Relvo peut le déduire du message, quel que soit le statut. */
  nomProvisoire: boolean;
  nom: string;
  entreprise: string | null;
  role: string | null;
  noteRelvo: string | null;
  domaineHabituel: string | null;
  /** Dérivable des messages ; non calculé pour l'instant. */
  delaiReponseJours: number | null;
  sujetsOuverts: { reference: string; titre: string; enAttente: boolean }[];
  derniersValides: { reference: string; titre: string }[];
  antecedentsTri: { raison: string; nombre: number }[];
};

/**
 * Miroir structurel de `DomaineContexte` (application). Depuis M23.2, la couche
 * Domaine est la CHAÎNE des dossiers du sujet, racine exclue (Général vit dans
 * la couche Compte) : `chemin` la nomme, et chaque instruction ou document dit
 * de quel dossier de la chaîne il vient — du plus général au plus précis.
 */
export type SheetDomainProjection = {
  id: string;
  /**
   * L'ACTIVITÉ du sujet, quand il en a une (M36.8) : les instructions sont
   * alors les siennes — jamais celles d'une autre —, et `chemin` se lit
   * « Activité › Dossier ».
   */
  activite?: string;
  nom: string;
  /** Les noms de la chaîne, sans Général, du premier niveau au dossier du sujet. */
  chemin: string[];
  description: string | null;
  instructions: { titre: string; contenu: string; dossier: string }[];
  documents: {
    nom: string;
    etiquette: string | null;
    resume: string | null;
    dossier: string;
  }[];
};

/** La FICHE d'un sujet, telle que les sollicitations la relisent : compte, domaine, sujet, contact. */
export type SubjectSheetProjection = {
  compte: SheetAccountProjection;
  domaine: SheetDomainProjection | null;
  sujet: SheetSubjectProjection;
  /** Le premier contact du sujet — celui que le sujet a créé ou reconnu —, sinon null. */
  contact: SheetContactProjection | null;
};

/** Derniers messages du sujet poussés dans sa fiche ; la fiche borne encore. */
export const SHEET_LAST_MESSAGES = 5;
const STATUT_LISIBLE: Record<SubjectStatus, "ouvert" | "validé" | "fermé"> = {
  open: "ouvert",
  validated: "validé",
  closed: "fermé",
};

function iso(d: Date | null | undefined): string | null {
  return d ? d.toISOString() : null;
}
function jour(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

export function projectTask(t: {
  title: string;
  kind: TaskKind;
  startDate: Date | null;
  sourceActor: Actor;
  status: TaskStatus;
  completedAt: Date | null;
  metadata?: unknown;
}): SheetTaskProjection {
  const decisions = readTaskDecisions(t.metadata).map((d) => ({
    question: d.question,
    reponse: d.reponse,
  }));
  return {
    titre: t.title,
    type: t.kind,
    date: jour(t.startDate),
    source: t.sourceActor === Actor.ai ? "relvo" : "moi",
    terminee: t.status === TaskStatus.done,
    termineeLe: iso(t.completedAt),
    ...(decisions.length ? { decisions } : {}),
  };
}

export const SHEET_MESSAGE_INCLUDE = {
  senderContact: {
    select: { firstName: true, lastName: true, company: true },
  },
  attachments: { select: { name: true, aiLabel: true } },
} as const;

export type SheetMessageRow = {
  direction: MessageDirection;
  senderName: string | null;
  senderRaw: string | null;
  senderContact: {
    firstName: string | null;
    lastName: string;
    company: string | null;
  } | null;
  receivedAt: Date | null;
  sentAt: Date | null;
  createdAt: Date;
  subjectLine: string | null;
  content: string | null;
  /** L'extrait du message du dirigeant auquel celui-ci répond (M29.7). */
  quotedSelfText?: string | null;
  attachments: { name: string; aiLabel: string | null }[];
};

export function projectSheetMessage(
  m: SheetMessageRow,
  interlocuteur: string,
): SheetSubjectProjection["messages"][number] {
  const sortant = m.direction === MessageDirection.outgoing;
  const nom =
    m.senderName ??
    (m.senderContact ? contactDisplayName(m.senderContact) : null);
  const expediteur = sortant
    ? interlocuteur
    : `${nom ?? ""}${nom && m.senderRaw ? " " : ""}${m.senderRaw ? `<${m.senderRaw}>` : ""}`.trim() ||
      "inconnu";
  return {
    expediteur,
    recuLe: (m.receivedAt ?? m.sentAt ?? m.createdAt).toISOString(),
    objet: m.subjectLine,
    contenu: avecLaCitation(m.content, m.quotedSelfText),
    sens: sortant ? ("sortant" as const) : ("entrant" as const),
    piecesJointes: m.attachments.map((a) => ({
      nom: a.name,
      etiquette: a.aiLabel,
    })),
  };
}

/**
 * La fiche d'un sujet, depuis la base : le compte avec ses instructions
 * générales, le domaine du sujet avec ses
 * instructions et documents lus, la fiche du sujet avec ses derniers messages,
 * la fiche de son contact. C'est ce que le brouillon relit.
 */
/**
 * Le COMPTE tel que les sollicitations le relisent — miroir de
 * `CompteContexte` —, et le DOMAINE demandé avec ses connaissances lues
 * (05 §10.2 : « Général » toujours, puis la CHAÎNE des dossiers du sujet quand
 * il en a un — une instruction donnée à un père s'applique à ses fils, M23.2).
 * Partagé par la fiche d'un sujet et par l'échange avec Relvo (M10), qui
 * parle au dirigeant depuis n'importe quelle page.
 */
export async function loadAccountProjection(
  db: TenantDb,
  accountId: string,
  folderId: string | null,
  /** L'activité du sujet (M36.8) : ses instructions, et elles seules, en plus de celles qui valent partout. */
  activityId: string | null = null,
): Promise<{
  compte: SheetAccountProjection;
  domaine: SheetDomainProjection | null;
}> {
  const account = assertFound(
    await db.account.findUnique({
      where: { id: accountId },
      select: {
        firstName: true,
        lastName: true,
        sectors: true,
        observedPreferences: true,
      },
    }),
    "Compte",
  );

  const folders = await db.folder.findMany({
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      isDefault: true,
      isActive: true,
      parentId: true,
      color: true,
      icon: true,
    },
    orderBy: { name: "asc" },
  });
  const tree = new Map(folders.map((f) => [f.id, f]));
  // La chaîne du sujet, racine en premier ; Général seul quand il n'est pas classé.
  // Un sujet d'une activité ne lit de l'ancien arbre que « Général ».
  const chaine =
    folderId && !activityId
      ? chaineDe(tree, folderId)
      : folders.filter((f) => f.isDefault);
  const folder = folderId ? (tree.get(folderId) ?? null) : null;
  const niveaux = chaine.filter((f) => !f.isDefault);
  const nomParDossier = new Map(chaine.map((f) => [f.id, f.name]));

  const [knowledge, mailboxes, activite, activites] = await Promise.all([
    // Les connaissances LUES de « Général » et de la chaîne du sujet (05 §10.2).
    db.knowledgeDocument.findMany({
      where: {
        absorptionStatus: AbsorptionStatus.read,
        // La chaîne du sujet, « Général » compris — et ce qui n'a aucun
        // domicile : les instructions qui valent partout (M43.7).
        OR: [
          { folderId: { in: chaine.map((f) => f.id) } },
          { folderId: null, activityId: null, kind: KnowledgeKind.note },
        ],
      },
      select: {
        folderId: true,
        kind: true,
        name: true,
        content: true,
        aiLabel: true,
        aiSummary: true,
        folder: { select: { isDefault: true } },
      },
      orderBy: { name: "asc" },
    }),
    db.channel.findMany({
      where: { type: ChannelType.email, isActive: true },
      select: { identifier: true },
      orderBy: { identifier: "asc" },
    }),
    // Les instructions ACTIVES de l'activité du sujet, par titre — un ordre
    // déterministe, le cache en dépend.
    activityId
      ? db.activity.findFirst({
          where: { id: activityId },
          select: {
            id: true,
            name: true,
            instructions: {
              where: {
                kind: KnowledgeKind.note,
                absorptionStatus: AbsorptionStatus.read,
              },
              orderBy: [{ name: "asc" }, { id: "asc" }],
              select: { name: true, content: true },
            },
          },
        })
      : null,
    // Les activités du compte, dans leur ordre, avec leurs dossiers par nom —
    // un ordre déterministe, le cache en dépend.
    db.activity.findMany({
      orderBy: [{ position: "asc" }, { id: "asc" }],
      select: {
        name: true,
        metier: true,
        folders: {
          where: { isActive: true },
          orderBy: [{ name: "asc" }, { id: "asc" }],
          select: { name: true },
        },
      },
    }),
  ]);
  // Les dossiers d'une activité par nom, à la française : le tri de la base
  // range les accents après le reste, et le cache veut un ordre stable.
  for (const a of activites) {
    a.folders.sort((x, y) => x.name.localeCompare(y.name, "fr"));
  }

  const instructionsGenerales = knowledge
    .filter(
      (k) =>
        (k.folderId === null || k.folder?.isDefault) &&
        k.kind === KnowledgeKind.note,
    )
    .map((k) => ({ titre: k.name, contenu: k.content ?? "" }));
  // Du plus général au plus précis, le plus précis en dernier ; par nom dans
  // un même dossier — un ordre déterministe, le cache en dépend.
  const duDomaine = niveaux.flatMap((n) =>
    knowledge
      .filter((k) => k.folderId === n.id)
      .map((k) => ({ ...k, dossier: nomParDossier.get(n.id)! })),
  );

  return {
    compte: {
      dirigeant: `${account.firstName} ${account.lastName}`.trim(),
      entreprise: null,
      messageries: mailboxes.map((c) => c.identifier),
      secteurs: await secteursDuCompte(db, account.sectors),
      // Les dossiers du compte par leur CHEMIN, en ordre d'arbre (M23.5) —
      // « Activité › Dossier » dès que le compte a des activités.
      domaines: activites.length
        ? activites.flatMap((a) =>
            a.folders.map((d) => ({
              nom: `${a.name} › ${d.name}`,
              description: null,
            })),
          )
        : arbreOrdonne(tree)
            .filter((f) => tree.get(f.id)?.isActive)
            .map((f) => ({
              nom: f.path,
              description: tree.get(f.id)?.description ?? null,
            })),
      ...(activites.length
        ? {
            activites: activites.map((a) => ({
              nom: a.name,
              metier: a.metier,
              dossiers: a.folders.map((d) => d.name),
            })),
          }
        : {}),
      instructionsGenerales,
      preferencesObservees: account.observedPreferences,
    },
    domaine: activite
      ? {
          id: folder?.id ?? activite.id,
          activite: activite.name,
          nom: folder?.name ?? activite.name,
          chemin: [activite.name, ...(folder ? [folder.name] : [])],
          description: null,
          instructions: activite.instructions.map((i) => ({
            titre: i.name,
            contenu: i.content ?? "",
            dossier: activite.name,
          })),
          documents: [],
        }
      : folder
        ? {
            id: folder.id,
            nom: folder.name,
            chemin: niveaux.map((n) => n.name),
            description: folder.description,
            instructions: duDomaine
              .filter((k) => k.kind === KnowledgeKind.note)
              .map((k) => ({
                titre: k.name,
                contenu: k.content ?? "",
                dossier: k.dossier,
              })),
            documents: duDomaine
              .filter((k) => k.kind === KnowledgeKind.file)
              .map((k) => ({
                nom: k.name,
                etiquette: k.aiLabel,
                resume: k.aiSummary,
                dossier: k.dossier,
              })),
          }
        : null,
  };
}

/** La fiche d'un CONTACT, telle que l'échange et le brouillon la relisent. */
export async function loadContactProjection(
  db: TenantDb,
  contactId: string,
  /** Un sujet à exclure de ses sujets ouverts — celui dont on lit la fiche. */
  excludeReference: string | null = null,
): Promise<SheetContactProjection> {
  const contact = assertFound(
    await db.contact.findFirst({
      where: { id: contactId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        company: true,
        role: true,
        relvoNote: true,
        status: true,
        email: true,
      },
    }),
    "Contact",
  );
  const profil = await getSenderProfile(db, {
    conversationId: null,
    contactId: contact.id,
    adresse: contact.email,
    contact,
  });
  return {
    id: contact.id,
    statut: contact.status,
    nomProvisoire: isPlaceholderName(contact),
    nom: contactDisplayName(contact),
    entreprise: contact.company,
    role: contact.role,
    noteRelvo: contact.relvoNote,
    domaineHabituel: profil.domaineHabituel,
    delaiReponseJours: null,
    sujetsOuverts: profil.sujetsEnCours
      .filter((s) => s.reference !== excludeReference)
      .map((s) => ({
        reference: s.reference,
        titre: s.titre,
        enAttente: s.enAttente,
      })),
    derniersValides: profil.sujetsValidesRecents,
    antecedentsTri: profil.antecedentsTri,
  };
}

export async function loadSubjectSheet(
  db: TenantDb,
  subjectId: string,
  options: { messages?: number } = {},
): Promise<SubjectSheetProjection & { accountId: string }> {
  const subject = assertFound(
    await db.subject.findFirst({
      where: { id: subjectId },
      include: {
        folder: { select: { id: true } },
      },
    }),
    "Sujet",
  );

  const [{ compte, domaine }, contacts, tasks, messages] = await Promise.all([
    loadAccountProjection(
      db,
      subject.accountId,
      subject.folderId,
      subject.activityId,
    ),
    subject.contactIds.length
      ? db.contact.findMany({
          where: { id: { in: subject.contactIds } },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            company: true,
            role: true,
          },
        })
      : Promise.resolve([]),
    db.task.findMany({
      where: { subjectId, status: { not: TaskStatus.deleted } },
      select: {
        title: true,
        kind: true,
        startDate: true,
        sourceActor: true,
        status: true,
        completedAt: true,
        metadata: true,
      },
      orderBy: [{ startDate: "asc" }, { createdAt: "asc" }],
    }),
    db.message.findMany({
      where: { subjectId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: options.messages ?? SHEET_LAST_MESSAGES,
      include: SHEET_MESSAGE_INCLUDE,
    }),
  ]);

  // Le contact du sujet : le premier de la liste, dans l'ordre de la liste —
  // c'est celui que l'ouverture a créé ou reconnu.
  const contactRows = subject.contactIds
    .map((id) => contacts.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => c !== undefined);
  const premier = contactRows[0] ?? null;
  const contact = premier
    ? await loadContactProjection(db, premier.id, subject.reference)
    : null;

  const interlocuteur = premier ? contactDisplayName(premier) : "le contact";
  const projectedMessages = await mentionsLisibles(
    db,
    [...messages].reverse().map((m) => projectSheetMessage(m, interlocuteur)),
  );

  return {
    accountId: subject.accountId,
    compte,
    domaine,
    sujet: {
      id: subject.id,
      reference: subject.reference,
      titre: subject.title,
      // Le chemin du dossier (M23.5), ce que la fiche écrit.
      domaine: domaine?.chemin.length ? domaine.chemin.join(" › ") : null,
      folderId: subject.folderId,
      proposedFolder: subject.proposedFolder,
      statut: STATUT_LISIBLE[subject.status],
      priorite: subject.priority,
      enAttente: subject.waitingForReply,
      resolutionSuggeree: subject.resolutionSuggestedAt !== null,
      ouvertLe: subject.openedAt.toISOString(),
      situation: {
        attente: subject.situationWaitingFor,
        echeance: jour(subject.situationDeadline),
      },
      resume: texteDuSujet(subject)?.texte ?? null,
      taches: tasks.map(projectTask),
      contacts: contactRows.map((c) => ({
        nom: contactDisplayName(c),
        entreprise: c.company,
        role: c.role,
      })),
      messages: projectedMessages,
    },
    contact,
  };
}

/**
 * LA FICHE D'UNE CONVERSATION QUE NUL SUJET NE PORTE (M32.7) — de quoi rédiger
 * une réponse à une tâche sans sujet. Elle a la forme de la fiche d'un sujet,
 * pour que le brouillon la lise sans rien savoir de plus : son titre et son
 * résumé sont l'ACTUALITÉ de la conversation, ses tâches celles de la
 * conversation qui n'ont pas de sujet, ses messages les derniers du fil. Elle
 * n'a ni référence, ni dossier, ni situation.
 */
export async function loadConversationSheet(
  db: TenantDb,
  accountId: string,
  conversationId: string,
  options: { messages?: number } = {},
): Promise<SubjectSheetProjection & { accountId: string }> {
  const conversation = assertFound(
    await db.conversation.findFirst({
      where: { id: conversationId },
      select: {
        id: true,
        title: true,
        createdAt: true,
        actualiteTitle: true,
        actualiteSummary: true,
        contact: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            company: true,
            role: true,
          },
        },
      },
    }),
    "Conversation",
  );
  const [{ compte }, tasks, messages] = await Promise.all([
    loadAccountProjection(db, accountId, null),
    db.task.findMany({
      where: {
        conversationId,
        subjectId: null,
        status: { not: TaskStatus.deleted },
      },
      select: {
        title: true,
        kind: true,
        startDate: true,
        sourceActor: true,
        status: true,
        completedAt: true,
        metadata: true,
      },
      orderBy: [{ startDate: "asc" }, { createdAt: "asc" }],
    }),
    db.message.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: options.messages ?? SHEET_LAST_MESSAGES,
      include: SHEET_MESSAGE_INCLUDE,
    }),
  ]);
  const premier = conversation.contact;
  const contact = premier ? await loadContactProjection(db, premier.id) : null;
  const interlocuteur = premier
    ? contactDisplayName(premier)
    : conversation.title;
  const projectedMessages = await mentionsLisibles(
    db,
    [...messages].reverse().map((m) => projectSheetMessage(m, interlocuteur)),
  );
  return {
    accountId,
    compte,
    domaine: null,
    sujet: {
      id: "",
      reference: "",
      titre: conversation.actualiteTitle ?? conversation.title,
      domaine: null,
      folderId: null,
      proposedFolder: null,
      statut: "ouvert",
      priorite: "normal",
      enAttente: false,
      resolutionSuggeree: false,
      ouvertLe: conversation.createdAt.toISOString(),
      situation: {
        attente: null,
        echeance: null,
      },
      resume: conversation.actualiteSummary,
      taches: tasks.map(projectTask),
      contacts: premier
        ? [
            {
              nom: contactDisplayName(premier),
              entreprise: premier.company,
              role: premier.role,
            },
          ]
        : [],
      messages: projectedMessages,
    },
    contact,
  };
}

// ─────────────────────────────────────────────────────────────
// La fiche d'un contact, complétée par Relvo
// ─────────────────────────────────────────────────────────────

/** Ce que Relvo a écrit sur la fiche contact, ou null s'il n'a rien touché. */
export type ContactCompletion = { id: string; fields: string[] } | null;

/**
 * Ce que Relvo écrit sur une fiche contact, selon son statut (04 §10) :
 *   • `auto` — la fiche est la sienne : identité COMPLÉTÉE, rôle posé.
 *   • `complete` — l'utilisateur l'a vérifiée : le rôle seulement, et
 *     seulement s'il est vide. Jamais un nom, jamais une entreprise.
 * Rien n'est écrit sur un sujet sans contact (un groupe, par exemple).
 *
 * ⚠️ COMPLÉTER N'EST JAMAIS REMPLACER. Le nom que le modèle lit dans un
 * message est celui de la personne dont le message PARLE — l'auteur d'un
 * e-mail transféré, un tiers cité, une signature recopiée —, pas forcément
 * celui de qui écrit. Écrit par-dessus le nom de la fiche, il rebaptisait
 * l'expéditeur : tous ses messages s'affichaient sous le nom d'un autre, et
 * « Répondre à » nommait cet autre. Relvo ne pose donc un nom que là où la
 * fiche n'en a pas (une adresse, un numéro, un signe seul en tenait lieu), ou pour le
 * PROLONGER (« Karim » → « Karim Benali ») ; l'entreprise, que si elle manque.
 */
/**
 * Un « nom » qui n'en est pas un : une adresse ou un numéro, posés à l'ouverture
 * faute de mieux, ou un signe seul (« . », « ~ ») — ce qu'un profil de
 * messagerie donne quand la personne n'a rien écrit. Aucune lettre, aucun
 * chiffre : il n'y a personne à rebaptiser.
 */
export function isPlaceholderName(c: {
  firstName: string | null;
  lastName: string;
}): boolean {
  if (motsDuNom(c.firstName, c.lastName).length === 0) return true;
  if (c.firstName) return false;
  const n = c.lastName.trim();
  return n.includes("@") || /^\+?[\d\s().-]{6,}$/.test(n);
}

/**
 * Les mots d'un nom, sans casse ni accent — dans toute écriture : un nom en
 * arabe ou en cyrillique a des mots, comme un autre.
 */
export function motsDuNom(...parts: (string | null | undefined)[]): string[] {
  return parts
    .filter(Boolean)
    .join(" ")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/**
 * Le nom lu PROLONGE-t-il celui de la fiche ? Oui s'il en reprend tous les
 * mots et en ajoute au moins un : « Karim » → « Karim Benali ». Un nom sans
 * mot commun — une autre personne — ne prolonge rien.
 */
export function nomProlonge(
  fiche: { firstName: string | null; lastName: string },
  lu: { firstName: string | null; lastName: string | null },
): boolean {
  const actuels = motsDuNom(fiche.firstName, fiche.lastName);
  const lus = new Set(motsDuNom(lu.firstName, lu.lastName));
  return (
    actuels.length > 0 &&
    lus.size > new Set(actuels).size &&
    actuels.every((m) => lus.has(m))
  );
}

export async function completeContactByRelvo(
  db: TenantDb,
  contactId: string | null,
  extrait: {
    firstName: string | null;
    lastName: string | null;
    company: string | null;
    role: ContactRole;
    phone?: string | null;
    email?: string | null;
  },
): Promise<ContactCompletion> {
  if (!contactId) return null;
  const contact = await db.contact.findFirst({
    where: { id: contactId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      company: true,
      role: true,
      status: true,
      phone: true,
      email: true,
    },
  });
  if (!contact) return null;

  const patch: Prisma.ContactUpdateManyMutationInput = {};
  const fields: string[] = [];
  // Une fiche automatique se complète ; une fiche au NOM PROVISOIRE (une
  // adresse, un numéro) aussi, quel que soit son statut : personne n'a choisi
  // ce nom (retour du 2026-09-18). Une adresse qui tenait lieu de nom devient
  // l'e-mail de la fiche si elle n'en avait pas.
  const provisoire = isPlaceholderName(contact);
  if (provisoire && !contact.email && contact.lastName.includes("@")) {
    patch.email = contact.lastName.trim();
    fields.push("email");
  }
  if (contact.status === ContactStatus.auto || provisoire) {
    // Le nom : posé là où il manque, prolongé — jamais remplacé.
    const nomAPoser =
      Boolean(extrait.lastName) &&
      (provisoire || nomProlonge(contact, extrait));
    if (nomAPoser) {
      if (extrait.lastName && extrait.lastName !== contact.lastName) {
        patch.lastName = extrait.lastName;
        fields.push("lastName");
      }
      if (extrait.firstName && extrait.firstName !== contact.firstName) {
        patch.firstName = extrait.firstName;
        fields.push("firstName");
      }
    }
    // L'entreprise : seulement si la fiche n'en a pas.
    if (extrait.company && !contact.company?.trim()) {
      patch.company = extrait.company;
      fields.push("company");
    }
    if (extrait.role !== contact.role) {
      patch.role = extrait.role;
      fields.push("role");
    }
  } else if (contact.role === null) {
    patch.role = extrait.role;
    fields.push("role");
  }
  // Téléphone et e-mail lus dans la signature : seulement là où la fiche est vide.
  if (extrait.phone && !contact.phone) {
    patch.phone = extrait.phone;
    fields.push("phone");
  }
  if (extrait.email && !contact.email && !patch.email) {
    patch.email = extrait.email;
    fields.push("email");
  }
  if (fields.length === 0) return null;

  await db.contact.updateMany({ where: { id: contact.id }, data: patch });
  await logEvent(db as Tx, {
    entityType: "system",
    entityId: contact.id,
    eventType: EVENT_TYPES.contactUpdated,
    title: `Contact « ${contactDisplayName({
      firstName: (patch.firstName as string | undefined) ?? contact.firstName,
      lastName: (patch.lastName as string | undefined) ?? contact.lastName,
    })} » complété par Relvo`,
    actor: Actor.ai,
    metadata: {
      fields,
      before: {
        firstName: contact.firstName,
        lastName: contact.lastName,
        company: contact.company,
        role: contact.role,
        phone: contact.phone,
        email: contact.email,
      },
      after: patch,
    },
  });
  return { id: contact.id, fields };
}
