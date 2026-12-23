"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import {
  ArrowBendUpLeft,
  ArrowsSplit,
  Chat,
  PencilSimple,
} from "@/components/shared/picto";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { BlocDateHeure } from "@/components/subject/tache-date-heure";
import {
  BOUTON_ROND,
  ChoixDuSujet,
  PASTILLE,
  PASTILLE_VIDE,
  RangeeDeSujet,
  type Rangee,
  nomDeLaRangee,
} from "@/components/subject/tache-sujet";
import { deleteTaskAction, updateTaskAction } from "@/server/actions/tasks";
import type { SujetDeTache } from "@/lib/tache-nouvelle";
import { type TaskItemData } from "@/lib/task-item-data";
import { cn } from "@/lib/utils";
import { jourParis } from "@relvo/db/temps";

// LA FEUILLE D'UNE TÂCHE (M38.3, planches `V-Tache-Feuille*`) — une feuille du
// bas, qui se lit sans libellé. EN TÊTE, où elle se range : l'activité et son
// dossier, le sujet dessous ; le crayon, la croix. Puis la case et l'intitulé
// en grand. DESSOUS, la date et l'heure, chacune sur sa ligne avec sa
// corbeille (`BlocDateHeure`). Puis ce que Relvo en dit, et par qui et par où
// elle est arrivée. ENFIN son action, LA SEULE (M38.2) : ouvrir le message,
// décider, répondre — une tâche posée à la main n'en a pas. Faite, plus rien
// n'est attendu d'elle, mais son message se relit : « Ouvrir le message »
// reste, et prend la place de « Décider » et de « Répondre ».
//
// Trois choses se modifient — l'intitulé, la date, l'heure — et chaque
// changement s'enregistre aussitôt : il n'y a pas de bouton d'enregistrement.
// Une tâche née d'un message suit son message : elle ne change pas de sujet
// ici. Une tâche posée à la main garde le choix de son sujet — sa pastille
// l'ouvre.

/** Ce qui s'écrit pour une date (« AAAA-MM-JJ ») et une heure (« HH:MM »), ou leur absence. */
const patchDeDate = (date: string, heure: string) => ({
  startDate: date ? new Date(`${date}T00:00:00.000Z`) : null,
  startTime: date && heure ? new Date(`${date}T${heure}:00.000Z`) : null,
});

