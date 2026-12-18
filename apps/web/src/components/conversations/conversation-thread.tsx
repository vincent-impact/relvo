"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import {
  DISQUE_DU_FIL,
  EmailMessage,
} from "@/components/conversations/email-message";
import {
  TacheDuFil,
  type TacheDuFilData,
} from "@/components/conversations/tache-du-fil";
import { AttachmentList } from "@/components/shared/attachment-preview";
import { LinkifiedText } from "@/components/shared/linkified-text";
import { ListeVide } from "@/components/shared/liste-vide";
import type { DecisionDuFil, ReponseDeLaTache } from "@/lib/conversation-page";
import type { TaskItemData } from "@/lib/task-item-data";
import { folderVisual } from "@/lib/folders";
import { initialsFor } from "@/lib/display";
import { NETTOYAGE_ACTIF } from "@/lib/nettoyage";
import { cn } from "@/lib/utils";
import type { ThreadMessageData } from "@/lib/conversation-row";

// LE FIL D'UNE CONVERSATION (M42, planches `P-Fil`, `P-WhatsApp`) — une
// timeline, dans l'ordre du temps.
//
// ── On diverge sur le RENDU, jamais sur le domaine ───────────────────────────
//   • e-mail   → PLEINE LARGEUR (EmailMessage), pas de bulle. Dans la
//     conversation d'une personne, plusieurs objets s'enchaînent : chaque
//     e-mail dit le sien, en gras ; le dernier et les non lus sont ouverts, le
//     reste est replié en une ligne. Dans un fil à plusieurs, un e-mail dit à
//     qui il est parti, sous le nom de qui l'écrit.
//   • messagerie → BULLES : en verre ce qu'on reçoit, en violet plein ce
//     qu'on a écrit ; dans un groupe, la bulle nomme qui parle.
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
// Un seul composant, toujours violet (`tache-du-fil.tsx`, M42.3) : sa case, son
// intitulé, sa date en un mot, ses décisions et « Rédiger la réponse ».
//
// ── ON COCHE LES MESSAGES À RANGER (M42.7, planche `P-Choisir`) ──────────────
// « Ajouter à un sujet » passe le fil en choix : chaque message reçoit une
// case, et l'on coche CEUX qui entrent dans le sujet.

/**
 * Une bulle de messagerie (M42.6, planche `P-WhatsApp`) : ce qu'on reçoit est
 * en verre, à gauche ; ce qu'on a écrit, en violet plein, à droite. Dans un
 * GROUPE, la bulle nomme qui parle — une fois par suite du même expéditeur ;
 * avec une personne, l'en-tête de la page le dit déjà. L'heure suit le texte.
 */
