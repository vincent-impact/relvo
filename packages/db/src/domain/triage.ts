import { z } from "zod";
import {
  Actor,
  ConversationStatus,
  ConversationType,
  ChannelType,
  IgnoreReason,
  MessageDirection,
  MessageStatus,
  Priority,
  SubjectStatus,
  TriageConfidence,
  TriageNature,
  TriageVerdict,
} from "../generated/prisma/enums";
import type { Prisma } from "../generated/prisma/client";
import type { TenantDb, Tx } from "../tenant";
import {
  countUnsortedConversations,
  findListeningSubjectForConversation,
} from "./conversations";
import { avecLaCitation, mentionsLisibles } from "./annuaire-messagerie";
import { DomainError, assertFound } from "./errors";
import {
  arbreOrdonne,
  loadFolderTree,
  presentationDe,
  resoudreDossier,
} from "./folders";
import { EVENT_TYPES, logEvent } from "./events";
import { natureATenir } from "./fiche-conversation";
import { openSubjectOnConversation } from "./messages";
import {
  attachConversationToSubjectFromMessage,
  attachEmailConversationToSubject,
} from "./subject-conversations";

// Domaine TRI (M7, tranche 4) — ce que le pipeline LIT et ÉCRIT en base autour
// d'un verdict de tri. Le pipeline lui-même (filtre déterministe, appel au
// modèle, décision) vit dans l'application, unique consommateur de l'inférence ;
// ici ne vivent que les lectures et les écritures, testées contre la base.
//
// Trois règles tenues ici, et nulle part ailleurs :
//   1. Les PROJECTIONS poussées au modèle sont explicites, champ par champ —
//      jamais une entité Prisma (même réflexe que les types du module de
//      contexte, côté application). Un champ ajouté en base n'entre pas dans un
//      prompt par accident.
//   2. Ouvrir ou rattacher passe par les primitives du domaine —
//      `openSubjectOnConversation`, `attachEmailConversationToSubject`,
//      `attachConversationToSubjectFromMessage` — jamais par un chemin
//      parallèle. Relvo n'a pas de raccourci.
//   3. Le journal est écrit à chaque sous-action (M7.14) et à chaque
//      sollicitation (M7.16), avec les clés de métadonnées posées ici, premier
//      écrivain (02, EventLog).

// L'interrupteur du compte (« l'assistant est-il actif ? ») vit dans
// `./accounts` : il gouverne plus que le tri.

// ─────────────────────────────────────────────────────────────
// La projection — ce que le tri a le droit de lire
// ─────────────────────────────────────────────────────────────

/** Miroir structurel de `CompteContexte` (application) : le tri ne charge ni instructions ni étiquettes. */
export type TriageAccountProjection = {
  /** Le dirigeant, nommé comme tel — jamais présenté comme « l'entreprise ». */
  dirigeant: string;
  /** Raison sociale ; le compte n'en porte pas encore. */
  entreprise: string | null;
  /** Adresses des boîtes et numéros des messageries actifs : ce sur quoi le fil a été REÇU. */
  messageries: string[];
  secteurs: ("food" | "construction" | "other")[];
  domaines: { nom: string; description: string | null }[];
  instructionsGenerales: { titre: string; contenu: string }[];
  etiquettes: string[];
  preferencesObservees: string | null;
  /** Sujets ouverts récents, avec le marqueur « en attente d'une réponse » : c'est ce qui fait reconnaître un accusé. */
  sujetsOuverts: { reference: string; titre: string; enAttente: boolean }[];
};

/** Miroir structurel de `MessageContexte` (application). */
export type TriageMessageProjection = {
  expediteur: string;
  recuLe: string;
  objet: string | null;
  contenu: string;
  sens: "entrant" | "sortant";
};

/**
 * Un message du fil à trier : le miroir poussé au modèle, plus ce que le
 * pipeline de la messagerie lit sans le pousser — l'identifiant et
 * l'orphelinat, pour poser l'ancre d'une écoute au début de la salve.
 */
export type TriageThreadMessage = TriageMessageProjection & {
  id: string;
  /** Sans sujet et non ignoré : ce qu'une écoute ouverte par le tri peut emporter. */
  orphelin: boolean;
};

/**
 * Le PROFIL DE L'EXPÉDITEUR — miroir structurel d'`ExpediteurContexte`
 * (application). Tout ce que la base sait de lui, SANS appel : c'est notre
 * meilleure information, et elle décide avant le modèle quand elle le peut
 * (05 §9.5), rétrécit ce qu'on lui montre, et pèse dans son avis.
 */
export type TriageSenderProfile = {
  adresse: string | null;
  /** Un contact du carnet porte cette adresse. */
  connu: boolean;
  nom: string | null;
  entreprise: string | null;
  /** Valeur de `ContactRole`, ou null. */
  role: string | null;
  /** Sujets nés de ses fils, tous statuts confondus. */
  sujetsParSesFils: number;
  sujetsValides: number;
  /** Le domaine le plus fréquent de ses sujets. */
  domaineHabituel: string | null;
  /** Ses conversations ignorées, par raison — l'antécédent qui fait taire une source (05 §9.5). */
  antecedentsTri: { raison: IgnoreReason; nombre: number }[];
  /** Ses sujets OUVERTS, avec l'attente : c'est ce qui fait rattacher sans appel. */
  sujetsEnCours: {
    reference: string;
    titre: string;
    enAttente: boolean;
    /** ISO 8601, ou null. */
    derniereActiviteLe: string | null;
  }[];
  /** Ses derniers sujets VALIDÉS — la fiche contact de la structuration les montre (05 §10.1). */
  sujetsValidesRecents: { reference: string; titre: string }[];
};

/** Derniers sujets validés d'un expéditeur poussés dans sa fiche. */
export const SENDER_VALIDATED_SUBJECTS_MAX = 5;

