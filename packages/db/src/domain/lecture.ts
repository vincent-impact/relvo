import {
  AbsorptionStatus,
  ChannelType,
  ConversationType,
  KnowledgeKind,
  MessageStatus,
  SubjectStatus,
  TaskStatus,
} from "../generated/prisma/client";
import type { TenantDb } from "../tenant";
import {
  annuaireDesMentions,
  avecLaCitation,
  ecrireMentions,
  idsDesMentions,
} from "./annuaire-messagerie";
import { normalizeSubjectLine } from "./conversations";
import { assertFound } from "./errors";
import { EVENT_TYPES } from "./events";
import { arbreOrdonne } from "./folders";
import { fournisseurDonneLeFil, genreDeLaCle } from "./identite-email";
import { secteursDuCompte } from "./metiers";

// LA LECTURE EN CINQ QUESTIONS (M31) — ce que le domaine en donne à lire.
//
// Trois projections :
//
//   · LE COMPTE, la partie fixe de l'appel (M31.2). Elle ne porte RIEN de ce
//     qui change avec le courrier — ni sujet ouvert, ni compteur, ni date :
//     c'est ce qui la laisse relire en cache d'un message à l'autre ;
//   · LES SUJETS OÙ LA LIAISON CHERCHE (M31.5) : les sujets ouverts ou validés
//     du compte, avec ce que le code compare pour proposer des candidats —
//     les adresses et les contacts des conversations qui les portent, les
//     objets de leurs e-mails, la date de leur dernier message. Elle change
//     avec le courrier, et se lit à chaque message.
//
//   · LA CONVERSATION, pour la continuité (M31.4) : son actualité, le sujet de
//     cette actualité, et ses sujets précédents — ceux que ses messages
//     portent, du plus récent au plus ancien.
//
//   · L'ÉVÉNEMENT À LIRE (M31.10) : l'e-mail qui vient d'arriver, ou la salve
//     de messagerie depuis la dernière lecture, avec ce que le code sait de
//     sa conversation — qui parle, ses tâches ouvertes, le fil de l'e-mail.
//     Un GROUPE de messagerie a le sien (M34.4, `getLectureGroupe`) : tout ce
//     qui s'y est dit depuis sa dernière lecture, mentions lisibles.

/** Miroir structurel de `CompteLecture` (application). */
export type LectureAccountProjection = {
  /** Le dirigeant, nommé comme tel — jamais présenté comme « l'entreprise ». */
  dirigeant: string;
  /** Raison sociale ; le compte n'en porte pas encore. */
  entreprise: string | null;
  /** Adresses des boîtes et numéros des messageries ACTIFS : c'est « vous ». */
  messageries: string[];
  secteurs: ("food" | "construction" | "other")[];
  /**
   * Les dossiers actifs de l'ancien arbre par leur CHEMIN, en ordre d'arbre,
   * « Général » exclu. Vide pour un compte qui a des activités : ses dossiers
   * se lisent avec elles (`indicesDActivite`, M36.6).
   */
  domaines: { nom: string; description: string | null }[];
  /**
   * Les instructions que le dirigeant a écrites pour tout son compte — les
   * notes LUES qui valent partout (sans domicile, ou de « Général »), par nom.
   * Elles précisent ce qui mérite d'être suivi (M31.6).
   */
  instructionsGenerales: { titre: string; contenu: string }[];
  /**
   * Les instructions écrites pour UN dossier — les notes LUES des dossiers
   * actifs, par chemin de dossier puis par nom. Elles valent pour ce qui s'y
   * range (M31.12).
   */
  instructionsDossiers: { dossier: string; titre: string; contenu: string }[];
};

