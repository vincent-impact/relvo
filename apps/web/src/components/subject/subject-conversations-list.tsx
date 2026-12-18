"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { ListeVide } from "@/components/shared/liste-vide";
import { SwipeRow } from "@/components/shared/swipe-row";
import {
  type Picto,
  ChatsCircle,
  Envelope,
  MinusCircle,
  Users,
  WhatsappLogo,
} from "@/components/shared/picto";
import { toast } from "sonner";
import type { ConversationRowData } from "@/lib/conversation-row";
import { initialsFor } from "@/lib/display";
import {
  AddConversationDialog,
  type AddConvContact,
  type AddConversationSubmit,
  type AddConvBoite,
} from "@/components/subject/add-conversation-dialog";
import {
  annulerDeliaisonAction,
  delierConversationAction,
  extendSubjectToConversationAction,
} from "@/server/actions/subject-conversations";
import { cn } from "@/lib/utils";

// Conversations d'un sujet, en LISTE (2026-07-27). On abandonne le fil embarqué
// dans la fiche : chaque ligne ouvre la conversation dans son écran dédié
// (`/conversations/[id]`), seule surface d'affichage désormais. On gagne la
// cohérence (un seul endroit rend un fil) et un onglet (plus de split par canal).
// La ligne porte assez d'infos — objet, extrait du dernier message, non-lus — pour
// donner envie de cliquer sans imposer le clic pour savoir où en est le fil.

const CHANNEL_ICON: Record<string, Picto> = {
  email: Envelope,
  whatsapp: WhatsappLogo,
};

function ConversationRow({
  row,
  fromHref,
  onRetirer,
}: {
  row: ConversationRowData;
  fromHref: string;
  /** Balayée vers la gauche, elle sort du sujet — absent : elle ne se balaie pas. */
  onRetirer?: () => void;
}) {
  const router = useRouter();
  const unread = row.unreadCount > 0;
  const isGroup = row.type === "whatsapp_group";
  const ChannelIcon = CHANNEL_ICON[row.channelType] ?? Envelope;
  const initials = isGroup ? null : initialsFor(row.interlocutorName);

  const href = `/conversations/${row.id}?from=${encodeURIComponent(fromHref)}`;
  const ligne = (
    <Link
      href={href}
      data-list-row
      // Sous le doigt, c'est le balayage qui décide : un toucher franc ouvre
      // (`onTap`), et le lien reste là pour le clavier.
      onClick={onRetirer ? (e) => e.preventDefault() : undefined}
      draggable={false}
      className="verre flex items-center gap-3 rounded-(--rayon-ligne) py-2.5 pr-3.5 pl-3 text-left active:bg-white/70"
    >
      <span
        aria-hidden
        className="grid size-10 flex-none place-items-center rounded-full bg-relvo-pale text-[14px] font-extrabold text-relvo-texte"
      >
        {isGroup ? (
          <Users className="size-[18px]" />
        ) : (
          (initials ?? <ChannelIcon className="size-[18px]" />)
        )}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-[15px] leading-5 text-encre",
              unread ? "font-extrabold" : "font-bold",
            )}
          >
            {row.title}
          </span>
          <span className="flex-none text-[12px] text-secondaire">
            {row.time}
          </span>
        </span>
        {/* Par où elle arrive : la boîte, comme sur la ligne du sujet. */}
        <span className="flex items-center gap-[5px] text-[12px] leading-[18px] font-bold text-secondaire">
          <ChannelIcon aria-hidden className="size-3 flex-none" />
          {row.boite}
        </span>
        <span className="flex items-center gap-2">
          <span className="block min-w-0 flex-1 truncate text-[13px] leading-[18px] text-secondaire">
            {row.preview}
          </span>
          {unread ? (
            <span className="chiffre flex h-5 min-w-5 flex-none items-center justify-center rounded-full bg-relvo px-1.5 text-[11.5px] font-extrabold text-white">
              {row.unreadCount}
              <span className="sr-only"> non lus</span>
            </span>
          ) : null}
        </span>
      </span>
    </Link>
  );
  if (!onRetirer) return ligne;
  return (
    <SwipeRow
      verre
      onTap={() => router.push(href)}
      left={{
        onAct: onRetirer,
        label: "Retirer",
        icon: MinusCircle,
        tone: "neutre",
      }}
    >
      {ligne}
    </SwipeRow>
  );
}

