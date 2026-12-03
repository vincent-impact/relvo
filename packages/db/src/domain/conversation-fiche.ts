// LA FICHE D'UNE CONVERSATION, TELLE QUE SA PAGE LA LIT (M30.3, M32) — ce que
// l'écran pose autour du fil : le rang, la nature, l'actualité, l'interlocuteur,
// ses tâches et ses sujets. Lecture seule, quelques requêtes, aucune écriture.
//
//   · LE RANG SE DÉDUIT : « à traiter » dès qu'une tâche ouverte tient à la
//     conversation, « à classer » sinon, « ignorée » à part. Il n'est stocké
//     nulle part.
//   · LES SUJETS de la conversation sont ceux que ses messages portent,
//     ouverts ou validés — plus ceux qui lui sont liés sans encore porter de
//     message. Un sujet fermé ne s'y lit plus.
//   · CE QUI N'A PAS DE SUJET se compte : c'est ce que le dirigeant peut
//     attacher.

import {
  ChannelType,
  ConversationStatus,
  ConversationType,
  MessageDirection,
  SubjectStatus,
  TaskStatus,
  type TriageNature,
} from "../generated/prisma/enums";
import type { Task } from "../generated/prisma/client";
import type { TenantDb } from "../tenant";
import { contactDisplayName } from "./contacts";
import { normalizeSubjectLine, replySubjectLine } from "./conversations";
import { assertFound } from "./errors";
import { loadFolderTree, presentationDe } from "./folders";
import { CLE_FIL } from "./identite-email";

export type RangConversation = "a_traiter" | "a_classer" | "ignoree";

export type SujetDeConversation = {
  id: string;
  reference: string;
  title: string;
  status: "open" | "validated";
  folderSlug: string | null;
  folderColor: string | null;
  /** Ses messages dans CETTE conversation, et ses tâches ouvertes nées d'ici. */
  messages: number;
  taches: number;
};

export type ConversationFiche = {
  id: string;
  rang: RangConversation;
  /** La nature tenue ; à défaut celle du dernier avis de tri. */
  nature: TriageNature | null;
  /** De quoi parlent ses derniers échanges — null tant que rien ne l'a écrite. */
  actualite: { title: string; summary: string } | null;
  genre: "personne" | "groupe" | "fil";
  canal: "email" | "whatsapp";
  /** La fiche de l'interlocuteur, quand il en a une. */
  contact: { id: string; name: string; company: string | null } | null;
  /** Son adresse ou son numéro, tel qu'il se lit. */
  identifiant: string | null;
  /** Le compte est passé à la lecture en cinq questions. */
  bascule: boolean;
  sujets: SujetDeConversation[];
  sansSujet: { messages: number; taches: number };
  /** Les tâches de la conversation, ouvertes et faites, de la plus récente à la plus ancienne. */
  taches: Task[];
  /**
   * LES OBJETS EN COURS (M32.11) — conversation e-mail avec une personne :
   * ceux qui ont reçu un e-mail depuis trente jours, le dernier reçu en tête.
   * C'est dans l'un d'eux que part une réponse.
   */
  objets: { cle: string; libelle: string }[];
};

/** Un objet reste « en cours » ce nombre de jours après son dernier e-mail reçu. */
export const OBJET_EN_COURS_JOURS = 30;

/** Un numéro de messagerie, lisible : « +33 6 12 34 56 78 » plutôt qu'un identifiant de fil. */
function numeroLisible(raw: string): string {
  const chiffres = raw.split("@")[0]!.replace(/[^\d+]/g, "");
  const n = chiffres.startsWith("+") ? chiffres : `+${chiffres}`;
  const fr = n.match(/^\+33(\d)(\d{2})(\d{2})(\d{2})(\d{2})$/);
  return fr ? `+33 ${fr[1]} ${fr[2]} ${fr[3]} ${fr[4]} ${fr[5]}` : n;
}