/** Le compte tel que la lecture le lit — cinq lectures, aucune écriture. */
export async function getLectureAccount(
  db: TenantDb,
  accountId: string,
): Promise<LectureAccountProjection> {
  const [account, folders, channels, instructions] = await Promise.all([
    db.account.findUnique({
      where: { id: accountId },
      select: { firstName: true, lastName: true, sectors: true },
    }),
    db.folder.findMany({
      // Les dossiers d'une activité se lisent avec elle (`indicesDActivite`).
      where: { isActive: true, activityId: null },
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
    db.channel.findMany({
      where: {
        type: { in: [ChannelType.email, ChannelType.whatsapp] },
        isActive: true,
      },
      select: { identifier: true },
      orderBy: { identifier: "asc" },
    }),
    db.knowledgeDocument.findMany({
      where: {
        kind: KnowledgeKind.note,
        absorptionStatus: AbsorptionStatus.read,
        activityId: null,
        // Celles d'un dossier de l'ancien arbre, et celles qui n'ont aucun
        // domicile : elles valent partout (M43.7).
        OR: [
          { folderId: null },
          { folder: { is: { isActive: true, activityId: null } } },
        ],
      },
      select: {
        name: true,
        content: true,
        folderId: true,
        folder: { select: { isDefault: true } },
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    }),
  ]);
  const compte = assertFound(account, "Compte");
  const description = new Map(folders.map((f) => [f.id, f.description]));
  const arbre = arbreOrdonne(new Map(folders.map((f) => [f.id, f])));
  return {
    dirigeant: `${compte.firstName} ${compte.lastName}`.trim(),
    entreprise: null,
    messageries: channels.map((c) => c.identifier),
    secteurs: await secteursDuCompte(db, compte.sectors),
    domaines: arbre.map((f) => ({
      nom: f.path,
      description: description.get(f.id) ?? null,
    })),
    instructionsGenerales: instructions
      .filter((i) => i.folderId === null || i.folder?.isDefault)
      .map((i) => ({ titre: i.name, contenu: i.content ?? "" })),
    instructionsDossiers: arbre.flatMap((f) =>
      instructions
        .filter((i) => i.folderId === f.id && !i.folder?.isDefault)
        .map((i) => ({
          dossier: f.path,
          titre: i.name,
          contenu: i.content ?? "",
        })),
    ),
  };
}

/**
 * Un sujet où la liaison cherche — miroir structurel de ce que
 * `proposerCandidats` compare (application).
 */
export type LectureSubjectProjection = {
  id: string;
  reference: string;
  title: string;
  summary: string;
  status: "open" | "validated";
  /**
   * Les adresses et les numéros des conversations qui le portent, en
   * minuscules — jamais ceux du compte : toutes ses boîtes sont « vous ». Un
   * groupe WhatsApp n'en donne aucune : un groupe n'est pas un contact.
   */
  adresses: string[];
  /** Les contacts enregistrés de ces conversations. */
  contacts: string[];
  /** Les objets des e-mails qu'il porte, du plus ancien au plus récent, sans doublon. */
  objets: string[];
  /** Quand il a bougé pour la dernière fois : son dernier message ou son ouverture, au plus récent. */
  dernierAt: Date;
};

/**
 * Les sujets où la liaison cherche : ouverts ou validés, JAMAIS fermés —
 * un sujet fermé ne se rouvre pas. Cinq lectures, quel que soit le nombre de
 * sujets ; aucune écriture.
 */
export async function listLectureSubjects(
  db: TenantDb,
  accountId: string,
): Promise<LectureSubjectProjection[]> {
  const [account, channels, subjects] = await Promise.all([
    db.account.findUnique({
      where: { id: accountId },
      select: { email: true },
    }),
    db.channel.findMany({ select: { identifier: true } }),
    db.subject.findMany({
      where: {
        status: { in: [SubjectStatus.open, SubjectStatus.validated] },
      },
      select: {
        id: true,
        reference: true,
        title: true,
        summary: true,
        status: true,
        openedAt: true,
      },
      orderBy: { reference: "asc" },
    }),
  ]);
  const compte = assertFound(account, "Compte");
  if (subjects.length === 0) return [];
  const ids = subjects.map((s) => s.id);
  const [parConversation, parObjet] = await Promise.all([
    db.message.groupBy({
      by: ["subjectId", "conversationId"],
      where: { subjectId: { in: ids } },
      _max: { receivedAt: true, sentAt: true, createdAt: true },
    }),
    db.message.groupBy({
      by: ["subjectId", "subjectLine"],
      where: { subjectId: { in: ids }, subjectLine: { not: null } },
      _min: { createdAt: true },
    }),
  ]);
  const conversations = await db.conversation.findMany({
    where: {
      id: { in: [...new Set(parConversation.map((g) => g.conversationId))] },
    },
    select: {
      id: true,
      type: true,
      interlocutorRaw: true,
      participantsRaw: true,
      contactId: true,
    },
  });
  const conversation = new Map(conversations.map((c) => [c.id, c]));
  const norme = (a: string) => a.trim().toLowerCase();
  const vous = new Set(
    [compte.email, ...channels.map((c) => c.identifier)]
      .filter((a): a is string => !!a)
      .map(norme),
  );

  return subjects.map((s) => {
    const adresses = new Set<string>();
    const contacts = new Set<string>();
    let dernier = s.openedAt.getTime();
    for (const g of parConversation) {
      if (g.subjectId !== s.id) continue;
      // Le dernier message de cette conversation dans le sujet : reçu, sinon envoyé, sinon créé.
      const quand =
        Math.max(
          g._max.receivedAt?.getTime() ?? 0,
          g._max.sentAt?.getTime() ?? 0,
        ) ||
        (g._max.createdAt?.getTime() ?? 0);
      dernier = Math.max(dernier, quand);
      const c = conversation.get(g.conversationId);
      if (!c || c.type === ConversationType.whatsapp_group) continue;
      if (c.contactId) contacts.add(c.contactId);
      for (const a of [c.interlocutorRaw, ...c.participantsRaw]) {
        if (a && norme(a) && !vous.has(norme(a))) adresses.add(norme(a));
      }
    }
    const objets = parObjet
      .filter((g) => g.subjectId === s.id && g.subjectLine?.trim())
      .sort(
        (a, b) =>
          (a._min.createdAt?.getTime() ?? 0) -
            (b._min.createdAt?.getTime() ?? 0) ||
          a.subjectLine!.localeCompare(b.subjectLine!),
      )
      .map((g) => g.subjectLine!.trim());
    return {
      id: s.id,
      reference: s.reference,
      title: s.title,
      summary: s.summary ?? "",
      status: s.status === SubjectStatus.validated ? "validated" : "open",
      adresses: [...adresses].sort(),
      contacts: [...contacts].sort(),
      objets: [...new Set(objets)],
      dernierAt: new Date(dernier),
    };
  });
}

/** Un sujet tel que la continuité le montre. */
export type LectureSubjectRef = {
  id: string;
  reference: string;
  title: string;
  summary: string;
  status: "open" | "validated";
  /** Quand il a bougé pour la dernière fois : son dernier message ou son ouverture, au plus récent. */
  dernierAt: Date;
};

/** La conversation telle que la lecture la lit pour la continuité. */
export type LectureConversationProjection = {
  id: string;
  /** La nature tenue, ou null tant que rien ne l'a posée. */
  nature: string | null;
  ignoree: boolean;
  /** De quoi parlent ses derniers échanges — null tant que rien ne l'a écrite. */
  actualite: { title: string; summary: string; at: Date } | null;
  /** Le sujet de l'actualité — null s'il n'y en a pas, ou s'il est fermé : un sujet fermé ne se rouvre pas. */
  sujetActualite: LectureSubjectRef | null;
  /**
   * Ses sujets précédents : ceux que ses messages portent, ouverts ou validés,
   * hors celui de l'actualité, du plus récent au plus ancien DANS CETTE
   * conversation — `limite` au plus.
   */
  precedents: LectureSubjectRef[];
  /** Les sujets dont le dirigeant l'a déliée : elle n'y revient pas d'elle-même (M30.5). */
  sujetsDelies: string[];
};

/** Sujets précédents rendus par défaut : les deux que la lecture montre. */
export const LECTURE_PRECEDENTS = 2;

/**
 * La conversation pour la continuité — quatre lectures, aucune écriture.
 */
export async function getLectureConversation(
  db: TenantDb,
  conversationId: string,
  limite: number = LECTURE_PRECEDENTS,
): Promise<LectureConversationProjection> {
  const [conversation, parSujet] = await Promise.all([
    db.conversation.findFirst({
      where: { id: conversationId },
      select: {
        id: true,
        nature: true,
        status: true,
        actualiteTitle: true,
        actualiteSummary: true,
        actualiteSubjectId: true,
        actualiteAt: true,
        sujetsDelies: true,
      },
    }),
    db.message.groupBy({
      by: ["subjectId"],
      where: { conversationId, subjectId: { not: null } },
      _max: { receivedAt: true, sentAt: true, createdAt: true },
    }),
  ]);
  const c = assertFound(conversation, "Conversation");
  const quand = (m: {
    receivedAt: Date | null;
    sentAt: Date | null;
    createdAt: Date | null;
  }) =>
    Math.max(m.receivedAt?.getTime() ?? 0, m.sentAt?.getTime() ?? 0) ||
    (m.createdAt?.getTime() ?? 0);
  // Quand chaque sujet a été vu pour la dernière fois DANS cette conversation.
  const ici = new Map(
    parSujet
      .filter((g) => g.subjectId)
      .map((g) => [g.subjectId!, quand(g._max)]),
  );
  const ids = [
    ...new Set([
      ...ici.keys(),
      ...(c.actualiteSubjectId ? [c.actualiteSubjectId] : []),
    ]),
  ];
  const [subjects, partout] = ids.length
    ? await Promise.all([
        db.subject.findMany({
          where: {
            id: { in: ids },
            status: { in: [SubjectStatus.open, SubjectStatus.validated] },
          },
          select: {
            id: true,
            reference: true,
            title: true,
            summary: true,
            status: true,
            openedAt: true,
          },
        }),
        db.message.groupBy({
          by: ["subjectId"],
          where: { subjectId: { in: ids } },
          _max: { receivedAt: true, sentAt: true, createdAt: true },
        }),
      ])
    : [[], []];
  const dernier = new Map(
    partout
      .filter((g) => g.subjectId)
      .map((g) => [g.subjectId!, quand(g._max)]),
  );
  const montrer = (s: (typeof subjects)[number]): LectureSubjectRef => ({
    id: s.id,
    reference: s.reference,
    title: s.title,
    summary: s.summary ?? "",
    status: s.status === SubjectStatus.validated ? "validated" : "open",
    dernierAt: new Date(Math.max(s.openedAt.getTime(), dernier.get(s.id) ?? 0)),
  });
  const actualite =
    c.actualiteTitle !== null && c.actualiteAt !== null
      ? {
          title: c.actualiteTitle,
          summary: c.actualiteSummary ?? "",
          at: c.actualiteAt,
        }
      : null;
  const delies = new Set(c.sujetsDelies);
  const duActu =
    subjects.find((s) => s.id === c.actualiteSubjectId && !delies.has(s.id)) ??
    null;
  return {
    id: c.id,
    nature: c.nature,
    ignoree: c.status === "ignored",
    actualite,
    sujetActualite: actualite && duActu ? montrer(duActu) : null,
    precedents: subjects
      .filter((s) => s.id !== duActu?.id && ici.has(s.id) && !delies.has(s.id))
      .sort((a, b) => (ici.get(b.id) ?? 0) - (ici.get(a.id) ?? 0))
      .slice(0, Math.max(0, limite))
      .map(montrer),
    sujetsDelies: c.sujetsDelies,
  };
}

// ─────────────────────────────────────────────────────────────
// L'événement à lire (M31.10)
// ─────────────────────────────────────────────────────────────

/** Un message de l'événement, tel que la lecture le lit. */
export type LectureMessageProjection = {
  id: string;
  sens: "incoming" | "outgoing";
  /** L'adresse ou le numéro de l'expéditeur, en minuscules. */
  expediteur: string | null;
  nom: string | null;
  objet: string | null;
  texte: string;
  pieces: { nom: string; etiquette: string | null }[];
  /** Quand il a été reçu ou envoyé. */
  at: Date;
  /** Quand il est entré en base : l'ordre de lecture. */
  createdAt: Date;
  /** GROUPE : il mentionne le dirigeant, ou répond à l'un de ses messages. */
  mention?: boolean;
};

export type LectureEvenementProjection = {
  conversation: {
    id: string;
    canal: "email" | "whatsapp";
    /** Un groupe de messagerie : il a son événement à lui (`getLectureGroupe`). */
    groupe: boolean;
    /** Une personne ou un groupe sur la messagerie, une personne par e-mail, ou un fil d'e-mails à plusieurs. */
    genre: "whatsapp" | "whatsapp-groupe" | "email-personne" | "email-fil";
    ignoree: boolean;
    titre: string;
    /** Les autres — jamais le compte : toutes ses boîtes sont « vous ». */
    adresses: string[];
    contacts: string[];
    /** La série de « rien à faire » en cours. */
    serie: number;
    lectureUntil: Date | null;
    /** Depuis quand le canal est relié : avant, c'est de l'historique. */
    connecteLe: Date | null;
  };
  /** Le message qui déclenche la lecture. */
  declencheur: { id: string; createdAt: Date; at: Date; dejaLu: boolean };
  /** Le dernier message de la conversation, tous sens confondus. */
  dernierId: string | null;
  /**
   * Ce qui est à lire : l'e-mail déclencheur ; sur la messagerie, la salve —
   * les messages entrés depuis la dernière lecture, dans la fenêtre donnée.
   */
  messages: LectureMessageProjection[];
  /** Les tâches ouvertes de la conversation, de la plus ancienne à la plus récente. */
  taches: {
    id: string;
    titre: string;
    date: string | null;
    sujetId: string | null;
    sujetRef: string | null;
    /** Quand elle a été créée. */
    at: Date;
  }[];
  /** E-MAIL : il ouvre un fil que sa conversation n'a jamais vu. Faux sur la messagerie. */
  nouveauFil: boolean;
  /** E-MAIL : le sujet, ouvert ou validé, où sont les messages précédents de son fil. */
  sujetDuFilId: string | null;
};

/** Messages lus au plus en une salve : le reste attend la lecture suivante. */
export const LECTURE_SALVE_MAX = 30;

/**
 * L'événement à lire, d'après le message qui déclenche la lecture — six
 * lectures, aucune écriture.
 *
 * « Déjà lu » : sur la messagerie, le message est entré avant le repère de la
 * conversation (`lectureUntil`) ; par e-mail, chaque message se lit seul, et
 * c'est le journal qui dit qu'il l'a été.
 */
export async function getLectureEvenement(
  db: TenantDb,
  input: {
    conversationId: string;
    messageId: string;
    /** La fenêtre d'une salve de messagerie, en millisecondes. */
    fenetreSalveMs: number;
  },
): Promise<LectureEvenementProjection> {
  const [conversation, declencheur, account, channels, dernier] =
    await Promise.all([
      db.conversation.findFirst({
        where: { id: input.conversationId },
        select: {
          id: true,
          type: true,
          key: true,
          title: true,
          status: true,
          contactId: true,
          contactIds: true,
          interlocutorRaw: true,
          participantsRaw: true,
          noiseStreak: true,
          lectureUntil: true,
          channel: {
            select: {
              type: true,
              config: { select: { provider: true, lastSyncAt: true } },
            },
          },
        },
      }),
      db.message.findFirst({
        where: { id: input.messageId, conversationId: input.conversationId },
        select: {
          id: true,
          channelId: true,
          createdAt: true,
          receivedAt: true,
          sentAt: true,
          subjectLine: true,
          externalThreadId: true,
          channel: { select: { config: { select: { provider: true } } } },
        },
      }),
      db.account.findFirst({ select: { email: true } }),
      db.channel.findMany({ select: { identifier: true } }),
      db.message.findFirst({
        where: { conversationId: input.conversationId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true },
      }),
    ]);
  const c = assertFound(conversation, "Conversation");
  const d = assertFound(declencheur, "Message");
  const email = c.type === ConversationType.email_subject;
  const norme = (a: string) => a.trim().toLowerCase();
  const vous = new Set(
    [account?.email, ...channels.map((ch) => ch.identifier)]
      .filter((a): a is string => !!a)
      .map(norme),
  );
  const adresses = [
    ...new Set(
      [c.interlocutorRaw, ...c.participantsRaw]
        .filter((a): a is string => !!a && !!norme(a))
        .map(norme)
        .filter((a) => !vous.has(a)),
    ),
  ].sort();

  // Ce qui est à lire.
  // La fenêtre d'une salve se mesure sur la DATE des messages — un historique
  // importé d'un coup n'est pas une salve —, le repère sur leur entrée en base.
  const at = d.receivedAt ?? d.sentAt ?? d.createdAt;
  const borne = new Date(at.getTime() - input.fenetreSalveMs);
  const [lus, taches, dejaJournalise] = await Promise.all([
    db.message.findMany({
      where: email
        ? { id: d.id }
        : {
            conversationId: c.id,
            status: { not: MessageStatus.ignored },
            ...(c.lectureUntil ? { createdAt: { gt: c.lectureUntil } } : {}),
            OR: [
              { receivedAt: { gt: borne } },
              { receivedAt: null, sentAt: { gt: borne } },
              { receivedAt: null, sentAt: null, createdAt: { gt: borne } },
            ],
          },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: LECTURE_SALVE_MAX,
      select: {
        id: true,
        direction: true,
        senderRaw: true,
        senderName: true,
        subjectLine: true,
        content: true,
        receivedAt: true,
        sentAt: true,
        createdAt: true,
        attachments: {
          select: { name: true, aiLabel: true },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    db.task.findMany({
      where: { conversationId: c.id, status: TaskStatus.open },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        title: true,
        startDate: true,
        subjectId: true,
        createdAt: true,
        subject: { select: { reference: true } },
      },
    }),
    email
      ? db.eventLog.findFirst({
          where: {
            messageId: d.id,
            eventType: {
              in: [EVENT_TYPES.lectureAppliquee, EVENT_TYPES.triageVerdict],
            },
          },
          select: { id: true },
        })
      : null,
  ]);

  // LE FIL de l'e-mail : l'identifiant du fournisseur quand il en donne un —
  // il vaut dans toute la boîte —, sinon l'objet normalisé, qui ne vaut que
  // dans la conversation.
  let nouveauFil = false;
  let sujetDuFilId: string | null = null;
  if (email) {
    const thread =
      fournisseurDonneLeFil(d.channel.config?.provider) &&
      d.externalThreadId?.trim()
        ? d.externalThreadId.trim()
        : null;
    const objet = d.subjectLine ? normalizeSubjectLine(d.subjectLine) : "";
    const avant = thread
      ? await db.message.findMany({
          where: {
            channelId: d.channelId,
            externalThreadId: thread,
            id: { not: d.id },
            createdAt: { lte: d.createdAt },
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 50,
          select: {
            conversationId: true,
            subjectLine: true,
            subject: { select: { id: true, status: true } },
          },
        })
      : objet
        ? (
            await db.message.findMany({
              where: {
                conversationId: c.id,
                id: { not: d.id },
                createdAt: { lte: d.createdAt },
                subjectLine: { not: null },
              },
              orderBy: [{ createdAt: "desc" }, { id: "desc" }],
              take: 200,
              select: {
                conversationId: true,
                subjectLine: true,
                subject: { select: { id: true, status: true } },
              },
            })
          ).filter((m) => normalizeSubjectLine(m.subjectLine ?? "") === objet)
        : [];
    nouveauFil = !avant.some((m) => m.conversationId === c.id);
    sujetDuFilId =
      avant.find((m) => m.subject && m.subject.status !== SubjectStatus.closed)
        ?.subject?.id ?? null;
  }

  return {
    conversation: {
      id: c.id,
      canal: c.channel.type === ChannelType.email ? "email" : "whatsapp",
      groupe: c.type === ConversationType.whatsapp_group,
      genre: !email
        ? "whatsapp"
        : genreDeLaCle(c.key) === "fil" || c.participantsRaw.length >= 2
          ? "email-fil"
          : "email-personne",
      ignoree: c.status === "ignored",
      titre: c.title,
      adresses,
      contacts: [
        ...new Set([...(c.contactId ? [c.contactId] : []), ...c.contactIds]),
      ],
      serie: c.noiseStreak,
      lectureUntil: c.lectureUntil,
      connecteLe: c.channel.config?.lastSyncAt ?? null,
    },
    declencheur: {
      id: d.id,
      createdAt: d.createdAt,
      at,
      dejaLu: email
        ? dejaJournalise !== null
        : !!c.lectureUntil && d.createdAt <= c.lectureUntil,
    },
    dernierId: dernier?.id ?? null,
    messages: lus.reverse().map((m) => ({
      id: m.id,
      sens: m.direction === "outgoing" ? "outgoing" : "incoming",
      expediteur: m.senderRaw ? norme(m.senderRaw) : null,
      nom: m.senderName,
      objet: m.subjectLine,
      texte: m.content ?? "",
      pieces: m.attachments.map((p) => ({ nom: p.name, etiquette: p.aiLabel })),
      at: m.receivedAt ?? m.sentAt ?? m.createdAt,
      createdAt: m.createdAt,
    })),
    taches: taches.map((t) => ({
      id: t.id,
      titre: t.title,
      date: t.startDate?.toISOString().slice(0, 10) ?? null,
      sujetId: t.subjectId,
      sujetRef: t.subject?.reference ?? null,
      at: t.createdAt,
    })),
    nouveauFil,
    sujetDuFilId,
  };
}

// ─────────────────────────────────────────────────────────────
// L'événement d'un groupe (M34.4)
// ─────────────────────────────────────────────────────────────

/**
 * Messages d'un groupe pris en une lecture, les derniers : ce qui s'est dit
 * avant eux ne sera pas lu. La lecture en montre moins encore au modèle.
 */
export const LECTURE_GROUPE_MAX = 200;

/**
 * UN GROUPE SE LIT DEPUIS SA DERNIÈRE LECTURE (M34.4) — pas par salve : tout
 * ce qui s'y est dit depuis le repère (`lectureUntil`), reçu ou envoyé, les
 * `LECTURE_GROUPE_MAX` derniers messages au plus. Chaque message est rendu tel
 * que Relvo le lit : mentions résolues par l'annuaire (« @vous » pour le
 * dirigeant), et la réponse à l'un de ses messages rappelée en tête.
 *
 * Rend null quand il n'y a rien à lire : ce n'est pas un groupe, il est
 * ignoré, ou rien ne s'y est dit depuis la dernière lecture.
 *
 * LA PREMIÈRE LECTURE d'un groupe (son repère est vide) prend le fil depuis
 * son début et laisse ce qu'un sujet porte déjà : ces messages-là ont été
 * rangés par le dirigeant, ils ne se relisent pas.
 */
export async function getLectureGroupe(
  db: TenantDb,
  input: { conversationId: string },
): Promise<LectureEvenementProjection | null> {
  const c = await db.conversation.findFirst({
    where: {
      id: input.conversationId,
      type: ConversationType.whatsapp_group,
    },
    select: {
      id: true,
      title: true,
      status: true,
      noiseStreak: true,
      lectureUntil: true,
      channel: { select: { config: { select: { lastSyncAt: true } } } },
    },
  });
  if (!c || c.status === "ignored") return null;
  const premiere = c.lectureUntil === null;
  const depuis = c.lectureUntil;
  const [lus, taches, dernier] = await Promise.all([
    db.message.findMany({
      where: {
        conversationId: c.id,
        status: { not: MessageStatus.ignored },
        ...(depuis ? { createdAt: { gt: depuis } } : {}),
        ...(premiere ? { subjectId: null } : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: LECTURE_GROUPE_MAX,
      select: {
        id: true,
        direction: true,
        senderRaw: true,
        senderName: true,
        content: true,
        quotedSelfText: true,
        mentionsSelf: true,
        receivedAt: true,
        sentAt: true,
        createdAt: true,
        attachments: {
          select: { name: true, aiLabel: true },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
    db.task.findMany({
      where: { conversationId: c.id, status: TaskStatus.open },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        title: true,
        startDate: true,
        subjectId: true,
        createdAt: true,
        subject: { select: { reference: true } },
      },
    }),
    db.message.findFirst({
      where: { conversationId: c.id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { id: true },
    }),
  ]);
  if (lus.length === 0) return null;
  lus.reverse();
  const annuaire = await annuaireDesMentions(db, [
    ...new Set(lus.flatMap((m) => idsDesMentions(m.content))),
  ]);
  const norme = (a: string) => a.trim().toLowerCase();
  const fin = lus[lus.length - 1]!;
  return {
    conversation: {
      id: c.id,
      canal: "whatsapp",
      groupe: true,
      genre: "whatsapp-groupe",
      ignoree: false,
      titre: c.title,
      // Un groupe n'est pas un contact : « le même contact », pour la liaison,
      // est l'auteur d'un message.
      adresses: [],
      contacts: [],
      serie: c.noiseStreak,
      lectureUntil: c.lectureUntil,
      connecteLe: c.channel.config?.lastSyncAt ?? null,
    },
    declencheur: {
      id: fin.id,
      createdAt: fin.createdAt,
      at: fin.receivedAt ?? fin.sentAt ?? fin.createdAt,
      dejaLu: false,
    },
    dernierId: dernier?.id ?? null,
    messages: lus.map((m) => ({
      id: m.id,
      sens: m.direction === "outgoing" ? "outgoing" : "incoming",
      expediteur: m.senderRaw ? norme(m.senderRaw) : null,
      nom: m.senderName,
      objet: null,
      texte: ecrireMentions(
        avecLaCitation(m.content, m.quotedSelfText),
        annuaire,
      ),
      pieces: m.attachments.map((p) => ({ nom: p.name, etiquette: p.aiLabel })),
      at: m.receivedAt ?? m.sentAt ?? m.createdAt,
      createdAt: m.createdAt,
      mention: m.direction !== "outgoing" && m.mentionsSelf,
    })),
    taches: taches.map((t) => ({
      id: t.id,
      titre: t.title,
      date: t.startDate?.toISOString().slice(0, 10) ?? null,
      sujetId: t.subjectId,
      sujetRef: t.subject?.reference ?? null,
      at: t.createdAt,
    })),
    nouveauFil: false,
    sujetDuFilId: null,
  };
}

/**
 * RÉSERVE la lecture d'un groupe : avance son repère de `de` à `a`, seulement
 * s'il vaut encore `de`. Une lecture du matin et une lecture à la salve lancées
 * en même temps ne lisent pas deux fois les mêmes messages — la seconde trouve
 * le repère déjà avancé et s'efface. Rend `true` quand la réservation est prise.
 */
export async function reserverLecture(
  db: TenantDb,
  args: { conversationId: string; de: Date | null; a: Date },
): Promise<boolean> {
  const { count } = await db.conversation.updateMany({
    where: { id: args.conversationId, lectureUntil: args.de },
    data: { lectureUntil: args.a },
  });
  return count === 1;
}

/**
 * REND une réservation : la lecture a échoué, ses messages restent à lire. Le
 * repère ne recule que s'il est encore celui que cette lecture avait posé.
 */
export async function rendreLecture(
  db: TenantDb,
  args: { conversationId: string; de: Date | null; a: Date },
): Promise<void> {
  await db.conversation.updateMany({
    where: { id: args.conversationId, lectureUntil: args.a },
    data: { lectureUntil: args.de },
  });
}

/**
 * La lecture a vu ces messages sans rien avoir à écrire d'autre — le filtre
 * de bruit les a écartés : le repère de la conversation avance, et c'est tout.
 */
export async function avancerLecture(
  db: TenantDb,
  input: { conversationId: string; jusqua: Date },
): Promise<void> {
  await db.conversation.updateMany({
    where: {
      id: input.conversationId,
      OR: [{ lectureUntil: null }, { lectureUntil: { lt: input.jusqua } }],
    },
    data: { lectureUntil: input.jusqua },
  });
}