export function SubjectConversationsList({
  subjectId,
  subjectTitle,
  rows,
  availableChannels,
  addContacts,
  boites,
  boiteParContact,
  retirable = false,
}: {
  subjectId: string;
  subjectTitle: string;
  rows: ConversationRowData[];
  /** Une conversation se retire du sujet d'un balayage (sujet en cours). */
  retirable?: boolean;
  availableChannels: ("email" | "whatsapp")[];
  addContacts: AddConvContact[];
  boites: AddConvBoite[];
  boiteParContact: Record<string, string>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showAdd, setShowAdd] = useState(false);
  // Retour depuis la conversation → on ramène sur l'ONGLET conversations du
  // sujet (pas l'onglet par défaut), sinon désorientation.
  const fromHref = `/sujets/${subjectId}?tab=conversations`;

  // RETIRER une conversation du sujet (M40.8, planches `F-Conversation-Retirer`,
  // `-Retiree`) : ses messages en sortent, rien n'est effacé — elle reste dans
  // Conversations —, et le bandeau la remet. C'est le geste « délier » de la
  // page d'une conversation, pris par l'autre bout (`domain/affectation.ts`).
  function retirer(row: ConversationRowData) {
    startTransition(async () => {
      const res = await delierConversationAction({
        subjectId,
        conversationId: row.id,
      });
      if (!res.ok) {
        toast.error(res.message);
        router.refresh();
        return;
      }
      const d = res.data;
      router.refresh();
      toast("Conversation retirée du sujet", {
        // Ce qui en sortait avec une tâche à faire ne reste pas sans sujet.
        description: d.sujetCree
          ? `${row.title} — un sujet s'ouvre pour ce qui en sort`
          : row.title,
        duration: 8000,
        action: {
          label: "Annuler",
          onClick: () => {
            void annulerDeliaisonAction({
              subjectId: d.subjectId,
              conversationId: d.conversationId,
              messageIds: d.messageIds,
              taskIds: d.taskIds,
              sujetCreeId: d.sujetCree?.id ?? null,
              actualiteReprise: d.actualiteReprise,
              lien: d.lien,
            }).then((r) => {
              if (r.ok) router.refresh();
              else toast.error(r.message);
            });
          },
        },
      });
    });
  }

  // « Ajouter » à ce sujet, c'est écrire à quelqu'un d'autre à son propos —
  // e-mail : la conversation avec ce contact ; WhatsApp : le fil existant.
  function handleAdd(input: AddConversationSubmit) {
    startTransition(async () => {
      const res =
        input.kind === "email"
          ? await extendSubjectToConversationAction({
              subjectId,
              contactId: input.contactId,
              channelType: "email",
              subjectLine: input.subjectLine,
              channelId: input.channelId ?? undefined,
            })
          : await extendSubjectToConversationAction({
              subjectId,
              contactId: input.contactId,
              channelType: "whatsapp",
              openExistingOnly: true,
            });
      if (res.ok) {
        toast.success("Conversation ajoutée au sujet");
        setShowAdd(false);
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <div className="pb-3">
      {/* On ajoute en première ligne : on ne cherche pas où créer. */}
      {availableChannels.length > 0 ? (
        <LigneAjouter className="mb-1.5" onClick={() => setShowAdd(true)}>
          Ajouter une conversation
        </LigneAjouter>
      ) : null}

      {rows.length === 0 ? (
        <ListeVide
          picto={ChatsCircle}
          titre="Aucune conversation."
          detail="Les conversations de ce sujet arrivent ici."
        />
      ) : (
        <div className="flex flex-col gap-1.5">
          {rows.map((row) => (
            <ConversationRow
              key={row.id}
              row={row}
              fromHref={fromHref}
              onRetirer={retirable ? () => retirer(row) : undefined}
            />
          ))}
        </div>
      )}

      <AddConversationDialog
        open={showAdd}
        onOpenChange={setShowAdd}
        subjectTitle={subjectTitle}
        availableChannels={availableChannels}
        contacts={addContacts}
        boites={boites}
        boiteParContact={boiteParContact}
        pending={pending}
        onSubmit={handleAdd}
      />
    </div>
  );
}