export type TriageProjection = {
  /** Aucun sujet n'écoute ce fil, et il n'est pas en sourdine. */
  orpheline: boolean;
  statut: ConversationStatus;
  type: ConversationType;
  /**
   * Quand le canal du fil a été connecté chez l'agrégateur (`ChannelConfig.lastSyncAt`,
   * reposée à chaque reconnexion) : un message de messagerie daté d'avant est
   * de l'historique rejoué, pas du courrier vivant. Null tant que le canal n'a
   * jamais été connecté — alors rien ne se trie sur la messagerie.
   */
  connecteLe: Date | null;
  /** Le titre de la conversation — pour un groupe, son nom : c'est sur lui qu'il se juge (M29.3). */
  titre: string;
  /** Relvo a déjà rendu un avis sur ce fil. Un groupe ne se juge qu'une fois. */
  dejaJuge: boolean;
  /** La nature que porte le dernier avis — pour un groupe, celle qu'on lui connaît (M29.3). */
  natureConnue: TriageNature | null;
  /**
   * Quand la projection a été demandée sur une FENÊTRE (la lecture d'un
   * groupe, M29.5) : jusqu'où vont les messages chargés — la date de création
   * du dernier — et combien de messages plus anciens de la fenêtre n'ont pas
   * été chargés. Null hors fenêtre.
   */
  fenetre: { jusqua: Date | null; omis: number } | null;
  compte: TriageAccountProjection;
  expediteur: TriageSenderProfile;
  conversation: {
    canal: "email" | "whatsapp";
    messages: TriageThreadMessage[];
  };
  /** Le dernier message ENTRANT, brut, pour le filtre déterministe du bruit. */
  dernierEntrant: {
    id: string;
    adresse: string | null;
    nom: string | null;
    objet: string | null;
    contenu: string;
  } | null;
};

/**
 * Titres de sujets ouverts poussés au tri — des titres, jamais des fiches
 * (05 §1.2). La liste est CHOISIE, pas tronquée : les sujets ouverts avec
 * l'expéditeur, puis ceux qui attendent une réponse, puis les plus récents
 * jusqu'à ce plafond. Moins de jetons, et la bonne chance de rattacher au bon.
 */
export const TRIAGE_OPEN_SUBJECTS_MAX = 20;
/** Messages chargés d'un fil : le plus ancien et les derniers ; la couche Situation borne encore. */
export const TRIAGE_LAST_MESSAGES = 10;

function displayContact(c: {
  firstName: string | null;
  lastName: string;
  company: string | null;
}): string {
  const nom = [c.firstName, c.lastName].filter(Boolean).join(" ");
  return c.company ? `${nom} (${c.company})` : nom;
}

/** Où-clause « les conversations de cet expéditeur », par contact si connu, sinon par adresse. */
function senderConversationsWhere(
  contactId: string | null,
  adresse: string | null,
): Prisma.ConversationWhereInput | null {
  if (contactId) {
    return { OR: [{ contactId }, { contactIds: { has: contactId } }] };
  }
  const a = adresse?.trim().toLowerCase();
  if (!a) return null;
  return {
    OR: [
      { interlocutorRaw: { equals: a, mode: "insensitive" } },
      { participantsRaw: { has: a } },
    ],
  };
}

/**
 * Le profil de l'expéditeur, en UNE requête sur ses conversations (la
 * courante exclue, quand il y en a une) : sujets nés de ses fils, domaine
 * habituel, ignorances par raison, sujets ouverts avec lui et leur attente,
 * derniers sujets validés. Sert au tri (par le fil) et à la structuration
 * (par le contact du sujet).
 */
export async function getSenderProfile(
  db: TenantDb,
  args: {
    /** Le fil en cours de tri, exclu du décompte ; null hors tri. */
    conversationId: string | null;
    contactId: string | null;
    adresse: string | null;
    contact?: {
      firstName: string | null;
      lastName: string;
      company: string | null;
      role: string | null;
    } | null;
  },
): Promise<TriageSenderProfile> {
  const where = senderConversationsWhere(args.contactId, args.adresse);
  const base: TriageSenderProfile = {
    adresse: args.adresse,
    connu: args.contactId !== null,
    nom: args.contact ? displayContactName(args.contact) : null,
    entreprise: args.contact?.company ?? null,
    role: args.contact?.role ?? null,
    sujetsParSesFils: 0,
    sujetsValides: 0,
    domaineHabituel: null,
    antecedentsTri: [],
    sujetsEnCours: [],
    sujetsValidesRecents: [],
  };
  if (!where) return base;

  const conversations = await db.conversation.findMany({
    where: args.conversationId
      ? { AND: [where, { id: { not: args.conversationId } }] }
      : where,
    select: {
      status: true,
      ignoreReason: true,
      subjects: {
        select: {
          subject: {
            select: {
              id: true,
              reference: true,
              title: true,
              status: true,
              waitingForReply: true,
              lastActivityAt: true,
              folderId: true,
            },
          },
        },
      },
    },
  });
  const tree = await loadFolderTree(db);

  const parRaison = new Map<IgnoreReason, number>();
  const sujets = new Map<
    string,
    (typeof conversations)[number]["subjects"][number]["subject"]
  >();
  for (const c of conversations) {
    if (c.status === ConversationStatus.ignored && c.ignoreReason) {
      parRaison.set(c.ignoreReason, (parRaison.get(c.ignoreReason) ?? 0) + 1);
    }
    for (const l of c.subjects) sujets.set(l.subject.id, l.subject);
  }
  // Le dossier habituel, par son chemin (M23.5).
  const parDomaine = new Map<string, number>();
  for (const s of sujets.values()) {
    const chemin = presentationDe(tree, s.folderId)?.path;
    if (chemin) parDomaine.set(chemin, (parDomaine.get(chemin) ?? 0) + 1);
  }
  const domaineHabituel =
    [...parDomaine.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"),
    )[0]?.[0] ?? null;

  return {
    ...base,
    sujetsParSesFils: sujets.size,
    sujetsValides: [...sujets.values()].filter(
      (s) => s.status === SubjectStatus.validated,
    ).length,
    domaineHabituel,
    antecedentsTri: [...parRaison.entries()]
      .map(([raison, nombre]) => ({ raison, nombre }))
      .sort((a, b) => b.nombre - a.nombre || a.raison.localeCompare(b.raison)),
    sujetsEnCours: [...sujets.values()]
      .filter((s) => s.status === SubjectStatus.open)
      .sort((a, b) => a.reference.localeCompare(b.reference))
      .map((s) => ({
        reference: s.reference,
        titre: s.title,
        enAttente: s.waitingForReply,
        derniereActiviteLe: s.lastActivityAt?.toISOString() ?? null,
      })),
    sujetsValidesRecents: [...sujets.values()]
      .filter((s) => s.status === SubjectStatus.validated)
      .sort(
        (a, b) =>
          (b.lastActivityAt?.getTime() ?? 0) -
            (a.lastActivityAt?.getTime() ?? 0) ||
          b.reference.localeCompare(a.reference),
      )
      .slice(0, SENDER_VALIDATED_SUBJECTS_MAX)
      .map((s) => ({ reference: s.reference, titre: s.title })),
  };
}

