"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { EmailMessage } from "@/components/conversations/email-message";
import { MessageBubble } from "@/components/shared/message-bubble";
import { TaskSheet } from "@/components/subject/task-sheet";
import type { TaskItemData } from "@/lib/task-item-data";
import { completeTaskAction, reopenTaskAction } from "@/server/actions/tasks";
import { folderVisual } from "@/lib/folders";
import { initialsFor } from "@/lib/display";
import { NETTOYAGE_ACTIF } from "@/lib/nettoyage";
import { cn } from "@/lib/utils";
import type { ThreadMessageData } from "@/lib/conversation-row";
import { jourDecale, jourParis } from "@relvo/db/temps";

// LE FIL D'UNE CONVERSATION (M32.6, M32.7) — une timeline, dans l'ordre du temps.
//
// ── On diverge sur le RENDU, jamais sur le domaine ───────────────────────────
//   • e-mail   → PLEINE LARGEUR (EmailMessage), pas de bulle. Dans la
//     conversation d'une personne, plusieurs objets s'enchaînent : l'objet
//     COIFFE chaque e-mail, le dernier et les non lus sont ouverts, le reste
//     est replié. Dans un fil à plusieurs, un e-mail qui n'est pas parti à
//     tous le dit.
//   • WhatsApp → BULLES.
//
// ── LES ÉTIQUETTES DE SUJET découpent le fil ─────────────────────────────────
// Chaque suite de messages d'un même sujet est coiffée de son étiquette, et ce
// qui n'en a pas de « Sans sujet » — seulement quand le fil porte au moins un
// sujet. L'étiquette mène à l'onglet Sujets : on n'affecte nulle part ailleurs.
// Pas de filtre par sujet.
//
// ── UNE TÂCHE SE LIT SOUS LE MESSAGE QUI L'A CRÉÉE ───────────────────────────
// Sa case, son titre, et sa date en un mot — aujourd'hui, à faire, en retard.
// Quand Relvo suggère une réponse, elle se déplie sur place (`sous`).
//
// ── Mode SÉLECTION (M32.9) ───────────────────────────────────────────────────
// « Attacher des messages à un sujet » passe le fil en sélection : chaque
// message reçoit une case, et l'on coche CEUX qui entrent dans le sujet.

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

/** L'étiquette qui ouvre une suite de messages : son sujet, ou « Sans sujet ». */
function EtiquetteDeSujet({
  sujet,
  onOuvrir,
}: {
  sujet: ThreadMessageData["subject"];
  onOuvrir?: () => void;
}) {
  const couleur = sujet
    ? folderVisual({
        slug: sujet.folder?.slug ?? null,
        color: sujet.folder?.color ?? null,
      }).color
    : "var(--gris-clair)";
  return (
    <button
      type="button"
      onClick={onOuvrir}
      className={cn(
        "flex max-w-full items-center gap-1.5 self-start py-1 text-[12px] font-medium",
        sujet ? "text-relvo" : "text-gris",
      )}
    >
      <i
        aria-hidden
        className="size-2 flex-none rounded-full"
        style={{ background: couleur }}
      />
      <span className="truncate">{sujet ? sujet.title : "Sans sujet"}</span>
    </button>
  );
}

/** Un e-mail replié : qui, quand, et sa première ligne — un appui l'ouvre. */
function EmailReplie({
  m,
  onOuvrir,
}: {
  m: ThreadMessageData;
  onOuvrir: () => void;
}) {
  const sortant = m.direction === "outgoing";
  const nom = sortant ? "Moi" : m.senderName;
  return (
    <button
      type="button"
      onClick={onOuvrir}
      aria-expanded={false}
      className="flex w-full items-center gap-2 rounded-(--rayon-carte) border border-(--filet) bg-(--fond-enfonce) px-3 py-2.5 text-left active:bg-(--fond-puce)"
    >
      <span
        className={cn(
          "chiffre grid size-[26px] flex-none place-items-center rounded-full text-[11px]",
          sortant
            ? "bg-actor-me text-white"
            : "bg-actor-ext-fond text-actor-ext",
        )}
      >
        {sortant ? "M" : (initialsFor(m.senderName) ?? "E")}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="truncate text-[13px] font-medium text-noir">
            {nom}
          </span>
          <span className="ml-auto flex-none text-[12px] text-gris">
            {m.time}
          </span>
        </span>
        <span className="block truncate text-[12.5px] text-gris">
          {m.content.replace(/\s+/g, " ").trim() || "—"}
        </span>
      </span>
      <ChevronDown className="size-4 flex-none text-gris" strokeWidth={2} />
    </button>
  );
}

