"use client";

import { Check } from "lucide-react";
import { EmailMessage } from "@/components/conversations/email-message";
import { MessageBubble } from "@/components/shared/message-bubble";
import { NETTOYAGE_ACTIF } from "@/lib/nettoyage";
import { cn } from "@/lib/utils";
import type { ThreadMessageData } from "@/lib/conversation-row";

// Fil d'une conversation (M6ter, invariant n°13bis) — timeline chronologique.
//
// ── On diverge sur le RENDU, jamais sur le domaine ───────────────────────────
//   • email    → PLEINE LARGEUR (EmailMessage), pas de bulle.
//   • WhatsApp → BULLES conservées.
//
// ── Mode SÉLECTION (M32.9) ───────────────────────────────────────────────────
// « Attacher des messages à un sujet », depuis l'onglet Sujets, passe le fil
// en sélection : chaque message reçoit une case, et l'on coche CEUX qui
// entrent dans le sujet — pas « tout ce qui suit ». Le TAP hors sélection reste
// réservé aux pièces jointes.

function Bubble({
  m,
  continued = false,
}: {
  m: ThreadMessageData;
  /** Suit une bulle du même expéditeur : l'en-tête n'est pas répété. */
  continued?: boolean;
}) {
  return (
    <MessageBubble
      data={{
        id: m.id,
        direction: m.direction,
        actor: m.direction === "outgoing" ? "user" : "contact",
        senderName: m.senderName,
        time: m.time,
        content: m.content,
        attachments: m.attachments,
        continued,
      }}
    />
  );
}

/** Même expéditeur que la bulle précédente : un seul en-tête par séquence. */
function follows(
  prev: ThreadMessageData | undefined,
  m: ThreadMessageData,
): boolean {
  return (
    !!prev &&
    prev.direction === "incoming" &&
    m.direction === "incoming" &&
    (prev.senderName ?? null) === (m.senderName ?? null)
  );
}

export function ConversationThread({
  messages,
  channelType,
  selection = null,
  onToggle,
  after = {},
  trailing = null,
}: {
  messages: ThreadMessageData[];
  channelType: string;
  /** Les messages cochés, quand le fil est en sélection ; `null` hors sélection. */
  selection?: ReadonlySet<string> | null;
  onToggle?: (messageId: string) => void;
  /** Ce que Relvo pose SOUS un message (formulaire de décisions, ce qui a été décidé), par id de message. */
  after?: Record<string, React.ReactNode>;
  /** Idem, sans message d'ancrage : en fin de fil. */
  trailing?: React.ReactNode;
}) {
  const isEmail = channelType === "email";

  // LA CONSERVATION, dite là où elle se voit : en tête du fil, avant le plus
  // ancien message. Ce qu'aucun sujet ne porte n'est gardé que trente jours (le
  // nettoyage, `@relvo/db`) — un fil qui commence au milieu d'une histoire
  // n'est pas une panne, et l'original reste dans la boîte ou sur le téléphone.
  // Dite seulement quand elle est vraie (`lib/nettoyage`).
  const empty =
    messages.length === 0 ? (
      <p className="px-6 py-10 text-center text-[14px] font-light text-gris">
        {NETTOYAGE_ACTIF ? (
          <>
            Aucun message récent dans cette conversation. Relvo ne garde que
            trente jours ce qu’aucun sujet ne porte ; les messages plus anciens
            restent {isEmail ? "dans votre boîte" : "sur votre téléphone"}.
          </>
        ) : (
          "Aucun message dans cette conversation."
        )}
      </p>
    ) : NETTOYAGE_ACTIF ? (
      <p className="px-6 pt-1 pb-2 text-center text-[12px] leading-4 font-normal text-gris">
        Relvo garde trente jours les messages qu’aucun sujet ne porte.
      </p>
    ) : null;

  if (selection) {
    return (
      <div className="flex flex-col pt-1.5 pb-3">
        {empty}
        {messages.map((m) => {
          const coche = selection.has(m.id);
          return (
            <button
              key={m.id}
              id={`message-${m.id}`}
              type="button"
              role="checkbox"
              aria-checked={coche}
              onClick={() => onToggle?.(m.id)}
              className={cn(
                "flex w-full items-start gap-2.5 px-3.5 py-[7px] text-left active:bg-(--fond-puce)",
                coche && "bg-relvo-pale",
              )}
            >
              <span
                className={cn(
                  "mt-2 grid size-[22px] flex-none place-items-center rounded-full border-2",
                  coche
                    ? "border-relvo bg-relvo text-white"
                    : "border-(--gris-clair) bg-white text-transparent",
                )}
              >
                <Check className="size-3.5" strokeWidth={3} />
              </span>
              <span className="pointer-events-none min-w-0 flex-1">
                {isEmail ? <EmailMessage data={m} /> : <Bubble m={m} />}
                {m.subject ? (
                  <span className="mt-1 block truncate text-[11.5px] text-gris">
                    Dans « {m.subject.title} »
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  if (isEmail) {
    // La gouttière de l'application (16 px), comme toute carte.
    return (
      <div className="flex flex-col gap-2.5 px-4 pt-3.5 pb-3">
        {empty}
        {messages.map((m) => (
          <div key={m.id} className="contents">
            {/* L'ancre d'un message : une tâche y mène (« Voir le message »). */}
            <div id={`message-${m.id}`} className="rounded-(--rayon-carte)">
              <EmailMessage data={m} />
            </div>
            {after[m.id] ?? null}
          </div>
        ))}
        {trailing}
      </div>
    );
  }

  return (
    <div className="flex flex-col pt-1.5 pb-3">
      {empty}
      {messages.map((m, i) => (
        <div key={m.id} className="contents">
          <div
            id={`message-${m.id}`}
            className={cn(
              "flex flex-col px-[18px]",
              follows(messages[i - 1], m) ? "pt-0.5 pb-[7px]" : "py-[7px]",
            )}
          >
            <Bubble m={m} continued={follows(messages[i - 1], m)} />
          </div>
          {after[m.id] ?? null}
        </div>
      ))}
      {trailing}
    </div>
  );
}