export function TaskSheet({
  open,
  onOpenChange,
  task,
  done,
  onToggle,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  task: TaskItemData;
  /** L'état coché, tenu par la ligne (optimiste). */
  done: boolean;
  onToggle: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  const [title, setTitle] = useState(task.title);
  const [saved, setSaved] = useState(task.title);
  const [editingTitle, setEditingTitle] = useState(false);
  const [date, setDate] = useState(task.startDate ?? "");
  const [time, setTime] = useState(task.startTime ?? "");
  // Un calendrier ou des molettes sont ouverts : la feuille ne montre qu'eux.
  const [edition, setEdition] = useState(false);
  const [subject, setSubject] = useState<Rangee | null>(
    task.subjectId && task.subjectTitle
      ? {
          id: task.subjectId,
          title: task.subjectTitle,
          folderSlug: task.folderSlug ?? null,
          folderColor: task.folderColor ?? null,
          folderIcon: task.folderIcon ?? null,
          inFolder: task.inFolder ?? false,
          rangement: task.rangement ?? null,
        }
      : null,
  );
  const [picking, setPicking] = useState(false);

  /** Enregistre un changement, aussitôt ; en cas d'échec, remet ce qui était. */
  function enregistrer(
    patch: Parameters<typeof updateTaskAction>[1],
    annuler: () => void,
  ) {
    startTransition(async () => {
      const res = await updateTaskAction(task.id, patch);
      if (res.ok) router.refresh();
      else {
        toast.error(res.message);
        annuler();
      }
    });
  }

  function validerLeTitre() {
    const propre = title.trim();
    setEditingTitle(false);
    if (!propre) {
      setTitle(saved);
      return;
    }
    if (propre === saved) return;
    const avant = saved;
    setSaved(propre);
    setTitle(propre);
    enregistrer({ title: propre }, () => {
      setSaved(avant);
      setTitle(avant);
    });
  }

  /**
   * Pose la date et l'heure. Sans date, pas d'heure : retirer le jour retire
   * l'heure avec, et un bandeau le dit — « Annuler » les remet toutes deux.
   */
  function poserLaDate(nouvelle: string, heure: string) {
    const avant = { date, time };
    const h = nouvelle ? heure : "";
    if (nouvelle === avant.date && h === avant.time) return;
    setDate(nouvelle);
    setTime(h);
    enregistrer(patchDeDate(nouvelle, h), () => {
      setDate(avant.date);
      setTime(avant.time);
    });
    if (avant.date && !nouvelle) {
      toast(avant.time ? "Date et heure supprimées" : "Date supprimée", {
        description: "La tâche passe dans « À faire ».",
        action: {
          label: "Annuler",
          // Le bandeau survit à la feuille : son geste ne dépend pas d'elle.
          onClick: () => {
            setDate(avant.date);
            setTime(avant.time);
            void updateTaskAction(
              task.id,
              patchDeDate(avant.date, avant.time),
            ).then((res) => {
              if (res.ok) router.refresh();
              else toast.error(res.message);
            });
          },
        },
      });
    }
  }

  function choisirLeSujet(o: SujetDeTache | null) {
    const avant = subject;
    setSubject(o);
    setPicking(false);
    enregistrer({ subjectId: o?.id ?? null }, () => setSubject(avant));
  }

  function supprimer() {
    startTransition(async () => {
      const res = await deleteTaskAction(task.id);
      if (res.ok) {
        toast.success("Tâche supprimée");
        onOpenChange(false);
        router.refresh();
      } else toast.error(res.message);
    });
  }

  const from = encodeURIComponent(pathname);
  const enRetard = !!date && !done && date < jourParis(new Date());

  // Ce que Relvo en dit, et par qui et par où elle est arrivée.
  const relvo = task.sourceActor === "ai" ? (task.relvo ?? null) : null;
  const arrivee =
    [task.expediteur, task.boite].filter(Boolean).join(" · ") || null;

  // Son action, la seule. Décider et répondre se font dans la conversation où
  // l'on répond ; ouvrir le message y mène, au message. Faite, la tâche
  // n'attend plus ni choix ni réponse : il reste à relire son message.
  const aRepondre =
    !done &&
    (task.action === "repondre" || task.action === "decider") &&
    task.replyConversationId;
  const aRelire =
    !task.manuelle &&
    task.sourceConversationId &&
    (done || task.action === "ouvrir-le-message");
  const action = aRepondre
    ? {
        mot: task.action === "decider" ? "Décider" : "Répondre",
        Picto: task.action === "decider" ? ArrowsSplit : ArrowBendUpLeft,
        href: `/conversations/${task.replyConversationId}?repondre=${task.id}&from=${from}`,
      }
    : aRelire
      ? {
          mot: "Ouvrir le message",
          Picto: Chat,
          href: `/conversations/${task.sourceConversationId}?${new URLSearchParams(
            {
              ...(task.sourceMessageId
                ? { message: task.sourceMessageId }
                : {}),
              from: pathname,
            },
          ).toString()}`,
        }
      : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {/* Une seule colonne, bornée à la largeur de la feuille : un nom de sujet
          long se tronque, une phrase de Relvo revient à la ligne. Trop haute,
          elle défile. */}
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="overflow-y-auto"
      >
        <SheetDescription className="sr-only">
          Le détail de la tâche : son intitulé, sa date, son heure.
        </SheetDescription>

        {/* EN TÊTE : où elle se range, le crayon, la croix. */}
        <div className="flex items-center gap-2">
          {task.manuelle ? (
            <button
              type="button"
              onClick={() => setPicking((p) => !p)}
              aria-expanded={picking}
              aria-label={subject ? nomDeLaRangee(subject) : undefined}
              className={subject ? PASTILLE : PASTILLE_VIDE}
            >
              {subject ? (
                <RangeeDeSujet sujet={subject} />
              ) : (
                <>
                  <Plus className="size-4 flex-none" strokeWidth={2.4} />
                  Ajouter à un sujet
                </>
              )}
            </button>
          ) : subject ? (
            <Link
              href={`/sujets/${subject.id}?from=${from}`}
              aria-label={nomDeLaRangee(subject)}
              onClick={() => onOpenChange(false)}
              className={PASTILLE}
            >
              <RangeeDeSujet sujet={subject} />
            </Link>
          ) : (
            <span className="mr-auto" />
          )}
          {editingTitle ? null : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              aria-label="Modifier l'intitulé"
              className={BOUTON_ROND}
            >
              <PencilSimple className="size-5" />
            </button>
          )}
          <SheetClose aria-label="Fermer" className={BOUTON_ROND}>
            <X className="size-5" strokeWidth={2.4} />
          </SheetClose>
        </div>

        {/* La case et l'intitulé. */}
        <div className="flex items-start gap-1.5">
          <span className="-ml-2 grid size-11 flex-none place-items-center">
            <Checkbox
              checked={done}
              onCheckedChange={onToggle}
              aria-label={done ? "Remettre à faire" : "Marquer comme faite"}
              className="size-7 rounded-[8px] after:-inset-2"
            />
          </span>
          {editingTitle ? (
            <>
              <SheetTitle className="sr-only">{saved}</SheetTitle>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={validerLeTitre}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                autoFocus
                aria-label="Intitulé de la tâche"
                className="mt-[7px] min-w-0 flex-1 border-b-2 border-relvo bg-transparent text-[24px] leading-[30px] font-extrabold tracking-[-0.02em] text-encre-feuille outline-none"
              />
            </>
          ) : (
            <SheetTitle
              className={cn(
                "min-w-0 flex-1 pt-[7px] text-left text-[24px] leading-[30px] wrap-anywhere",
                done && "text-discret line-through",
              )}
            >
              {title}
            </SheetTitle>
          )}
        </div>

        {/* Le choix du sujet d'une tâche posée à la main : sous l'en-tête, là
            où sa pastille l'a ouvert. */}
        {picking ? (
          <ChoixDuSujet
            actuel={subject}
            onChoisir={choisirLeSujet}
            lienDuSujet={
              subject ? `/sujets/${subject.id}?from=${from}` : undefined
            }
            onOuvrirLeSujet={() => onOpenChange(false)}
          />
        ) : null}

        {/* La date et l'heure : elles s'enregistrent en changeant. */}
        <BlocDateHeure
          date={date}
          time={time}
          enRetard={enRetard}
          onChange={poserLaDate}
          onEdition={setEdition}
        />

        {edition ? null : (
          <>
            {/* Ce que Relvo en dit ; dessous, par qui et par où elle est
                arrivée. */}
            {relvo?.raison ? (
              <section
                aria-label="Relvo"
                className="rounded-(--rayon-ligne) bg-relvo-voile px-3.5 py-3"
              >
                <p className="text-[12px] leading-[18px] font-extrabold text-relvo-texte">
                  Relvo
                </p>
                <p className="text-[14px] leading-5 wrap-anywhere text-encre-feuille">
                  {relvo.raison}
                </p>
                {relvo.provenance ? (
                  <p className="text-[12px] leading-[18px] wrap-anywhere text-discret">
                    {relvo.provenance}
                  </p>
                ) : null}
                {arrivee ? (
                  <p className="mt-1.5 text-[12px] leading-[18px] wrap-anywhere text-discret">
                    {arrivee}
                  </p>
                ) : null}
              </section>
            ) : arrivee ? (
              // Sans phrase de Relvo, la provenance se dit seule, hors de son
              // bloc : ce violet pâle est sa voix.
              <p className="px-3.5 text-[12px] leading-[18px] wrap-anywhere text-discret">
                {arrivee}
              </p>
            ) : null}

            {action ? (
              <Button
                nativeButton={false}
                render={
                  <Link
                    href={action.href}
                    onClick={() => onOpenChange(false)}
                  />
                }
                className="font-extrabold"
              >
                <action.Picto aria-hidden className="size-5" />
                {action.mot}
              </Button>
            ) : null}

            <button
              type="button"
              onClick={supprimer}
              disabled={pending}
              className="h-11 self-center px-4 text-[14px] font-bold text-urgent disabled:opacity-60"
            >
              Supprimer la tâche
            </button>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
