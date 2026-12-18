import { notFound } from "next/navigation";
import {
  boiteCourte,
  enrichSubjects,
  enrichTasks,
  getConversationFiche,
  getConversationThread,
  listChannels,
  listDecisionTasksForConversation,
  listFolderOptions,
} from "@relvo/db";
import { completerAnnuaire } from "@/server/annuaire-messagerie";
import {
  ConversationDetail,
  type Onglet,
} from "@/components/conversations/conversation-detail";
import { MarkConversationRead } from "@/components/conversations/mark-conversation-read";
import { toSubjectRowData } from "@/components/shared/subject-row";
import {
  avecDestinataires,
  toIgnoreData,
  toTrouData,
  toThreadMessageData,
} from "@/lib/conversation-row";
import { boitesQuiEcrivent } from "@/lib/conversation-page";
import { repondreA } from "@/lib/repondre-a";
import { toTaskItemData } from "@/lib/task-item-data";
import { getTenantDb } from "@/server/auth-context";

// La page d'une conversation (M32) — la fiche d'un sujet vue de l'autre côté :
// un fil, des tâches, des sujets. Le serveur assemble ce que l'écran pose
// autour du fil — la boîte, la nature, l'actualité, l'interlocuteur, les tâches
// et les sujets (`getConversationFiche`) ; le composant client
// `ConversationDetail` rend l'en-tête, les trois onglets et le composer, et
// possède sa propre zone de défilement. Ouvrir la page vaut LECTURE de ses messages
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

  const db = await getTenantDb();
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
  const [fiche, folders, subjectRows, decisionTasks, canaux] =
    await Promise.all([
      getConversationFiche(db, id),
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
      // Les boîtes qui peuvent écrire la réponse (M42.5).
      thread.channelType === "email" ? listChannels(db) : [],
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
  // Les sujets que la conversation nourrit, dans la ligne de toutes les pages.
  const lignes = new Map(
    fiche.sujets.length === 0
      ? []
      : (
          await enrichSubjects(
            db,
            await db.subject.findMany({
              where: { id: { in: fiche.sujets.map((s) => s.id) } },
            }),
          )
        ).map((e) => [e.subject.id, toSubjectRowData(e)] as const),
  );
  // Fil à plusieurs : celui qui a écrit en dernier, pour « Répondre à … » —
  // son nom et son adresse lus du même message (`lib/repondre-a.ts`).
  const dernierExpediteur = repondreA(thread.messages);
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
        boites={boitesQuiEcrivent(
          canaux.map((c) => ({
            id: c.id,
            email: c.type === "email",
            reliee: c.config?.status === "connected",
            courte: boiteCourte(c),
            adresse: c.identifier,
          })),
          thread.channelId,
        )}
        isGroup={isGroup}
        participants={thread.participants}
        participantsRaw={thread.participantsRaw}
        externalThreadId={thread.externalThreadId}
        messages={messages}
        fiche={{
          ignoree: fiche.rang === "ignoree",
          boite: fiche.boite,
          nature: fiche.nature,
          actualite: fiche.actualite,
          genre: fiche.genre,
          contact: fiche.contact,
          identifiant: fiche.identifiant,
          sujets: fiche.sujets.flatMap((s) => {
            const ligne = lignes.get(s.id);
            return ligne ? [{ ...s, ligne }] : [];
          }),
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