function displayContactName(c: {
  firstName: string | null;
  lastName: string;
}): string {
  return [c.firstName, c.lastName].filter(Boolean).join(" ");
}

/**
 * Charge tout ce que le profil « tri » du contexte consomme, depuis la base :
 * le compte (secteurs, domaines avec description, sujets ouverts récents
 * bornés), la conversation et ses messages avec nom et entreprise du contact.
 */
export async function getTriageProjection(
  db: TenantDb,
  conversationId: string,
  /**
   * La lecture d'un GROUPE (M29.5) ne lit pas « le premier et les derniers »
   * d'un fil : elle lit ce qui est arrivé APRÈS son repère, les `plafond`
   * derniers messages au plus.
   */
  fenetre?: { apres: Date; plafond: number },
): Promise<TriageProjection> {
  const conversation = assertFound(
    await db.conversation.findFirst({
      where: { id: conversationId },
      select: {
        id: true,
        accountId: true,
        type: true,
        status: true,
        title: true,
        triagedAt: true,
        triageNature: true,
        participantsRaw: true,
        interlocutorRaw: true,
        contact: {
          select: { firstName: true, lastName: true, company: true },
        },
        channel: { select: { config: { select: { lastSyncAt: true } } } },
      },
    }),
    "Conversation",
  );

  const account = assertFound(
    await db.account.findUnique({
      where: { id: conversation.accountId },
      select: {
        firstName: true,
        lastName: true,
        sectors: true,
        observedPreferences: true,
      },
    }),
    "Compte",
  );

  const [folders, openSubjects, mailboxes, listening, oldest, latest] =
    await Promise.all([
      db.folder.findMany({
        where: { isActive: true },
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
      }),
      db.subject.findMany({
        where: { status: SubjectStatus.open },
        select: { reference: true, title: true, waitingForReply: true },
        orderBy: [
          { waitingForReply: "desc" },
          { lastActivityAt: "desc" },
          { createdAt: "desc" },
        ],
        take: TRIAGE_OPEN_SUBJECTS_MAX,
      }),
      db.channel.findMany({
        where: {
          type: { in: [ChannelType.email, ChannelType.whatsapp] },
          isActive: true,
        },
        select: { identifier: true },
        orderBy: { identifier: "asc" },
      }),
      findListeningSubjectForConversation(db, conversationId),
      db.message.findMany({
        where: { conversationId },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        // Une fenêtre ne remonte pas au premier message du fil.
        take: fenetre ? 0 : 1,
        include: {
          senderContact: {
            select: {
              firstName: true,
              lastName: true,
              company: true,
              role: true,
            },
          },
        },
      }),
      db.message.findMany({
        where: fenetre
          ? { conversationId, createdAt: { gt: fenetre.apres } }
          : { conversationId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: fenetre ? fenetre.plafond : TRIAGE_LAST_MESSAGES,
        include: {
          senderContact: {
            select: {
              firstName: true,
              lastName: true,
              company: true,
              role: true,
            },
          },
        },
      }),
    ]);

  // Le plus ancien et les derniers, sans doublon, dans l'ordre chronologique.
  const byId = new Map<string, (typeof latest)[number]>();
  for (const m of [...oldest, ...latest]) byId.set(m.id, m);
  const messages = [...byId.values()].sort((a, b) => {
    const d = a.createdAt.getTime() - b.createdAt.getTime();
    return d !== 0 ? d : a.id.localeCompare(b.id);
  });

  const dansLaFenetre = fenetre
    ? await db.message.count({
        where: { conversationId, createdAt: { gt: fenetre.apres } },
      })
    : 0;

  // Interlocuteur du fil, pour nos messages sortants : le contact enregistré,
  // sinon le set d'adresses brutes, sinon l'identifiant brut.
  const interlocuteur = conversation.contact
    ? displayContact(conversation.contact)
    : conversation.participantsRaw.length
      ? conversation.participantsRaw.join(", ")
      : (conversation.interlocutorRaw ?? conversation.title);

  const bruts: TriageThreadMessage[] = messages.map((m) => {
    const sortant = m.direction === MessageDirection.outgoing;
    const nom =
      m.senderName ??
      (m.senderContact ? displayContact(m.senderContact) : null);
    const expediteur = sortant
      ? interlocuteur
      : `${nom ?? ""}${nom && m.senderRaw ? " " : ""}${m.senderRaw ? `<${m.senderRaw}>` : ""}`.trim() ||
        "inconnu";
    return {
      id: m.id,
      expediteur,
      recuLe: (m.receivedAt ?? m.sentAt ?? m.createdAt).toISOString(),
      objet: m.subjectLine,
      // Une réponse au dirigeant le dit en tête (M29.7).
      contenu: avecLaCitation(m.content, m.quotedSelfText),
      sens: sortant ? "sortant" : "entrant",
      orphelin: m.subjectId === null && m.status !== MessageStatus.ignored,
    };
  });

  // Relvo lit des noms, pas des identifiants : « @vous » lui dit que le
  // dirigeant est interpellé (M29.4).
  const projected = await mentionsLisibles(db, bruts);

  const lastIncoming = messages
    .filter((m) => m.direction === MessageDirection.incoming)
    .at(-1);

  const expediteur = await getSenderProfile(db, {
    conversationId,
    contactId: lastIncoming?.senderContactId ?? null,
    adresse: lastIncoming?.senderRaw ?? null,
    contact: lastIncoming?.senderContact
      ? {
          firstName: lastIncoming.senderContact.firstName,
          lastName: lastIncoming.senderContact.lastName,
          company: lastIncoming.senderContact.company,
          role: lastIncoming.senderContact.role,
        }
      : null,
  });

  // Les sujets poussés au tri : ceux de l'expéditeur d'abord, puis ceux qui
  // attendent une réponse, puis les plus récents — sans doublon, plafonnés.
  const sujetsOuverts = new Map<
    string,
    { reference: string; titre: string; enAttente: boolean }
  >();
  for (const s of expediteur.sujetsEnCours) {
    sujetsOuverts.set(s.reference, {
      reference: s.reference,
      titre: s.titre,
      enAttente: s.enAttente,
    });
  }
  for (const s of openSubjects) {
    if (sujetsOuverts.size >= TRIAGE_OPEN_SUBJECTS_MAX) break;
    if (!sujetsOuverts.has(s.reference)) {
      sujetsOuverts.set(s.reference, {
        reference: s.reference,
        titre: s.title,
        enAttente: s.waitingForReply,
      });
    }
  }

  return {
    orpheline:
      conversation.status === ConversationStatus.active && listening === null,
    statut: conversation.status,
    type: conversation.type,
    connecteLe: conversation.channel.config?.lastSyncAt ?? null,
    titre: conversation.title,
    dejaJuge: conversation.triagedAt !== null,
    natureConnue: conversation.triageNature,
    fenetre: fenetre
      ? {
          jusqua: messages.at(-1)?.createdAt ?? null,
          omis: Math.max(dansLaFenetre - messages.length, 0),
        }
      : null,
    compte: {
      dirigeant: `${account.firstName} ${account.lastName}`.trim(),
      // Le compte ne porte pas encore de raison sociale.
      entreprise: null,
      messageries: mailboxes.map((c) => c.identifier),
      secteurs: account.sectors,
      // Les dossiers du compte par leur CHEMIN, en ordre d'arbre (M23.5).
      domaines: arbreOrdonne(new Map(folders.map((f) => [f.id, f]))).map(
        (f) => ({
          nom: f.path,
          description: folders.find((x) => x.id === f.id)?.description ?? null,
        }),
      ),
      instructionsGenerales: [],
      etiquettes: [],
      preferencesObservees: account.observedPreferences,
      sujetsOuverts: [...sujetsOuverts.values()],
    },
    expediteur,
    conversation: {
      canal:
        conversation.type === ConversationType.email_subject
          ? "email"
          : "whatsapp",
      messages: projected,
    },
    dernierEntrant: lastIncoming
      ? {
          id: lastIncoming.id,
          adresse: lastIncoming.senderRaw,
          nom:
            lastIncoming.senderName ??
            (lastIncoming.senderContact
              ? displayContact(lastIncoming.senderContact)
              : null),
          objet: lastIncoming.subjectLine,
          contenu:
            projected.find((m) => m.id === lastIncoming.id)?.contenu ??
            lastIncoming.content ??
            "",
        }
      : null,
  };
}

// ─────────────────────────────────────────────────────────────
// Le verdict — écrit sur la conversation, journalisé (M7.14)
// ─────────────────────────────────────────────────────────────

/** Catégories de bruit que le tri a le droit de poser (contrainte en base : jamais les deux autres). */
/**
 * La raison d'ignorance qui dérive de la NATURE de l'avis, quand c'est Relvo
 * qui fait taire : c'est ce que l'utilisateur lit dans « Ignorées ».
 */
export const IGNORE_REASON_OF_NATURE: Record<TriageNature, IgnoreReason> = {
  advertising: IgnoreReason.advertising,
  automatic: IgnoreReason.automatic,
  personal: IgnoreReason.personal,
  unwanted: IgnoreReason.unwanted,
  professional: IgnoreReason.other,
};

export const recordTriageVerdictSchema = z.object({
  conversationId: z.uuid(),
  /** Le message qui a déclenché le tri — porte l'entrée de journal. */
  messageId: z.uuid(),
  /** L'ACTION : à traiter (matter), à considérer (uncertain), rien à faire (noise). */
  verdict: z.enum(TriageVerdict),
  /** La NATURE, toujours posée par le modèle ; le filtre déterministe ne connaît que la publicité. */
  nature: z.enum(TriageNature).optional().nullable(),
  confidence: z.enum(TriageConfidence),
  /** Une phrase, visible dans la liste à trier. */
  reason: z.string().trim().min(1).max(1000),
  /** D'où vient le verdict : du modèle, ou du filtre déterministe (zéro jeton). */
  source: z.enum(["model", "deterministic"]),
  /** La proposition d'origine, intégrale, conservée pour la boucle d'apprentissage (05 §9.1). */
  proposal: z.record(z.string(), z.unknown()).optional().nullable(),
  /** Nom de la règle déterministe qui a conclu, le cas échéant. */
  rule: z.string().trim().max(200).optional().nullable(),
});

export type RecordTriageVerdictInput = z.input<
  typeof recordTriageVerdictSchema
>;

const VERDICT_LABELS: Record<TriageVerdict, string> = {
  noise: "rien à faire",
  matter: "à traiter",
  uncertain: "à considérer",
};
const CONFIDENCE_LABELS: Record<TriageConfidence, string> = {
  high: "haute",
  medium: "moyenne",
  low: "basse",
};
const NATURE_LABELS: Record<TriageNature, string> = {
  professional: "professionnel",
  advertising: "publicité",
  automatic: "automatique",
  personal: "personnel",
  unwanted: "indésirable",
};

/**
 * Dépose l'avis de tri sur la conversation (le DERNIER avis, 02) et journalise
 * la proposition. L'avis ne conditionne rien : la conversation est rangée et
 * lisible quel qu'il soit. Tient aussi la SÉRIE de « rien à faire » sûrs
 * (M25.11) et la rend : un avis « rien à faire » en confiance haute l'allonge,
 * tout autre la remet à zéro. Et la NATURE TENUE de la conversation (M30.3) :
 * elle prend celle de l'avis, et reste ce qu'elle était quand il n'en porte pas.
 */
export async function recordTriageVerdict(
  db: TenantDb,
  input: RecordTriageVerdictInput,
) {
  const data = recordTriageVerdictSchema.parse(input);
  const nature = data.nature ?? null;
  const now = new Date();
  const rienASur =
    data.verdict === TriageVerdict.noise &&
    data.confidence === TriageConfidence.high;
  return db.$transaction(async (tx) => {
    const { count } = await tx.conversation.updateMany({
      where: { id: data.conversationId },
      data: {
        triageVerdict: data.verdict,
        triageNature: nature,
        triageConfidence: data.confidence,
        triageReason: data.reason,
        triagedAt: now,
        noiseStreak: rienASur ? { increment: 1 } : 0,
        // La nature TENUE suit celle de l'avis, sauf quand il n'en porte pas (M30.3).
        ...natureATenir(nature),
      },
    });
    if (count === 0)
      throw new DomainError("NOT_FOUND", "Conversation introuvable.");
    const label = nature
      ? `${VERDICT_LABELS[data.verdict]} · ${NATURE_LABELS[nature]}`
      : VERDICT_LABELS[data.verdict];
    await logEvent(tx as Tx, {
      entityType: "message",
      entityId: data.messageId,
      messageId: data.messageId,
      eventType: EVENT_TYPES.triageVerdict,
      title:
        data.source === "deterministic"
          ? `Tri : ${label} (règle, sans appel)`
          : `Tri : ${label} (confiance ${CONFIDENCE_LABELS[data.confidence]})`,
      description: data.reason,
      actor: Actor.ai,
      metadata: {
        conversationId: data.conversationId,
        verdict: data.verdict,
        nature,
        confidence: data.confidence,
        reason: data.reason,
        source: data.source,
        rule: data.rule ?? null,
        proposal: data.proposal ?? null,
      },
    });
    const apres = await tx.conversation.findFirst({
      where: { id: data.conversationId },
      select: { noiseStreak: true },
    });
    return { triagedAt: now, noiseStreak: apres?.noiseStreak ?? 0 };
  });
}

// ─────────────────────────────────────────────────────────────
// Ouvrir ou rattacher — par les primitives du domaine, jamais à côté
// ─────────────────────────────────────────────────────────────

export const applyTriageMatterSchema = z.object({
  conversationId: z.uuid(),
  messageId: z.uuid(),
  /** Titre proposé ; à défaut, l'objet du fil (cas e-mail). */
  title: z.string().trim().min(1).max(200).optional().nullable(),
  /** Nom EXACT d'un domaine du compte, ou null. */
  folderName: z.string().trim().max(120).optional().nullable(),
  /** Nom libre quand aucun domaine ne convient (04 §10). */
  proposedFolder: z.string().trim().max(120).optional().nullable(),
  /** Référence d'un sujet ouvert que ce fil prolonge, ou null. */
  existingSubjectReference: z.string().trim().max(40).optional().nullable(),
  priority: z.enum(Priority).optional(),
  /**
   * Le DÉBUT de l'écoute sur un fil de messagerie directe — le premier message
   * de la salve que le tri a lue. Obligatoire sur la messagerie, sans objet
   * sur un fil e-mail (le sujet EST le fil, 04 §4).
   */
  anchorMessageId: z.uuid().optional().nullable(),
});

export type ApplyTriageMatterInput = z.input<typeof applyTriageMatterSchema>;

export type ApplyTriageMatterResult = {
  action: "opened" | "attached";
  subjectId: string;
  reference: string;
  folderId: string | null;
  proposedFolder: string | null;
};

/**
 * Le tri a conclu « sujet » avec assez de confiance : ouvrir un sujet sur le
 * fil, ou le rattacher au sujet ouvert qu'il prolonge. La logique teste
 * l'ANCRE, jamais le canal (04 §4) — c'est l'ancre que le canal décide :
 *
 *   • fil e-mail → ancre nulle : le sujet EST le fil, amont compris ;
 *   • fil WhatsApp DIRECT → ancre obligatoire, le premier message de la salve
 *     lue par le tri : l'écoute commence là (M7 tranche 11), et RATTACHER
 *     ouvre une écoute sur le sujet existant par la fonction de la fiche
 *     (« Lier à un sujet »), avec la même ancre — jamais le rattachement
 *     permanent de l'e-mail ;
 *   • un GROUPE se trie comme un direct, ancre obligatoire : c'est le
 *     pipeline qui décide QUAND le lire — sur une mention du dirigeant
 *     (M29.4) —, pas cette fonction.
 *
 *   • Le domaine est résolu par son NOM, parmi les domaines actifs du compte —
 *     jamais « Général », purement documentaire (invariant n°17) : un nom
 *     inconnu ou refusé laisse le sujet sans domaine, avec le domaine proposé.
 *   • Le domaine résolu est posé sur les messages que l'écoute couvre
 *     (05 §1.1 ter) : c'est lui qui donne son domaine au sujet.
 *   • Un sujet existant introuvable ou fermé n'est pas une erreur : on ouvre.
 */
export async function applyTriageMatter(
  db: TenantDb,
  input: ApplyTriageMatterInput,
): Promise<ApplyTriageMatterResult> {
  const data = applyTriageMatterSchema.parse(input);

  const conversation = assertFound(
    await db.conversation.findFirst({
      where: { id: data.conversationId },
      select: { id: true, type: true },
    }),
    "Conversation",
  );
  // Direct ou groupe : un fil de messagerie s'écoute depuis une ancre.
  const messagerie = conversation.type !== ConversationType.email_subject;
  if (messagerie && !data.anchorMessageId) {
    throw new DomainError(
      "VALIDATION",
      "Le tri d'un fil de messagerie exige le message où l'écoute commence.",
    );
  }
  const anchorMessageId = messagerie ? data.anchorMessageId! : null;
  const anchor = anchorMessageId
    ? assertFound(
        await db.message.findFirst({
          where: { id: anchorMessageId, conversationId: conversation.id },
          select: { id: true, createdAt: true },
        }),
        "Message d'ancrage",
      )
    : null;

  // Le dossier que le tri nomme, par son CHEMIN (M23.5) — ou son nom quand
  // il est seul à le porter ; un nom ambigu ne range rien.
  const folder = data.folderName
    ? resoudreDossier(await loadFolderTree(db), data.folderName).dossier
    : null;
  const folderId = folder?.id ?? null;
  const proposedFolder = folderId ? null : (data.proposedFolder ?? null);

  if (data.existingSubjectReference) {
    const existing = await db.subject.findFirst({
      where: {
        reference: data.existingSubjectReference,
        status: SubjectStatus.open,
      },
      select: { id: true, reference: true, folderId: true },
    });
    if (existing) {
      if (anchor) {
        await attachConversationToSubjectFromMessage(
          db,
          existing.id,
          anchor.id,
          Actor.ai,
        );
      } else {
        await attachEmailConversationToSubject(
          db,
          existing.id,
          conversation.id,
          Actor.ai,
        );
      }
      await db.subject.updateMany({
        where: { id: existing.id },
        data: { lastActivityAt: new Date() },
      });
      return {
        action: "attached",
        subjectId: existing.id,
        reference: existing.reference,
        folderId: existing.folderId,
        proposedFolder: null,
      };
    }
  }

  if (folderId) {
    await db.message.updateMany({
      where: {
        conversationId: conversation.id,
        folderId: null,
        // Avec une ancre, seuls les messages que l'écoute couvre sont classés.
        ...(anchor ? { createdAt: { gte: anchor.createdAt } } : {}),
      },
      data: { folderId },
    });
  }

  const subject = await openSubjectOnConversation(db, {
    conversationId: conversation.id,
    anchorMessageId,
    title: data.title ?? undefined,
    folderId,
    createdByActor: Actor.ai,
    priority: data.priority,
  });

  if (proposedFolder) {
    await db.subject.updateMany({
      where: { id: subject.id },
      data: { proposedFolder },
    });
  }

  return {
    action: "opened",
    subjectId: subject.id,
    reference: subject.reference,
    folderId,
    proposedFolder,
  };
}

// ─────────────────────────────────────────────────────────────
// Le compteur — une entrée par sollicitation (M7.16), l'échec (M7.15)
// ─────────────────────────────────────────────────────────────

export const AI_SOLICITATION_METADATA_VERSION = 1;

export const logAiSolicitationSchema = z.object({
  sollicitation: z.string().trim().min(1).max(40),
  tier: z.string().trim().min(1).max(40),
  modele: z.string().trim().min(1).max(120),
  niveau: z.string().trim().min(1).max(20),
  jetons: z.object({
    entree: z.number().int().nonnegative(),
    cacheLecture: z.number().int().nonnegative(),
    cacheEcriture: z.number().int().nonnegative(),
    sortie: z.number().int().nonnegative(),
    raisonnement: z.number().int().nonnegative(),
  }),
  cout: z.object({
    eur: z.number().nonnegative(),
    usd: z.number().nonnegative(),
    version: z.string(),
  }),
  dureeMs: z.number().int().nonnegative(),
  reponseId: z.string().optional().nullable(),
  /**
   * Jetons estimés du préfixe stable poussé — ce que le cache aurait dû
   * relire (M7.13). Null quand le site d'appel ne l'a pas mesuré.
   */
  prefixeStable: z.number().int().nonnegative().optional().nullable(),
  /** Appel en lot (rattrapage, M7.19) : niveau de service « flex », coût remisé. */
  lot: z.boolean().optional(),
  /** Secondes d'audio transcrites (tier « transcription », M22) ; absent sur les autres tiers. */
  audioSecondes: z.number().nonnegative().optional().nullable(),
  /** Le message qui a déclenché l'appel — clé de l'idempotence. */
  messageId: z.uuid().optional().nullable(),
  conversationId: z.uuid().optional().nullable(),
  subjectId: z.uuid().optional().nullable(),
});

export type LogAiSolicitationInput = z.input<typeof logAiSolicitationSchema>;

/**
 * Consigne un appel au modèle : sollicitation, tier, niveau de raisonnement,
 * jetons d'entrée / cache / sortie / raisonnement, coût converti en euros par la
 * table de tarifs versionnée (05 §10.6). C'est ce compteur qui alimentera le
 * disjoncteur (M14.5), pas la facture du fournisseur.
 */
export async function logAiSolicitation(
  db: TenantDb,
  input: LogAiSolicitationInput,
) {
  const data = logAiSolicitationSchema.parse(input);
  return logEvent(db as Tx, {
    entityType: "system",
    entityId: data.conversationId ?? data.subjectId ?? data.messageId ?? null,
    messageId: data.messageId ?? null,
    subjectId: data.subjectId ?? null,
    eventType: EVENT_TYPES.iaSollicitation,
    title: `Sollicitation « ${data.sollicitation} » — ${data.modele}`,
    description: `${data.cout.eur.toFixed(5)} € · ${data.dureeMs} ms`,
    actor: Actor.ai,
    metadata: {
      version: AI_SOLICITATION_METADATA_VERSION,
      sollicitation: data.sollicitation,
      tier: data.tier,
      modele: data.modele,
      niveau: data.niveau,
      jetons: data.jetons,
      cout: data.cout,
      dureeMs: data.dureeMs,
      reponseId: data.reponseId ?? null,
      prefixeStable: data.prefixeStable ?? null,
      lot: data.lot ?? false,
      ...(data.audioSecondes != null
        ? { audioSecondes: data.audioSecondes }
        : {}),
      conversationId: data.conversationId ?? null,
    },
  });
}

// ─────────────────────────────────────────────────────────────
// Les échecs — un appel qui n'a pas rendu sa réponse (M21.3)
// ─────────────────────────────────────────────────────────────

export const logAiFailureSchema = z.object({
  sollicitation: z.string().trim().min(1).max(40),
  /** Le motif prévu (`entree-trop-longue`, `plafond-sortie`, …) ou `inconnu`. */
  motif: z.string().trim().min(1).max(40),
  detail: z.string().trim().max(500),
  tier: z.string().trim().max(40).optional().nullable(),
  messageId: z.uuid().optional().nullable(),
  conversationId: z.uuid().optional().nullable(),
  subjectId: z.uuid().optional().nullable(),
});

export type LogAiFailureInput = z.input<typeof logAiFailureSchema>;

/**
 * Consigne un appel au modèle qui a échoué (M21.3) : avant de partir ou
 * pendant la réponse. Le pipeline d'arrivée a déjà ses entrées (`triage_failed`
 * et consorts) ; celle-ci est pour ce qui n'en avait pas — l'échange en tête —
 * et pour la fiche d'un compte, qui compte les tours en échec. La mesure d'un
 * appel parti et coûté se consigne À PART, par `logAiSolicitation`.
 */
export async function logAiFailure(db: TenantDb, input: LogAiFailureInput) {
  const data = logAiFailureSchema.parse(input);
  return logEvent(db as Tx, {
    entityType: "system",
    entityId: data.conversationId ?? data.subjectId ?? data.messageId ?? null,
    messageId: data.messageId ?? null,
    subjectId: data.subjectId ?? null,
    eventType: EVENT_TYPES.iaEchec,
    title: `Échec « ${data.sollicitation} » — ${data.motif}`,
    description: data.detail || null,
    actor: Actor.ai,
    metadata: {
      sollicitation: data.sollicitation,
      motif: data.motif,
      tier: data.tier ?? null,
      conversationId: data.conversationId ?? null,
    },
  });
}

export type AiFailureRow = {
  at: Date;
  sollicitation: string;
  motif: string;
  detail: string | null;
  tier: string | null;
  subjectId: string | null;
};

/** Les échecs d'un compte depuis une date, les plus récents d'abord. */
export async function listAiFailures(
  db: TenantDb,
  opts: { since: Date; limit?: number },
): Promise<AiFailureRow[]> {
  const rows = await db.eventLog.findMany({
    where: { eventType: EVENT_TYPES.iaEchec, createdAt: { gte: opts.since } },
    orderBy: { createdAt: "desc" },
    take: opts.limit ?? 50,
    select: {
      createdAt: true,
      description: true,
      metadata: true,
      subjectId: true,
    },
  });
  return rows.map((e) => {
    const m = (e.metadata ?? {}) as Record<string, unknown>;
    return {
      at: e.createdAt,
      sollicitation: typeof m.sollicitation === "string" ? m.sollicitation : "",
      motif: typeof m.motif === "string" ? m.motif : "inconnu",
      detail: e.description,
      tier: typeof m.tier === "string" ? m.tier : null,
      subjectId: e.subjectId,
    };
  });
}

// ─────────────────────────────────────────────────────────────
// La synthèse des sollicitations — le compteur relu (M7.13, M7.16)
// ─────────────────────────────────────────────────────────────

/**
 * Fenêtre pendant laquelle un appel du même compte est censé retrouver son
 * préfixe en cache : au-delà, un cache vide est normal, pas un silence.
 */
export const AI_CACHE_WINDOW_MS = 60 * 60 * 1000;
/**
 * Part du préfixe stable en deçà de laquelle un appel est un « silencieux » :
 * le cache aurait dû jouer, il n'a pas joué — ou pas assez. La moitié tolère
 * l'estimation grossière (~3,5 caractères par jeton) et la granularité du
 * cache du fournisseur.
 */
export const AI_CACHE_SILENT_RATIO = 0.5;

export type AiSolicitationRow = {
  at: Date;
  sollicitation: string;
  tier: string;
  modele: string;
  niveau: string;
  jetons: {
    entree: number;
    cacheLecture: number;
    cacheEcriture: number;
    sortie: number;
    raisonnement: number;
  };
  coutEur: number;
  dureeMs: number;
  prefixeStable: number | null;
  lot: boolean;
  /** Secondes d'audio (tier « transcription », M22) ; null sur les autres tiers. */
  audioSecondes: number | null;
  reponseId: string | null;
  subjectId: string | null;
  messageId: string | null;
};

export type AiSolicitationSummary = {
  sollicitation: string;
  appels: number;
  coutEur: number;
  entree: number;
  cacheLecture: number;
  sortie: number;
  raisonnement: number;
  dureeMsMoyenne: number;
  /** Secondes d'audio transcrites — ce qu'une dictée coûte réellement (M22). */
  audioSecondes: number;
  /** Appels qui portaient un préfixe stable mesuré. */
  mesures: number;
  /** Somme des préfixes stables attendus, sur les appels mesurés. */
  prefixeStable: number;
  /** Cache lu sur les appels mesurés. */
  cacheLectureMesuree: number;
  /** Appels dont le cache aurait dû jouer et n'a pas joué. */
  silencieux: AiSolicitationRow[];
};

function lireLigne(e: {
  createdAt: Date;
  metadata: unknown;
  subjectId: string | null;
  messageId: string | null;
}): AiSolicitationRow | null {
  const m = e.metadata as Record<string, unknown> | null;
  if (!m || typeof m.sollicitation !== "string") return null;
  const jetons = (m.jetons ?? {}) as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" ? v : 0);
  const cout = (m.cout ?? {}) as Record<string, unknown>;
  return {
    at: e.createdAt,
    sollicitation: m.sollicitation,
    tier: typeof m.tier === "string" ? m.tier : "",
    modele: typeof m.modele === "string" ? m.modele : "",
    niveau: typeof m.niveau === "string" ? m.niveau : "",
    jetons: {
      entree: n(jetons.entree),
      cacheLecture: n(jetons.cacheLecture),
      cacheEcriture: n(jetons.cacheEcriture),
      sortie: n(jetons.sortie),
      raisonnement: n(jetons.raisonnement),
    },
    coutEur: n(cout.eur),
    dureeMs: n(m.dureeMs),
    prefixeStable: typeof m.prefixeStable === "number" ? m.prefixeStable : null,
    lot: m.lot === true,
    audioSecondes: typeof m.audioSecondes === "number" ? m.audioSecondes : null,
    reponseId: typeof m.reponseId === "string" ? m.reponseId : null,
    subjectId: e.subjectId,
    messageId: e.messageId,
  };
}

/** Les sollicitations d'un compte depuis une date, dans l'ordre chronologique. */
export async function listAiSolicitations(
  db: TenantDb,
  opts: { since: Date },
): Promise<AiSolicitationRow[]> {
  const rows = await db.eventLog.findMany({
    where: {
      eventType: EVENT_TYPES.iaSollicitation,
      createdAt: { gte: opts.since },
    },
    orderBy: { createdAt: "asc" },
    select: {
      createdAt: true,
      metadata: true,
      subjectId: true,
      messageId: true,
    },
  });
  return rows.map(lireLigne).filter((r): r is AiSolicitationRow => r !== null);
}

/**
 * Le compteur relu, par sollicitation (M7.16), et le cache confronté à ce qu'il
 * aurait dû relire (M7.13) : un appel est « silencieux » quand il porte un
 * préfixe stable, qu'un appel du même compte l'a précédé dans la fenêtre du
 * cache, et que les jetons relus n'atteignent pas la part attendue du préfixe.
 * Le premier appel d'une fenêtre paie plein tarif : c'est normal, pas compté.
 * Lecture seule ; c'est le rapport `ia:journal` et, plus tard, le disjoncteur
 * (M14.5) qui consomment cette synthèse.
 */
export function summarizeAiSolicitations(
  rows: readonly AiSolicitationRow[],
): AiSolicitationSummary[] {
  const parSollicitation = new Map<string, AiSolicitationSummary>();
  let precedent: Date | null = null;
  for (const r of rows) {
    const s = parSollicitation.get(r.sollicitation) ?? {
      sollicitation: r.sollicitation,
      appels: 0,
      coutEur: 0,
      entree: 0,
      cacheLecture: 0,
      sortie: 0,
      raisonnement: 0,
      dureeMsMoyenne: 0,
      audioSecondes: 0,
      mesures: 0,
      prefixeStable: 0,
      cacheLectureMesuree: 0,
      silencieux: [],
    };
    s.appels += 1;
    s.coutEur += r.coutEur;
    s.entree +=
      r.jetons.entree + r.jetons.cacheLecture + r.jetons.cacheEcriture;
    s.cacheLecture += r.jetons.cacheLecture;
    s.sortie += r.jetons.sortie;
    s.raisonnement += r.jetons.raisonnement;
    s.dureeMsMoyenne += r.dureeMs;
    s.audioSecondes += r.audioSecondes ?? 0;
    if (r.prefixeStable !== null && r.prefixeStable > 0) {
      s.mesures += 1;
      s.prefixeStable += r.prefixeStable;
      s.cacheLectureMesuree += r.jetons.cacheLecture;
      const chaud =
        precedent !== null &&
        r.at.getTime() - precedent.getTime() <= AI_CACHE_WINDOW_MS;
      if (
        chaud &&
        r.jetons.cacheLecture < r.prefixeStable * AI_CACHE_SILENT_RATIO
      ) {
        s.silencieux.push(r);
      }
    }
    parSollicitation.set(r.sollicitation, s);
    precedent = r.at;
  }
  return [...parSollicitation.values()]
    .map((s) => ({
      ...s,
      dureeMsMoyenne: s.appels ? Math.round(s.dureeMsMoyenne / s.appels) : 0,
    }))
    .sort((a, b) => b.coutEur - a.coutEur);
}

/**
 * Une sollicitation par message, jamais deux : vrai si un appel de cette
 * sollicitation a déjà été consigné pour ce message.
 */
export async function hasAiSolicitationForMessage(
  db: TenantDb,
  messageId: string,
  sollicitation: string,
): Promise<boolean> {
  const found = await db.eventLog.findFirst({
    where: {
      eventType: EVENT_TYPES.iaSollicitation,
      messageId,
      metadata: { path: ["sollicitation"], equals: sollicitation },
    },
    select: { id: true },
  });
  return found !== null;
}

/**
 * Une structuration par sujet, jamais deux : vrai si un appel de cette
 * sollicitation a déjà été consigné pour ce sujet.
 */
export async function hasAiSolicitationForSubject(
  db: TenantDb,
  subjectId: string,
  sollicitation: string,
): Promise<boolean> {
  const found = await db.eventLog.findFirst({
    where: {
      eventType: EVENT_TYPES.iaSollicitation,
      subjectId,
      metadata: { path: ["sollicitation"], equals: sollicitation },
    },
    select: { id: true },
  });
  return found !== null;
}

/**
 * Le tri a échoué (modèle injoignable, sortie non conforme, erreur en base) :
 * la conversation reste orpheline, rien n'est inventé (M7.15). L'échec est
 * journalisé pour qu'on le voie — et pour qu'un message ne soit pas retenté à
 * l'infini si l'échec est structurel.
 */
export async function logTriageFailure(
  db: TenantDb,
  input: {
    conversationId: string;
    messageId: string;
    error: string;
    /** Le motif quand l'échec est prévu — plafond de sortie, entrée trop longue, sortie non conforme (tranche 8). */
    cause?: string | null;
  },
) {
  return logEvent(db as Tx, {
    entityType: "message",
    entityId: input.messageId,
    messageId: input.messageId,
    eventType: EVENT_TYPES.triageFailed,
    title: "Tri interrompu — la conversation reste à trier",
    description: input.error.slice(0, 500),
    actor: Actor.system,
    metadata: {
      conversationId: input.conversationId,
      cause: input.cause ?? null,
    },
  });
}

// ─────────────────────────────────────────────────────────────
// Les pastilles — ce que Relvo a fait en l'absence de l'utilisateur
// ─────────────────────────────────────────────────────────────

/** Les deux onglets de Conversations qui se « voient » : un flux, pas un stock. */
export type SeenConversationFilter = "followed" | "ignored";

export type ConversationBadges = {
  /** STOCK : toutes les conversations sans sujet — se vide en triant. */
  unsorted: number;
  /** FLUX : sujets ouverts ou rattachements par Relvo depuis le dernier passage. */
  followed: number;
  /** FLUX : conversations que Relvo a fait taire depuis le dernier passage. */
  ignored: number;
};

/**
 * Les trois pastilles du sélecteur de Conversations. Une seule règle de
 * lecture : le chiffre dit CE QUI ATTEND l'utilisateur ici. Sur « Sans sujet »
 * c'est un travail, le résidu de Relvo — le chiffre ne tombe que quand le tri
 * est fait. Sur « Suivies » et « Ignorées » c'est un coup d'œil sur ce que
 * Relvo a rangé — le chiffre tombe quand l'onglet a été vu. Un geste de
 * l'utilisateur ne bouge jamais les deux flux : ils ne comptent que Relvo.
 */
export async function getConversationBadges(
  db: TenantDb,
  accountId: string,
): Promise<ConversationBadges> {
  const seen = await db.account.findUnique({
    where: { id: accountId },
    select: { followedSeenAt: true, ignoredSeenAt: true },
  });
  const followedSince = seen?.followedSeenAt ?? undefined;
  const ignoredSince = seen?.ignoredSeenAt ?? undefined;
  const [unsorted, opened, attached, ignored] = await Promise.all([
    countUnsortedConversations(db),
    db.subject.count({
      where: {
        createdByActor: Actor.ai,
        ...(followedSince ? { createdAt: { gt: followedSince } } : {}),
      },
    }),
    db.eventLog.count({
      where: {
        eventType: EVENT_TYPES.conversationAttached,
        actor: Actor.ai,
        ...(followedSince ? { createdAt: { gt: followedSince } } : {}),
      },
    }),
    db.conversation.count({
      where: {
        status: ConversationStatus.ignored,
        ignoredByActor: Actor.ai,
        ...(ignoredSince ? { triagedAt: { gt: ignoredSince } } : {}),
      },
    }),
  ]);
  return { unsorted, followed: opened + attached, ignored };
}

/**
 * L'utilisateur a vu l'onglet : la pastille tombe. Une visite n'est pas une
 * décision — rien n'est journalisé. `Account` n'est pas scopé par le client
 * tenant, d'où l'identifiant explicite.
 */
export async function markConversationFilterSeen(
  db: TenantDb,
  accountId: string,
  filter: SeenConversationFilter,
  at: Date = new Date(),
): Promise<void> {
  await db.account.update({
    where: { id: accountId },
    data:
      filter === "followed" ? { followedSeenAt: at } : { ignoredSeenAt: at },
  });
}
