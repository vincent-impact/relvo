import Link from "next/link";
import type { Actor } from "@relvo/db";
import { RelvoLogo } from "@/components/layout/relvo-logo";
import { cn } from "@/lib/utils";
import { initialsFor } from "@/lib/display";
import {
  AttachmentList,
  type AttachmentPreviewData,
} from "@/components/shared/attachment-preview";
import { LinkifiedText } from "@/components/shared/linkified-text";

// Bulle de message partagée (fil d'un sujet, fil de conversation par contact),
// aux couleurs des ACTEURS (design-system/01-tokens) : Moi = bulle bleue à
// droite ; un tiers = en-tête avatar + nom + canal·heure, bulle ambre pâle à
// gauche ; Relvo n'a pas de bulle, il a un bloc violet pâle. Pièce jointe optionnelle (carte fichier + étiquette IA).

export type MessageBubbleData = {
  id: string;
  direction: "incoming" | "outgoing";
  actor: Actor;
  senderName?: string | null;
  channel?: string | null;
  /** Horodatage relatif (« 35 min »), affiché après le canal. */
  time?: string | null;
  content: string;
  /** Corps HTML d'un e-mail (rendu isolé sur la fiche sujet comme dans le fil). */
  contentHtml?: string | null;
  /** `email` | `whatsapp` — décide du rendu (e-mail pleine largeur vs bulle). */
  channelType?: string | null;
  /** Toutes les pièces du message — jamais la première seulement. */
  attachments?: AttachmentPreviewData[];
  /** Si fourni, la bulle est cliquable et mène à la page détail du message. */
  href?: string | null;
  /** Interlocuteur du message (pour filtrer le fil par conversation) : expéditeur
   *  si entrant, destinataire si sortant. */
  senderContactId?: string | null;
  recipientContactId?: string | null;
  /** Bulle qui suit une bulle du même expéditeur : pas d'en-tête, la séquence le dit. */
  continued?: boolean;
};

const AVATAR: Record<Actor, { letter: string; bg: string }> = {
  user: { letter: "M", bg: "bg-actor-me text-white" },
  ai: { letter: "", bg: "bg-relvo text-white" },
  contact: { letter: "E", bg: "bg-actor-ext-fond text-actor-ext" },
  system: { letter: "", bg: "bg-relvo text-white" },
};

export function MessageBubble({ data }: { data: MessageBubbleData }) {
  const outgoing = data.direction === "outgoing";
  const relvo = data.actor === "ai" || data.actor === "system";
  const av = AVATAR[data.actor];
  // Un contact externe montre ses INITIALES (ex. « LF »), cohérent avec le
  // composer ; la couleur (ambre) porte toujours l'acteur. Moi garde M, Relvo son logo.
  // Sans nom lisible (numéro/email brut) → on retombe sur « E ».
  const avatarText =
    data.actor === "contact"
      ? (initialsFor(data.senderName) ?? av.letter)
      : av.letter;

  return (
    <div
      className={cn("max-w-[86%]", outgoing ? "self-end" : "w-full self-start")}
    >
      {!outgoing && !data.continued ? (
        <div className="mb-1.5 flex items-center gap-[7px]">
          {relvo ? (
            <RelvoLogo size={22} title="" className="text-relvo" />
          ) : (
            <span
              className={cn(
                "chiffre grid size-[22px] flex-none place-items-center rounded-full text-[11px]",
                av.bg,
              )}
            >
              {avatarText}
            </span>
          )}
          <span
            className={cn(
              "text-[12.5px] font-medium",
              relvo ? "text-relvo" : "text-actor-ext",
            )}
          >
            {data.senderName ?? "Externe"}
          </span>
          {data.channel || data.time ? (
            <span className="text-[12px] font-normal whitespace-nowrap text-gris">
              {[data.channel, data.time].filter(Boolean).join(" · ")}
            </span>
          ) : null}
        </div>
      ) : null}

      {/* Bulle texte — masquée si le message n'a QUE une pièce jointe (ex. photo
          WhatsApp sans légende) : pas de bulle vide au-dessus de la miniature. */}
      {data.content.trim()
        ? (() => {
            const boxClass = cn(
              // Le texte ENTIER, jamais tronqué : un message WhatsApp n'a pas de
              // page détail, la bulle est le seul endroit où on le lit (un long
              // message coupé à douze lignes passait pour un bug). Les e-mails,
              // eux, ne passent plus par la bulle (`EmailMessage`, pleine
              // largeur). `overflow-wrap:anywhere` : une URL interminable se
              // coupe au lieu d'élargir l'écran (jamais de scroll horizontal).
              "px-3.5 py-[11px] text-[14.5px] leading-[1.45] font-light whitespace-pre-wrap [overflow-wrap:anywhere]",
              outgoing
                ? "rounded-[18px_18px_5px_18px] bg-actor-me text-white"
                : relvo
                  ? "rounded-[5px_18px_18px_18px] border border-relvo-filet bg-relvo-pale text-noir"
                  : "rounded-[5px_18px_18px_18px] bg-actor-ext-fond text-noir",
            );
            // Bulle cliquable (→ page détail) : pas de lien imbriqué, on garde le
            // texte brut. Sinon on rend les URLs cliquables directement.
            return data.href ? (
              <Link
                href={data.href}
                className={cn(boxClass, "block active:opacity-90")}
              >
                {data.content}
              </Link>
            ) : (
              <div className={boxClass}>
                <LinkifiedText text={data.content} />
              </div>
            );
          })()
        : null}

      <AttachmentList
        attachments={data.attachments}
        className={data.content.trim() ? "mt-[7px]" : undefined}
      />
    </div>
  );
}
