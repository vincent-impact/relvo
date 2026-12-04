import { ChevronUp } from "lucide-react";
import {
  AttachmentList,
  type AttachmentPreviewData,
} from "@/components/shared/attachment-preview";
import { EmailHtmlFrame } from "@/components/conversations/email-html-frame";
import { LinkifiedText } from "@/components/shared/linkified-text";
import { initialsFor } from "@/lib/display";
import { cn } from "@/lib/utils";

// Rendu d'un message EMAIL dans le fil (M6ter, invariant n°13bis) — PLEINE
// LARGEUR, jamais une bulle. Un email est long et structuré ; la bulle
// l'étrangle (cf. Gmail/Superhuman/Outlook). C'est l'EN-TÊTE qui porte
// l'information (avatar + expéditeur + date), le sortant se signalant par « Moi »
// et une teinte TRÈS légère — le texte reste sur fond clair dans les deux sens.
//
// Type STRUCTUREL délibérément minimal : le fil de conversation
// (ThreadMessageData) ET la fiche sujet (MessageBubbleData) le satisfont tous
// deux, ce qui rend le rendu e-mail identique sur les deux surfaces.

export type EmailMessageData = {
  direction: "incoming" | "outgoing";
  senderName?: string | null;
  time?: string | null;
  content: string;
  contentHtml?: string | null;
  /** Toutes les pièces du message — jamais la première seulement. */
  attachments?: AttachmentPreviewData[];
};

export function EmailMessage({
  data,
  onReplier,
}: {
  data: EmailMessageData;
  /** Dans un fil : l'e-mail se replie d'un appui sur son en-tête. */
  onReplier?: () => void;
}) {
  const outgoing = data.direction === "outgoing";
  const senderName = outgoing ? "Moi" : (data.senderName ?? "Externe");
  const initials = outgoing ? "M" : (initialsFor(data.senderName) ?? "E");

  const entete = (
    <>
      <span
        className={cn(
          "chiffre grid size-[26px] flex-none place-items-center rounded-full text-[11px]",
          outgoing
            ? "bg-actor-me text-white"
            : "bg-actor-ext-fond text-actor-ext",
        )}
      >
        {initials}
      </span>
      <span className="min-w-0 truncate text-[13px] font-medium text-noir">
        {senderName}
      </span>
      {data.time ? (
        <span className="ml-auto text-[12px] font-normal whitespace-nowrap text-gris">
          {data.time}
        </span>
      ) : null}
      {onReplier ? (
        <ChevronUp
          aria-hidden
          className={cn("size-4 flex-none text-gris", !data.time && "ml-auto")}
          strokeWidth={2}
        />
      ) : null}
    </>
  );

  return (
    <article
      className={cn(
        // Padding resserré : sur mobile l'espace horizontal est rare, la bulle
        // e-mail ne doit pas le gaspiller (item 2026-07-23).
        // Carte blanche DANS LES DEUX SENS (02-composants, « Rendu et fond ») :
        // c'est l'en-tête — l'avatar bleu « M » et « Moi » — qui dit le sortant,
        // jamais une teinte sous du texte long.
        "rounded-(--rayon-carte) border border-(--filet) bg-white px-3 py-3 shadow-carte",
      )}
    >
      {/* Dans un fil, un e-mail ouvert se REPLIE comme il s'est déplié : son
          en-tête entier est le geste, et le chevron à droite le dit — au même
          endroit que celui qui dépliait. */}
      {onReplier ? (
        <button
          type="button"
          onClick={onReplier}
          aria-expanded
          aria-label={`Replier l'e-mail de ${senderName}`}
          className="-mx-1.5 -mt-1.5 mb-1 flex w-[calc(100%+12px)] items-center gap-2 rounded-xl px-1.5 pt-1.5 pb-1 text-left active:bg-(--fond-puce)"
        >
          {entete}
        </button>
      ) : (
        <header className="mb-2 flex items-center gap-2">{entete}</header>
      )}

      {data.contentHtml ? (
        // Rendu fidèle du HTML d'origine, isolé dans un iframe.
        <EmailHtmlFrame html={data.contentHtml} />
      ) : data.content.trim() ? (
        // Repli texte : e-mails sans partie HTML, nos envois, e-mails d'avant la
        // capture du HTML (migration sans backfill).
        <div className="text-[15px] leading-normal wrap-anywhere whitespace-pre-wrap text-(--text-primary)">
          <LinkifiedText text={data.content} />
        </div>
      ) : null}

      <AttachmentList
        attachments={data.attachments}
        className={data.content.trim() ? "mt-2.5" : undefined}
      />
    </article>
  );
}
