"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronRight, Plus, Search, X } from "lucide-react";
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
import { listSubjectOptionsAction } from "@/server/actions/subjects";
import { deleteTaskAction, updateTaskAction } from "@/server/actions/tasks";
import { folderVisual } from "@/lib/folders";
import { type TaskItemData } from "@/lib/task-item-data";
import { cn } from "@/lib/utils";
import { jourParis } from "@relvo/db/temps";

// LA FEUILLE D'UNE TÂCHE (M38.3, planches `V-Tache-Feuille*`) — une feuille du
// bas, qui se lit sans libellé. EN TÊTE, où elle se range : l'activité et son
// dossier, le sujet dessous ; le crayon, la croix. Puis la case et l'intitulé
// en grand. DESSOUS, la date et l'heure, chacune sur sa ligne avec sa
// corbeille (`BlocDateHeure`). Puis ce que Relvo en dit, et par qui et par où
// elle est arrivée. ENFIN son action, LA SEULE (M38.2) : ouvrir le message,
// décider, répondre — une tâche posée à la main n'en a pas.
//
// Trois choses se modifient — l'intitulé, la date, l'heure — et chaque
// changement s'enregistre aussitôt : il n'y a pas de bouton d'enregistrement.
// Une tâche née d'un message suit son message : elle ne change pas de sujet
// ici. Une tâche posée à la main garde le choix de son sujet — sa pastille
// l'ouvre.

type SubjectOption = {
  id: string;
  reference: string;
  title: string;
  folderSlug: string | null;
  folderColor: string | null;
};

type Rangee = {
  id: string;
  title: string;
  folderSlug: string | null;
  folderColor: string | null;
  folderIcon: string | null;
  inFolder: boolean;
  rangement: string | null;
};

/** Ce qui s'écrit pour une date (« AAAA-MM-JJ ») et une heure (« HH:MM »), ou leur absence. */
const patchDeDate = (date: string, heure: string) => ({
  startDate: date ? new Date(`${date}T00:00:00.000Z`) : null,
  startTime: date && heure ? new Date(`${date}T${heure}:00.000Z`) : null,
});

/** Un bouton rond de la feuille : le crayon, la croix. */
const ROND =
  "grid size-11 flex-none place-items-center rounded-full bg-fond-puce text-encre-feuille";
