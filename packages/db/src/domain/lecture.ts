import {
  ChannelType,
  ConversationType,
  SubjectStatus,
} from "../generated/prisma/client";
import type { TenantDb } from "../tenant";
import { assertFound } from "./errors";
import { arbreOrdonne } from "./folders";

// LA LECTURE EN CINQ QUESTIONS (M31) — ce que le domaine en donne à lire.
//
// Deux projections :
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
};

/** Le compte tel que la lecture le lit — trois lectures, aucune écriture. */
export async function getLectureAccount(
  db: TenantDb,
  accountId: string,
): Promise<LectureAccountProjection> {
  const [account, folders, channels] = await Promise.all([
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