function Bulle({
  m,
  nomme,
}: {
  m: ThreadMessageData;
  /** Dire qui parle, au-dessus du texte. */
  nomme: boolean;
}) {
  const sortant = m.direction === "outgoing";
  const texte = m.content.trim();
  return (
    <div
      className={cn(
        "flex max-w-[78%] flex-col gap-1.5",
        sortant ? "items-end self-end" : "items-start self-start",
      )}
    >
      {/* Pas de bulle vide au-dessus d'une photo sans légende. */}
      {texte || (nomme && !sortant) ? (
        <div
          className={cn(
            "px-3 py-2 text-[14px] leading-5 [overflow-wrap:anywhere] whitespace-pre-wrap",
            sortant
              ? "rounded-[18px_18px_4px_18px] bg-relvo text-white [&_a]:text-white"
              : "verre rounded-[18px_18px_18px_4px] text-encre",
          )}
        >
          {nomme && !sortant ? (
            <span className="block text-[12px] leading-4 font-extrabold text-relvo-texte">
              {m.senderName}
            </span>
          ) : null}
          {texte ? <LinkifiedText text={m.content} /> : null}
          <span
            className={cn(
              "ml-2 text-[11px] whitespace-nowrap",
              sortant ? "text-white/80" : "text-secondaire",
            )}
          >
            {m.time}
          </span>
        </div>
      ) : null}
      <AttachmentList attachments={m.attachments} />
    </div>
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

/**
 * Un e-mail replié : qui, sa première ligne, quand — un appui l'ouvre. Quand
 * on coche des messages, il n'ouvre plus rien : c'est la ligne entière qui se
 * coche, et sa case le précède.
 */
function EmailReplie({
  m,
  onOuvrir,
  avant,
}: {
  m: ThreadMessageData;
  onOuvrir?: () => void;
  avant?: React.ReactNode;
}) {
  const sortant = m.direction === "outgoing";
  const nom = sortant ? "Moi" : m.senderName;
  const classes = cn(
    "flex h-12 w-full items-center gap-2.5 rounded-(--rayon-ligne) pr-3 pl-2 text-left",
    // Ce que j'ai écrit se reconnaît à sa teinte ; le reste est en verre.
    sortant ? "border border-relvo/12 bg-relvo/7" : "verre",
  );
  const contenu = (
    <>
      {avant}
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
    </>
  );
  if (!onOuvrir) return <div className={classes}>{contenu}</div>;
  return (
    <button
      type="button"
      onClick={onOuvrir}
      aria-expanded={false}
      className={classes}
    >
      {contenu}
    </button>
  );
}

/** La case d'un message à ranger — carrée, violette pleine une fois cochée. */
function Case({ coche }: { coche: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-6 flex-none place-items-center rounded-(--rayon-case) border-2",
        coche
          ? "border-relvo bg-relvo text-white"
          : "border-contour text-transparent",
      )}
    >
      <Check className="size-3.5" strokeWidth={3} />
    </span>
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
  decisions = {},
  horsFil = [],
  reponseDe,
  occupe = false,
  onRediger,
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
  /** Les décisions que portent les tâches, par id de tâche. */
  decisions?: Record<string, DecisionDuFil[]>;
  /** Les tâches à décisions qui se répondent ici sans être de ce fil : en fin de fil. */
  horsFil?: (TacheDuFilData & { decisions: DecisionDuFil[] })[];
  /** Où en est la réponse d'une tâche — `aucune` : elle ne se répond pas ici. */
  reponseDe?: (taskId: string) => ReponseDeLaTache;
  /** Relvo rédige déjà une réponse. */
  occupe?: boolean;
  onRediger?: (taskId: string, refaire: boolean) => void;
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
      <div className="px-4 pt-2.5">
        {NETTOYAGE_ACTIF ? (
          <ListeVide
            titre="Aucun message récent."
            detail={`Relvo ne garde que trente jours ce qu'aucun sujet ne porte ; les messages plus anciens restent ${isEmail ? "dans votre boîte" : "sur votre téléphone"}.`}
          />
        ) : (
          <ListeVide titre="Aucun message dans cette conversation." />
        )}
      </div>
    ) : null;

  const dernier = messages[messages.length - 1]?.id;
  const estOuvert = (m: ThreadMessageData) =>
    gestes.get(m.id) ?? (m.id === dernier || Boolean(m.nonLu));

  // ── On coche les messages à ranger (M42.7, planche `P-Choisir`) ──
  // Le fil garde ses messages tels qu'ils sont, sans étiquette ni tâche ;
  // chacun porte sa case, et c'est lui tout entier qui se coche.
  if (selection) {
    return (
      <div className="flex flex-col px-4 pt-3.5 pb-3">
        <p className="px-1 pb-2.5 text-[13px] leading-[19px] font-bold text-relvo-texte">
          Cochez les messages à ranger dans un sujet.
        </p>
        {empty}
        <div className="flex flex-col gap-1.5">
          {messages.map((m) => {
            const coche = selection.has(m.id);
            const laCase = <Case coche={coche} />;
            return (
              <div
                key={m.id}
                id={`message-${m.id}`}
                role="checkbox"
                aria-checked={coche}
                aria-label={`Message de ${m.direction === "outgoing" ? "moi" : m.senderName}, ${m.time}`}
                tabIndex={0}
                onClick={() => onToggle?.(m.id)}
                onKeyDown={(e) => {
                  if (e.key !== " " && e.key !== "Enter") return;
                  e.preventDefault();
                  onToggle?.(m.id);
                }}
                className="cursor-pointer rounded-(--rayon-ligne) outline-none focus-visible:shadow-[0_0_0_2px_var(--relvo)]"
              >
                {/* Rien ne s'ouvre ni ne se suit pendant qu'on coche. */}
                <div className="pointer-events-none flex flex-col">
                  {!isEmail ? (
                    <div className="flex items-start gap-2.5">
                      <span className="pt-1.5">{laCase}</span>
                      <div className="flex min-w-0 flex-1 flex-col">
                        <Bulle m={m} nomme={genre === "groupe"} />
                      </div>
                    </div>
                  ) : estOuvert(m) ? (
                    <EmailMessage
                      data={{
                        ...m,
                        objet: genre === "personne" ? m.objet : null,
                      }}
                      avant={laCase}
                    />
                  ) : (
                    <EmailReplie m={m} avant={laCase} />
                  )}
                </div>
                {/* Le cocher le sortirait de ce sujet : on le dit. */}
                {m.subject ? (
                  <span className="block truncate px-3 pt-1 text-[12px] leading-4 text-secondaire">
                    Dans « {m.subject.title} »
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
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
    } else if (
      (decisions[t.id]?.length ?? 0) > 0 ||
      (reponseDe?.(t.id) ?? "aucune") !== "aucune"
    ) {
      // Sans message dans ce fil, une tâche ne s'y montre que si elle a une
      // décision à y prendre ou une réponse à y faire : l'onglet Tâches liste
      // les autres.
      sansMessage.push(t);
    }
  }
  const tache = (
    t: TacheDuFilData,
    fiche: TaskItemData | undefined,
    desDecisions: DecisionDuFil[],
  ) => (
    <TacheDuFil
      key={t.id}
      task={t}
      fiche={fiche}
      decisions={desDecisions}
      reponse={reponseDe?.(t.id) ?? "aucune"}
      occupe={occupe}
      onRediger={(refaire) => onRediger?.(t.id, refaire)}
    />
  );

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
    <div className="flex flex-col px-4 pt-2.5 pb-3">
      {empty}
      {suites.map((suite) => (
        <section
          key={suite.messages[0]!.id}
          className={cn("flex flex-col", aDesSujets && "mb-3")}
        >
          {aDesSujets ? (
            <div className="flex">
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
              "flex flex-col gap-2",
              aDesSujets &&
                "ml-0.5 border-l-[3px] border-transparent pt-2 pb-0.5 pl-2.5",
            )}
            style={
              aDesSujets && suite.sujet
                ? { borderLeftColor: couleurDuSujet(suite.sujet) }
                : undefined
            }
          >
            {suite.messages.map((m, i) => {
              const suit = follows(suite.messages[i - 1], m);
              const ouvert = estOuvert(m);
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
                    // Deux bulles du même expéditeur se serrent.
                    <div
                      id={`message-${m.id}`}
                      className={cn("flex flex-col", suit && "-mt-1")}
                    >
                      <Bulle m={m} nomme={genre === "groupe" && !suit} />
                    </div>
                  )}
                  {(tachesDe.get(m.id) ?? []).map((t) =>
                    tache(t, t, decisions[t.id] ?? []),
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
      {sansMessage.length > 0 || horsFil.length > 0 ? (
        <div className="flex flex-col gap-2">
          {sansMessage.map((t) => tache(t, t, decisions[t.id] ?? []))}
          {horsFil.map((t) => tache(t, undefined, t.decisions))}
        </div>
      ) : null}
    </div>
  );
}
