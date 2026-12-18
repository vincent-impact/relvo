"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import {
  DISQUE_DU_FIL,
  EmailMessage,
} from "@/components/conversations/email-message";
import { MessageBubble } from "@/components/shared/message-bubble";
import { useFeuilleDeTache } from "@/components/subject/feuille-de-tache";
import type { TaskItemData } from "@/lib/task-item-data";
import { completeTaskAction, reopenTaskAction } from "@/server/actions/tasks";
import { folderVisual } from "@/lib/folders";
import { initialsFor } from "@/lib/display";
import { NETTOYAGE_ACTIF } from "@/lib/nettoyage";
import { cn } from "@/lib/utils";
import type { ThreadMessageData } from "@/lib/conversation-row";
import { jourDecale, jourParis } from "@relvo/db/temps";

// LE FIL D'UNE CONVERSATION (M42, planches `P-Fil`, `P-WhatsApp`) — une
// timeline, dans l'ordre du temps.
//
// ── On diverge sur le RENDU, jamais sur le domaine ───────────────────────────
//   • e-mail   → PLEINE LARGEUR (EmailMessage), pas de bulle. Dans la
//     conversation d'une personne, plusieurs objets s'enchaînent : chaque
//     e-mail dit le sien, en gras ; le dernier et les non lus sont ouverts, le
//     reste est replié en une ligne. Dans un fil à plusieurs, un e-mail dit à
//     qui il est parti, sous le nom de qui l'écrit.
//   • WhatsApp → BULLES.
//
// ── LES ÉTIQUETTES DE SUJET découpent le fil, UNE LIGNE LE SUIT ──────────────
// Chaque suite de messages d'un même sujet est coiffée de son étiquette, et ce
// qui n'en a pas de « Sans sujet » — seulement quand le fil porte au moins un
// sujet. De l'étiquette part un TRAIT, sur le bord gauche, à la couleur du
// sujet : il longe ses messages et leurs tâches jusqu'au dernier, et s'arrête
// où un autre sujet commence. Un sujet qui reprend plus bas se reconnaît à sa
// couleur, et son étiquette dit « suite ». L'étiquette mène à l'onglet Sujets :
// on n'affecte nulle part ailleurs. Pas de filtre par sujet.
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

/** La couleur d'un sujet dans le fil : celle du premier niveau de son dossier. */
function couleurDuSujet(sujet: NonNullable<ThreadMessageData["subject"]>) {
  return folderVisual({
    slug: sujet.folder?.slug ?? null,
    color: sujet.folder?.color ?? null,
  }).color;
}

/**
 * L'étiquette qui ouvre une suite de messages : son sujet, bordé de sa
 * couleur, ou « Sans sujet ». C'est d'elle que le trait part.
 */
function EtiquetteDeSujet({
  sujet,
  reprise,
  onOuvrir,
}: {
  sujet: ThreadMessageData["subject"];
  /** Le sujet a déjà paru plus haut dans le fil. */
  reprise: boolean;
  onOuvrir?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOuvrir}
      className={cn(
        "flex h-[30px] max-w-full items-center gap-1.5 self-start rounded-lg border-l-4 bg-encre/6 pr-2.5 pl-[9px] text-[12.5px]",
        sujet
          ? "font-extrabold text-encre"
          : "border-contour-clair font-bold text-secondaire",
      )}
      style={sujet ? { borderLeftColor: couleurDuSujet(sujet) } : undefined}
    >
      <span className="truncate">{sujet ? sujet.title : "Sans sujet"}</span>
      {reprise ? (
        <span className="flex-none font-semibold text-secondaire">· suite</span>
      ) : null}
    </button>
  );
}

