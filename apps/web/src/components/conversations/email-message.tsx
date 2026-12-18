import {
  AttachmentList,
  type AttachmentPreviewData,
} from "@/components/shared/attachment-preview";
import { EmailHtmlFrame } from "@/components/conversations/email-html-frame";
import { LinkifiedText } from "@/components/shared/linkified-text";
import { initialsFor } from "@/lib/display";
import { cn } from "@/lib/utils";

// Un E-MAIL dans le fil (M42.1, planche `P-Fil`) — PLEINE LARGEUR, jamais une
// bulle : un e-mail est long et structuré, la bulle l'étrangle. Une carte en
// verre : qui l'écrit et quand, son OBJET en gras, puis son texte et ses
// pièces. Le sortant se signale par « Moi » ; le texte reste sur fond clair
// dans les deux sens.

/** Le disque de celui qui écrit, dans le fil. */
export const DISQUE_DU_FIL =
  "grid size-[30px] flex-none place-items-center rounded-full bg-relvo-pale text-[10px] font-extrabold text-relvo-texte";

export type EmailMessageData = {
  direction: "incoming" | "outgoing";
  senderName?: string | null;
  time?: string | null;
  content: string;
  contentHtml?: string | null;
  /** Son objet, sans ses « Re: » — dit en tête du texte. */
  objet?: string | null;
  /** Dans un fil à plusieurs : à qui il est parti. */
  aQui?: string | null;
  /** Toutes les pièces du message — jamais la première seulement. */
  attachments?: AttachmentPreviewData[];
};

export function EmailMessage({
  data,
  onReplier,
  avant,
}: {
  data: EmailMessageData;
  /** Ce qui précède le disque — la case, quand on coche des messages. */
  avant?: React.ReactNode;
  /** Dans un fil : l'e-mail se replie d'un appui sur son en-tête. */
  onReplier?: () => void;
}) {
  const outgoing = data.direction === "outgoing";
  const senderName = outgoing ? "Moi" : (data.senderName ?? "Externe");
  const initials = outgoing ? "M" : (initialsFor(data.senderName) ?? "E");

  const entete = (
    <>
      {avant}
      <span aria-hidden className={DISQUE_DU_FIL}>
        {initials}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] leading-[18px] font-bold text-encre">
          {senderName}
        </span>
        {data.aQui ? (
          <span className="block truncate text-[12px] leading-4 text-secondaire">
            {data.aQui}
          </span>
        ) : null}
      </span>
      {data.time ? (
        <span className="flex-none text-[12px] whitespace-nowrap text-secondaire">
          {data.time}
        </span>
      ) : null}
    </>
  );

  return (
    <article className="verre flex flex-col rounded-(--rayon-ligne) pt-2.5 pr-3.5 pb-3 pl-3">
      {/* Dans un fil, un e-mail ouvert se REPLIE comme il s'est déplié : son
          en-tête entier est le geste. */}
      {onReplier ? (
        <button
          type="button"
          onClick={onReplier}
          aria-expanded
          aria-label={`Replier l'e-mail de ${senderName}`}
          className="flex items-center gap-2.5 text-left"
        >
          {entete}
        </button>
      ) : (
        <header className="flex items-center gap-2.5">{entete}</header>
      )}

      {data.objet ? (
        <p className="mt-2 text-[14px] leading-5 font-extrabold wrap-anywhere text-encre">
          {data.objet}
        </p>
      ) : null}

      {data.contentHtml ? (
        // Rendu fidèle du HTML d'origine, isolé dans un iframe.
        <div className={data.objet ? "mt-1" : "mt-2"}>
          <EmailHtmlFrame html={data.contentHtml} />
        </div>
      ) : data.content.trim() ? (
        // Repli texte : e-mails sans partie HTML, nos envois, e-mails d'avant la
        // capture du HTML (migration sans backfill).
        <div
          className={cn(
            "text-[14px] leading-[21px] wrap-anywhere whitespace-pre-wrap text-encre",
            data.objet ? "mt-1" : "mt-2",
          )}
        >
          <LinkifiedText text={data.content} />
        </div>
      ) : null}

      <AttachmentList attachments={data.attachments} className="mt-2" />
    </article>
  );
}