/** La date d'une tâche, en un mot. */
function motDeLaDate(t: TaskItemData, faite: boolean): string {
  if (faite) return "faite";
  if (t.overdue) return "en retard";
  if (!t.startDate) return "à faire";
  const auj = jourParis(new Date());
  if (t.startDate === auj) return "aujourd'hui";
  if (t.startDate === jourParis(jourDecale(new Date(), 1))) return "demain";
  return new Date(`${t.startDate}T00:00:00.000Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** Une tâche, sous le message qui l'a créée : sa case, son titre, sa date en un mot. */
function TacheDuFil({
  task,
  inset,
  children,
}: {
  task: TaskItemData;
  inset: string;
  /** Ce que Relvo suggère pour elle — la décision, « Rédiger la réponse ». */
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [faite, setFaite] = useState(task.status === "done");
  const [ouverte, setOuverte] = useState(false);
  function basculer() {
    const suivant = !faite;
    setFaite(suivant);
    startTransition(async () => {
      const res = suivant
        ? await completeTaskAction(task.id)
        : await reopenTaskAction(task.id);
      if (res.ok) router.refresh();
      else {
        toast.error(res.message);
        setFaite(!suivant);
      }
    });
  }
  const mot = motDeLaDate(task, faite);
  return (
    <div className={cn("flex flex-col gap-1.5", inset)}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={faite ? "Remettre à faire" : "Marquer comme faite"}
          disabled={pending}
          onClick={basculer}
          className={cn(
            "relative grid size-[20px] flex-none place-items-center rounded-full border-2 transition-colors before:absolute before:-inset-3 before:content-['']",
            faite
              ? "border-relvo bg-relvo text-white"
              : "border-relvo bg-white text-transparent",
          )}
        >
          <Check className="size-3" strokeWidth={3} />
        </button>
        <button
          type="button"
          onClick={() => setOuverte(true)}
          className={cn(
            "min-w-0 truncate text-left text-[13.5px] font-medium",
            faite ? "text-gris line-through" : "text-relvo",
          )}
        >
          {task.title}
        </button>
        <span
          className={cn(
            "flex-none rounded-(--rayon-pilule) border px-2 py-0.5 text-[11.5px] leading-4",
            mot === "en retard"
              ? "border-urgent text-urgent"
              : "border-(--filet) text-gris",
          )}
        >
          {mot}
        </span>
      </div>
      {children}
      {ouverte ? (
        <TaskSheet
          open
          onOpenChange={setOuverte}
          task={task}
          done={faite}
          onToggle={basculer}
        />
      ) : null}
    </div>
  );
}

export function ConversationThread({
  messages,
  channelType,
  genre = "personne",
  taches = [],
  selection = null,
  onToggle,
  onSujets,
  sous = {},
  trailing = null,
}: {
  messages: ThreadMessageData[];
  channelType: string;
  /** Avec une personne, un groupe, ou un fil d'e-mails à plusieurs. */
  genre?: "personne" | "groupe" | "fil";
  /** Les tâches de la conversation : chacune se lit sous son message. */
  taches?: TaskItemData[];
  /** Les messages cochés, quand le fil est en sélection ; `null` hors sélection. */
  selection?: ReadonlySet<string> | null;
  onToggle?: (messageId: string) => void;
  /** Une étiquette de sujet mène à l'onglet Sujets. */
  onSujets?: () => void;
  /** Ce que Relvo pose sous une TÂCHE (le formulaire de décisions, ce qui a été décidé), par id de tâche. */
  sous?: Record<string, React.ReactNode>;
  /** Idem, sans tâche ni message d'ancrage dans ce fil : en fin de fil. */
  trailing?: React.ReactNode;
}) {
  const isEmail = channelType === "email";
  // Les e-mails que le dirigeant a dépliés lui-même.
  const [deplies, setDeplies] = useState<ReadonlySet<string>>(new Set());

  // LA CONSERVATION, dite là où elle se voit : en tête du fil, avant le plus
  // ancien message. Ce qu'aucun sujet ne porte n'est gardé que trente jours (le
  // nettoyage, `@relvo/db`) — un fil qui commence au milieu d'une histoire
  // n'est pas une panne, et l'original reste dans la boîte ou sur le téléphone.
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

  // Les étiquettes ne découpent que si le fil porte au moins un sujet.
  const aDesSujets = messages.some((m) => m.subject);
  const tachesDe = new Map<string, TaskItemData[]>();
  const presents = new Set(messages.map((m) => m.id));
  const sansMessage: TaskItemData[] = [];
  for (const t of taches) {
    const id = t.sourceMessageId;
    if (id && presents.has(id)) {
      (tachesDe.get(id) ?? tachesDe.set(id, []).get(id)!).push(t);
    } else if (sous[t.id]) {
      // Sans message dans ce fil, une tâche ne s'y montre que si Relvo y
      // suggère quelque chose : l'onglet Tâches liste les autres.
      sansMessage.push(t);
    }
  }
  const dernier = messages[messages.length - 1]?.id;
  const inset = isEmail ? "px-1" : "mx-[18px]";

  return (
    <div
      className={cn(
        "flex flex-col pb-3",
        isEmail ? "gap-2 px-4 pt-3" : "pt-1.5",
      )}
    >
      {empty}
      {messages.map((m, i) => {
        const prev = messages[i - 1];
        const nouvelleSuite =
          aDesSujets && (i === 0 || prev?.subject?.id !== m.subject?.id);
        const suite = !nouvelleSuite && follows(prev, m);
        const ouvert = m.id === dernier || m.nonLu || deplies.has(m.id);
        return (
          <div key={m.id} className="contents">
            {nouvelleSuite ? (
              <div className={cn("flex", isEmail ? "" : "px-[18px] pt-2")}>
                <EtiquetteDeSujet sujet={m.subject} onOuvrir={onSujets} />
              </div>
            ) : null}
            {isEmail ? (
              // L'ancre d'un message : une tâche y mène (« Voir le message »).
              <div
                id={`message-${m.id}`}
                className="flex flex-col gap-1 rounded-(--rayon-carte)"
              >
                {genre === "personne" && m.objet ? (
                  <div className="truncate px-1 text-[12px] font-medium text-gris">
                    Objet · {m.objet}
                  </div>
                ) : null}
                {ouvert ? (
                  <EmailMessage data={m} />
                ) : (
                  <EmailReplie
                    m={m}
                    onOuvrir={() => setDeplies((d) => new Set([...d, m.id]))}
                  />
                )}
                {m.aQui ? (
                  <div className="px-1 text-right text-[11.5px] text-gris">
                    {m.aQui}
                  </div>
                ) : null}
              </div>
            ) : (
              <div
                id={`message-${m.id}`}
                className={cn(
                  "flex flex-col px-[18px]",
                  suite ? "pt-0.5 pb-[7px]" : "py-[7px]",
                )}
              >
                <Bubble m={m} continued={suite} />
              </div>
            )}
            {(tachesDe.get(m.id) ?? []).map((t) => (
              <TacheDuFil key={t.id} task={t} inset={inset}>
                {sous[t.id] ?? null}
              </TacheDuFil>
            ))}
          </div>
        );
      })}
      {sansMessage.map((t) => (
        <TacheDuFil key={t.id} task={t} inset={inset}>
          {sous[t.id] ?? null}
        </TacheDuFil>
      ))}
      {trailing}
    </div>
  );
}
