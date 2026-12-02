import {
  AbsorptionStatus,
  ChannelType,
  ConversationType,
  KnowledgeKind,
  SubjectStatus,
} from "../generated/prisma/client";
import type { TenantDb } from "../tenant";
import { assertFound } from "./errors";
import { arbreOrdonne } from "./folders";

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
// ⚠️ Aucun pipeline ne les appelle encore : la lecture n'est pas branchée.

/** Miroir structurel de `CompteLecture` (application). */
export type LectureAccountProjection = {
  /** Le dirigeant, nommé comme tel — jamais présenté comme « l'entreprise ». */
  dirigeant: string;
  /** Raison sociale ; le compte n'en porte pas encore. */
  entreprise: string | null;
  /** Adresses des boîtes et numéros des messageries ACTIFS : c'est « vous ». */
  messageries: string[];
  secteurs: ("food" | "construction" | "other")[];
  /** Les dossiers actifs par leur CHEMIN, en ordre d'arbre, « Général » exclu. */
  domaines: { nom: string; description: string | null }[];
  /**
   * Les instructions que le dirigeant a écrites pour tout son compte — les
   * notes LUES de « Général », par nom. Elles précisent ce qui mérite d'être
   * suivi (M31.6).
   */
  instructionsGenerales: { titre: string; contenu: string }[];
};

/** Le compte tel que la lecture le lit — quatre lectures, aucune écriture. */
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
        folder: { isDefault: true },
      },
      select: { name: true, content: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    }),
  ]);
  const compte = assertFound(account, "Compte");
  const description = new Map(folders.map((f) => [f.id, f.description]));
  return {
    dirigeant: `${compte.firstName} ${compte.lastName}`.trim(),
    entreprise: null,
    messageries: channels.map((c) => c.identifier),
    secteurs: compte.sectors,
    domaines: arbreOrdonne(new Map(folders.map((f) => [f.id, f]))).map((f) => ({
      nom: f.path,
      description: description.get(f.id) ?? null,
    })),
    instructionsGenerales: instructions.map((i) => ({
      titre: i.name,
      contenu: i.content ?? "",
    })),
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
  const duActu = subjects.find((s) => s.id === c.actualiteSubjectId) ?? null;
  return {
    id: c.id,
    nature: c.nature,
    ignoree: c.status === "ignored",
    actualite,
    sujetActualite: actualite && duActu ? montrer(duActu) : null,
    precedents: subjects
      .filter((s) => s.id !== duActu?.id && ici.has(s.id))
      .sort((a, b) => (ici.get(b.id) ?? 0) - (ici.get(a.id) ?? 0))
      .slice(0, Math.max(0, limite))
      .map(montrer),
  };
}