/** Un e-mail replié : qui, sa première ligne, quand — un appui l'ouvre. */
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
      className={cn(
        "flex h-12 w-full items-center gap-2.5 rounded-(--rayon-ligne) pr-3 pl-2 text-left",
        // Ce que j'ai écrit se reconnaît à sa teinte ; le reste est en verre.
        sortant ? "border border-relvo/12 bg-relvo/7" : "verre",
      )}
    >
      <span aria-hidden className={DISQUE_DU_FIL}>
        {sortant ? "M" : (initialsFor(m.senderName) ?? "E")}
      </span>
      <span className="max-w-[45%] flex-none truncate text-[13px] font-bold text-encre">
        {nom}
      </span>
      <span className="min-w-0 flex-1 truncate text-[13px] text-secondaire">
        {m.content.replace(/\s+/g, " ").trim() || "—"}
      </span>
      <span className="flex-none text-[12px] text-secondaire">{m.time}</span>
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
  const ouvrirLaFeuille = useFeuilleDeTache();
  function basculer(suivant = !faite) {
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
          onClick={() => basculer()}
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
          onClick={() => ouvrirLaFeuille(task, { done: faite, basculer })}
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
  // Les e-mails que le dirigeant a dépliés ou repliés lui-même : son geste
  // prime sur l'état de départ (le dernier et les non lus ouverts).
  const [gestes, setGestes] = useState<ReadonlyMap<string, boolean>>(new Map());
  const poser = (id: string, ouvert: boolean) =>
    setGestes((g) => new Map(g).set(id, ouvert));

  // LA CONSERVATION ne se dit que dans un fil VIDE : ce qu'aucun sujet ne porte
  // n'est gardé que trente jours (le nettoyage, `@relvo/db`), et l'original
  // reste dans la boîte ou sur le téléphone. Un fil qui a des messages ne porte
  // aucune mention : elle se répétait à chaque ouverture, pour rien.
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

  // LES SUITES : les messages consécutifs d'un même sujet (ou sans sujet). Un
  // fil qui ne porte aucun sujet n'en fait qu'une, sans étiquette ni ligne.
  type Suite = {
    sujet: ThreadMessageData["subject"];
    reprise: boolean;
    messages: ThreadMessageData[];
  };
  const suites: Suite[] = [];
  const dejaVus = new Set<string>();
  for (const m of messages) {
    const courante = suites[suites.length - 1];
    if (
      courante &&
      (!aDesSujets || (courante.sujet?.id ?? null) === (m.subject?.id ?? null))
    ) {
      courante.messages.push(m);
      continue;
    }
    suites.push({
      sujet: m.subject,
      reprise: !!m.subject && dejaVus.has(m.subject.id),
      messages: [m],
    });
    if (m.subject) dejaVus.add(m.subject.id);
  }
  return (
    <div
      className={cn("flex flex-col pb-3", isEmail ? "px-4 pt-2.5" : "pt-1.5")}
    >
      {empty}
      {suites.map((suite) => (
        <section
          key={suite.messages[0]!.id}
          className={cn("flex flex-col", aDesSujets && "mb-3")}
        >
          {aDesSujets ? (
            <div className={cn("flex", isEmail ? "" : "px-4")}>
              <EtiquetteDeSujet
                sujet={suite.sujet}
                reprise={suite.reprise}
                onOuvrir={onSujets}
              />
            </div>
          ) : null}
          {/* Le trait du sujet longe ses messages et leurs tâches. */}
          <div
            className={cn(
              "flex flex-col",
              isEmail && "gap-2",
              aDesSujets &&
                "ml-0.5 border-l-[3px] border-transparent pt-2 pb-0.5 pl-2.5",
              aDesSujets && !isEmail && "ml-[18px] pl-0",
            )}
            style={
              aDesSujets && suite.sujet
                ? { borderLeftColor: couleurDuSujet(suite.sujet) }
                : undefined
            }
          >
            {suite.messages.map((m, i) => {
              const suit = follows(suite.messages[i - 1], m);
              const ouvert =
                gestes.get(m.id) ?? (m.id === dernier || Boolean(m.nonLu));
              return (
                <div key={m.id} className="contents">
                  {isEmail ? (
                    // L'ancre d'un message : une tâche y mène (« Voir le message »).
                    <div
                      id={`message-${m.id}`}
                      className="rounded-(--rayon-ligne)"
                    >
                      {ouvert ? (
                        <EmailMessage
                          data={{
                            ...m,
                            // Avec une personne, plusieurs objets s'enchaînent :
                            // chaque e-mail dit le sien.
                            objet: genre === "personne" ? m.objet : null,
                          }}
                          onReplier={() => poser(m.id, false)}
                        />
                      ) : (
                        <EmailReplie m={m} onOuvrir={() => poser(m.id, true)} />
                      )}
                    </div>
                  ) : (
                    <div
                      id={`message-${m.id}`}
                      className={cn(
                        "flex flex-col px-[18px]",
                        suit ? "pt-0.5 pb-[7px]" : "py-[7px]",
                      )}
                    >
                      <Bubble m={m} continued={suit} />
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
          </div>
        </section>
      ))}
      {sansMessage.map((t) => (
        <TacheDuFil key={t.id} task={t} inset={inset}>
          {sous[t.id] ?? null}
        </TacheDuFil>
      ))}
      {trailing}
    </div>
  );
}