export async function getConversationFiche(
  db: TenantDb,
  accountId: string,
  conversationId: string,
): Promise<ConversationFiche> {
  const depuis = new Date(Date.now() - OBJET_EN_COURS_JOURS * 86_400_000);
  const [conversation, compte, parSujet, taches, liens, recus] =
    await Promise.all([
      db.conversation.findFirst({
        where: { id: conversationId },
        select: {
          id: true,
          key: true,
          type: true,
          status: true,
          nature: true,
          triageNature: true,
          actualiteTitle: true,
          actualiteSummary: true,
          interlocutorRaw: true,
          participantsRaw: true,
          channel: { select: { type: true } },
          contact: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              company: true,
            },
          },
        },
      }),
      db.account.findFirst({
        where: { id: accountId },
        select: { basculeAt: true },
      }),
      db.message.groupBy({
        by: ["subjectId"],
        where: { conversationId },
        _count: { _all: true },
      }),
      db.task.findMany({
        where: { conversationId, status: { not: TaskStatus.deleted } },
        orderBy: [{ createdAt: "desc" }],
      }),
      db.subjectConversation.findMany({
        where: { conversationId },
        select: { subjectId: true },
      }),
      db.message.findMany({
        where: {
          conversationId,
          direction: MessageDirection.incoming,
          subjectLine: { not: null },
        },
        orderBy: { receivedAt: "desc" },
        take: 200,
        select: { subjectLine: true, receivedAt: true },
      }),
    ]);
  const c = assertFound(conversation, "Conversation");
  const messagesDe = new Map(
    parSujet.map((g) => [g.subjectId ?? "", g._count._all]),
  );
  const ouvertes = taches.filter((t) => t.status === TaskStatus.open);
  const tachesDe = new Map<string, number>();
  for (const t of ouvertes) {
    const cle = t.subjectId ?? "";
    tachesDe.set(cle, (tachesDe.get(cle) ?? 0) + 1);
  }
  const ids = [
    ...new Set([
      ...[...messagesDe.keys()].filter(Boolean),
      ...liens.map((l) => l.subjectId),
    ]),
  ];
  const [sujets, tree] = ids.length
    ? await Promise.all([
        db.subject.findMany({
          where: {
            id: { in: ids },
            status: { in: [SubjectStatus.open, SubjectStatus.validated] },
          },
          orderBy: [{ lastActivityAt: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            reference: true,
            title: true,
            status: true,
            folderId: true,
          },
        }),
        loadFolderTree(db),
      ])
    : [[], null];

  const email = c.channel.type === ChannelType.email;
  // Les objets en cours : ceux qui ont reçu un e-mail depuis trente jours. Si
  // aucun n'est si récent, le dernier reçu — on doit toujours pouvoir répondre.
  const objets = new Map<string, string>();
  for (const m of recus) {
    const recent = m.receivedAt !== null && m.receivedAt >= depuis;
    if (!recent && objets.size > 0) break;
    const cle = normalizeSubjectLine(m.subjectLine ?? "");
    if (cle && !objets.has(cle)) {
      // L'intitulé tel qu'il a été reçu, sans ses « Re: ».
      objets.set(cle, replySubjectLine(m.subjectLine!).replace(/^Re:\s*/i, ""));
    }
    if (!recent) break;
  }
  const genre =
    c.type === ConversationType.whatsapp_group
      ? "groupe"
      : c.key.startsWith(CLE_FIL) || c.participantsRaw.length >= 2
        ? "fil"
        : "personne";
  return {
    id: c.id,
    rang:
      c.status === ConversationStatus.ignored
        ? "ignoree"
        : ouvertes.length > 0
          ? "a_traiter"
          : "a_classer",
    nature: c.nature ?? c.triageNature,
    actualite: c.actualiteTitle
      ? { title: c.actualiteTitle, summary: c.actualiteSummary ?? "" }
      : null,
    genre,
    canal: email ? "email" : "whatsapp",
    contact: c.contact
      ? {
          id: c.contact.id,
          name: contactDisplayName(c.contact),
          company: c.contact.company,
        }
      : null,
    identifiant:
      genre !== "personne" || !c.interlocutorRaw
        ? null
        : email
          ? c.interlocutorRaw
          : numeroLisible(c.interlocutorRaw),
    bascule: !!compte?.basculeAt,
    sujets: sujets.map((s) => {
      const p = tree ? presentationDe(tree, s.folderId) : null;
      return {
        id: s.id,
        reference: s.reference,
        title: s.title,
        status: s.status === SubjectStatus.validated ? "validated" : "open",
        folderSlug: p?.slug ?? null,
        folderColor: p?.color ?? null,
        messages: messagesDe.get(s.id) ?? 0,
        taches: tachesDe.get(s.id) ?? 0,
      };
    }),
    sansSujet: {
      messages: messagesDe.get("") ?? 0,
      taches: tachesDe.get("") ?? 0,
    },
    taches,
    objets:
      email && genre === "personne"
        ? [...objets].map(([cle, libelle]) => ({ cle, libelle }))
        : [],
  };
}