/** La pastille de tête : où la tâche se range. */
const PASTILLE =
  "mr-auto flex h-11 min-w-0 items-center gap-2 rounded-full bg-fond-puce pr-3.5 pl-1.5 text-left text-encre-feuille";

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
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<SubjectOption[] | null>(null);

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

  function choisirLeSujet(o: SubjectOption | null) {
    const avant = subject;
    setSubject(
      o
        ? {
            id: o.id,
            title: o.title,
            folderSlug: o.folderSlug,
            folderColor: o.folderColor,
            // Le chemin et l'icône reviennent avec la ligne, au rafraîchissement.
            folderIcon: null,
            inFolder: false,
            rangement: null,
          }
        : null,
    );
    setPicking(false);
    enregistrer({ subjectId: o?.id ?? null }, () => setSubject(avant));
  }

  function ouvrirLeChoix() {
    setPicking((p) => !p);
    setQuery("");
    if (options === null) {
      void listSubjectOptionsAction().then((res) => {
        if (res.ok) setOptions(res.data);
      });
    }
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
  const filtered = (options ?? []).filter((o) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      o.title.toLowerCase().includes(q) ||
      o.reference.toLowerCase().includes(q)
    );
  });
  const enRetard = !!date && !done && date < jourParis(new Date());

  // Où elle se range : le disque à la couleur de l'activité — avec l'icône du
  // dossier quand le sujet en a un —, le chemin, le sujet.
  const visuel = subject
    ? folderVisual({
        slug: subject.folderSlug,
        color: subject.folderColor,
        icon: subject.folderIcon,
      })
    : null;
  const Icone = visuel?.icon;
  const rangee = subject ? (
    <>
      <span
        aria-hidden
        className="grid size-8 flex-none place-items-center rounded-full text-white"
        style={{ background: visuel?.color }}
      >
        {subject.inFolder && Icone ? <Icone className="size-4" /> : null}
      </span>
      <span className="min-w-0">
        {subject.rangement ? (
          <span className="block truncate text-[11px] leading-[14px] font-bold text-discret">
            {subject.rangement}
          </span>
        ) : null}
        <span className="block truncate text-[13px] leading-[17px] font-extrabold">
          {subject.title}
        </span>
      </span>
    </>
  ) : null;
  const nomDeLaRangee = subject
    ? [subject.rangement, subject.title].filter(Boolean).join(" : ")
    : undefined;

  // Ce que Relvo en dit, et par qui et par où elle est arrivée.
  const relvo = task.sourceActor === "ai" ? (task.relvo ?? null) : null;
  const arrivee =
    [task.expediteur, task.boite].filter(Boolean).join(" · ") || null;

  // Son action, la seule. Décider et répondre se font dans la conversation où
  // l'on répond ; ouvrir le message y mène, au message.
  const action = done
    ? null
    : (task.action === "repondre" || task.action === "decider") &&
        task.replyConversationId
      ? {
          mot: task.action === "decider" ? "Décider" : "Répondre",
          Picto: task.action === "decider" ? ArrowsSplit : ArrowBendUpLeft,
          href: `/conversations/${task.replyConversationId}?repondre=${task.id}&from=${from}`,
        }
      : task.action === "ouvrir-le-message" && task.sourceConversationId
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
              onClick={ouvrirLeChoix}
              aria-expanded={picking}
              aria-label={nomDeLaRangee}
              className={cn(
                PASTILLE,
                !subject &&
                  "border-[1.5px] border-dashed border-contour-doux bg-transparent pl-3 text-[13px] font-bold text-discret",
              )}
            >
              {rangee ?? (
                <>
                  <Plus className="size-4 flex-none" strokeWidth={2.4} />
                  Ajouter à un sujet
                </>
              )}
            </button>
          ) : subject ? (
            <Link
              href={`/sujets/${subject.id}?from=${from}`}
              aria-label={nomDeLaRangee}
              onClick={() => onOpenChange(false)}
              className={PASTILLE}
            >
              {rangee}
            </Link>
          ) : (
            <span className="mr-auto" />
          )}
          {editingTitle ? null : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              aria-label="Modifier l'intitulé"
              className={ROND}
            >
              <PencilSimple className="size-5" />
            </button>
          )}
          <SheetClose aria-label="Fermer" className={ROND}>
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
          <div className="overflow-hidden rounded-(--rayon-ligne) bg-fond-puce">
            <div className="flex h-11 items-center gap-2 border-b border-filet px-3.5">
              <Search
                className="size-4 flex-none text-discret"
                strokeWidth={2.2}
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un sujet…"
                aria-label="Rechercher un sujet"
                className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-discret"
              />
            </div>
            <div className="max-h-[220px] overflow-y-auto">
              {subject ? (
                <>
                  <Link
                    href={`/sujets/${subject.id}?from=${from}`}
                    onClick={() => onOpenChange(false)}
                    className="flex h-11 w-full items-center gap-1 border-b border-filet px-3.5 text-[14px] font-bold text-relvo-texte"
                  >
                    Ouvrir le sujet
                    <ChevronRight className="size-4" strokeWidth={2.4} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => choisirLeSujet(null)}
                    className="flex h-11 w-full items-center border-b border-filet px-3.5 text-left text-[14px] text-discret"
                  >
                    Aucun sujet
                  </button>
                </>
              ) : null}
              {options === null ? (
                <p className="px-3.5 py-3 text-[13px] text-discret">
                  Chargement…
                </p>
              ) : filtered.length === 0 ? (
                <p className="px-3.5 py-3 text-[13px] text-discret">
                  Aucun sujet trouvé.
                </p>
              ) : (
                filtered.slice(0, 50).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => choisirLeSujet(o)}
                    className="flex h-11 w-full items-center gap-2.5 border-b border-filet px-3.5 text-left text-[14px] last:border-b-0"
                  >
                    <span
                      aria-hidden
                      className="size-2.5 flex-none rounded-full"
                      style={{
                        background: folderVisual({
                          slug: o.folderSlug,
                          color: o.folderColor,
                        }).color,
                      }}
                    />
                    <span className="truncate font-bold">{o.title}</span>
                  </button>
                ))
              )}
            </div>
          </div>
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
