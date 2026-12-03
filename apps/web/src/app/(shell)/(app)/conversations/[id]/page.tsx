import { notFound } from "next/navigation";
import {
  enrichTasks,
  getConversationFiche,
  getConversationThread,
  listDecisionTasksForConversation,
  listFolderOptions,
} from "@relvo/db";
import { completerAnnuaire } from "@/server/annuaire-messagerie";
import {
  ConversationDetail,
  type Onglet,
} from "@/components/conversations/conversation-detail";
import { MarkConversationRead } from "@/components/conversations/mark-conversation-read";
import {
  avecDestinataires,
  toIgnoreData,
  toTrouData,
  toThreadMessageData,
} from "@/lib/conversation-row";
import { toTaskItemData } from "@/lib/task-item-data";
import { getTenantDb, requireAccountId } from "@/server/auth-context";

// La page d'une conversation (M32) — la fiche d'un sujet vue de l'autre côté :
// un fil, des tâches, des sujets. Le serveur assemble ce que l'écran pose
// autour du fil — le rang, la nature, l'actualité, l'interlocuteur, les tâches
// et les sujets (`getConversationFiche`) ; le composant client
// `ConversationDetail` rend l'en-tête, les trois onglets et le composer, et
// possède son propre <Screen>. Ouvrir la page vaut LECTURE de ses messages
// entrants (MarkConversationRead).

const ONGLETS: readonly Onglet[] = ["fil", "taches", "sujets"];

export default async function ConversationDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    filtre?: string;
    from?: string;
    repondre?: string;
    message?: string;
    onglet?: string;
  }>;
}) {
  const { id } = await params;
  const { filtre, from, repondre, message, onglet } = await searchParams;

  const [db, accountId] = await Promise.all([
    getTenantDb(),
    requireAccountId(),
  ]);
  // Un message visé (`?message=`) est chargé même s'il sort des récents.
  let thread = await getConversationThread(db, id, {
    autourDe: message,
  }).catch(() => null);
  if (!thread) notFound();

  // Une mention que l'annuaire ne connaît pas (M29.1) : on demande une fois
  // au fournisseur qui sont les participants du fil, puis on relit. Les
  // messages reçus avant l'annuaire s'affichent ainsi par leur nom.
  if (
    thread.unknownMentions.length > 0 &&
    thread.channelType === "whatsapp" &&
    thread.externalThreadId
  ) {
    await completerAnnuaire(db, {
      channelId: thread.channelId,
      chatId: thread.externalThreadId,
      inconnus: thread.unknownMentions,
    });
    thread =
      (await getConversationThread(db, id, { autourDe: message }).catch(
        () => null,
      )) ?? thread;
  }

  // La fiche, les dossiers (ouvrir un sujet) et les sujets ouverts (y attacher).
  const [fiche, folders, subjectRows, decisionTasks] = await Promise.all([
    getConversationFiche(db, accountId, id),
    listFolderOptions(db),
    db.subject.findMany({
      where: { status: "open" },
      orderBy: [{ lastActivityAt: "desc" }, { createdAt: "desc" }],
      take: 200,
      select: { id: true, reference: true, title: true, folderId: true },
    }),
    // Le formulaire de décisions (05 §3.1) : les tâches ouvertes qui se
    // répondent dans ce fil et portent des questions.
    listDecisionTasksForConversation(db, id),
  ]);

  // Dans un fil à plusieurs, un e-mail qui n'est pas parti à tous le dit.
  const nomDe = (adresse: string) =>
    thread.participants.find((p) => p.raw?.trim().toLowerCase() === adresse)
      ?.name ?? adresse;
  const messages =
    fiche.genre === "fil"
      ? avecDestinataires(
          thread.messages.map(toThreadMessageData),
          thread.messages,
          thread.participantsRaw,
          nomDe,
        )
      : thread.messages.map(toThreadMessageData);
  const taches = (await enrichTasks(db, fiche.taches)).map(toTaskItemData);
  // Fil à plusieurs : celui qui a écrit en dernier, pour « Répondre à … ».
  const dernierRecu = [...thread.messages]
    .reverse()
    .find((m) => m.direction === "incoming" && m.senderRaw);
  const dernierExpediteur = dernierRecu
    ? { name: dernierRecu.senderName, raw: dernierRecu.senderRaw! }
    : null;
  // Retour : la page d'origine si fournie (ex. la fiche sujet `/sujets/[id]`),
  // sinon la surface de tri au bon filtre. Sanitisé (chemin interne uniquement).
  const backTo =
    from && from.startsWith("/") && !from.startsWith("//")
      ? from
      : filtre
        ? `/conversations?filtre=${filtre}`
        : "/conversations";
  const isGroup = thread.type === "whatsapp_group";

  return (
    <>
      <MarkConversationRead conversationId={id} />
      <ConversationDetail
        conversationId={id}
        title={thread.title}
        channelType={thread.channelType}
        channelId={thread.channelId}
        isGroup={isGroup}
        participants={thread.participants}
        participantsRaw={thread.participantsRaw}
        externalThreadId={thread.externalThreadId}
        listenings={thread.listenings}
        messages={messages}
        fiche={{
          rang: fiche.rang,
          nature: fiche.nature,
          actualite: fiche.actualite,
          genre: fiche.genre,
          contact: fiche.contact,
          identifiant: fiche.identifiant,
          bascule: fiche.bascule,
          sujets: fiche.sujets,
          sansSujet: fiche.sansSujet,
          objets: fiche.objets,
        }}
        dernierExpediteur={dernierExpediteur}
        taches={taches}
        ongletInitial={
          ONGLETS.includes(onglet as Onglet) ? (onglet as Onglet) : "fil"
        }
        ignore={toIgnoreData(thread.ignore, thread.triage, thread.unimported)}
        // Active, et pourtant un compte : un trou qui n'a pas été relu (M25.10).
        gap={thread.ignore ? null : toTrouData(thread.unimported)}
        backTo={backTo}
        // « Répondre » depuis une tâche (M7.7) : le composer s'ouvre avec le
        // brouillon de Relvo en rédaction pour cette tâche.
        draftTaskId={repondre ?? null}
        decisionTasks={decisionTasks.map((t) => ({
          id: t.id,
          title: t.title,
          status: t.status,
          messageId: t.messageId,
          decisions: t.decisions.map((d) => ({
            id: d.id,
            question: d.question,
            precision: d.precision,
            options: d.options,
            reponse: d.reponse,
          })),
        }))}
        folders={folders}
        subjects={subjectRows.map((s) => ({
          id: s.id,
          reference: s.reference,
          title: s.title,
          // La bande du premier niveau du dossier (M23.4).
          folderSlug: folders.find((f) => f.id === s.folderId)?.slug ?? null,
        }))}
      />
    </>
  );
}
