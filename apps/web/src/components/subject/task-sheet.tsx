"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronRight, Search, X } from "lucide-react";
import { ArrowBendUpLeft } from "@/components/shared/picto";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { listSubjectOptionsAction } from "@/server/actions/subjects";
import { deleteTaskAction, updateTaskAction } from "@/server/actions/tasks";
import { folderVisual } from "@/lib/folders";
import { libelleDuCanal } from "@/lib/canal";
import { type TaskItemData } from "@/lib/task-item-data";
import { cn } from "@/lib/utils";
import { jourDecale, jourParis } from "@relvo/db/temps";

// LA FEUILLE D'UNE TÂCHE (M33.1) — elle s'ouvre sur l'essentiel. Trois choses
// se modifient : le TITRE, la DATE et l'HEURE, et chaque changement s'enregistre
// aussitôt — il n'y a pas de bouton d'enregistrement. Le reste se LIT : son
// sujet s'il en a un, sa conversation, ce que Relvo en dit, le message d'où
// elle vient. Une tâche née d'un message suit son message : elle ne change pas
// de sujet ici (c'est l'onglet Sujets de la conversation qui affecte). Une
// tâche posée à la main, elle, garde le choix de son sujet.

type SubjectOption = {
  id: string;
  reference: string;
  title: string;
  folderSlug: string | null;
  folderColor: string | null;
};

/** « Aujourd'hui », « Demain », sinon « 12 déc. ». */
function dateEnMots(date: string): string {
  const today = jourParis(new Date());
  if (date === today) return "Aujourd'hui";
  if (date === jourParis(jourDecale(new Date(), 1))) return "Demain";
  return new Date(`${date}T00:00:00.000Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

const PUCE =
  "relative inline-flex h-9 items-center gap-1.5 rounded-(--rayon-pilule) border border-(--filet) bg-white px-3.5 text-[13px] font-medium text-relvo";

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
  const [subject, setSubject] = useState<{
    id: string;
    title: string;
    folderSlug: string | null;
    folderColor: string | null;
  } | null>(
    task.subjectId && task.subjectTitle
      ? {
          id: task.subjectId,
          title: task.subjectTitle,
          folderSlug: task.folderSlug ?? null,
          folderColor: task.folderColor ?? null,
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

  function poserLaDate(nouvelle: string, heure: string) {
    const avant = { date, time };
    const h = nouvelle ? heure : "";
    setDate(nouvelle);
    setTime(h);
    enregistrer(
      {
        startDate: nouvelle ? new Date(`${nouvelle}T00:00:00.000Z`) : null,
        startTime: nouvelle && h ? new Date(`${nouvelle}T${h}:00.000Z`) : null,
      },
      () => {
        setDate(avant.date);
        setTime(avant.time);
      },
    );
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
  const decisions = task.decisions ?? [];
  const aDecider = !done && decisions.some((d) => d.reponse === null);
  const replyHref =
    task.replyConversationId && !done
      ? `/conversations/${task.replyConversationId}?repondre=${task.id}&from=${from}`
      : null;
  const messageHref = task.sourceConversationId
    ? `/conversations/${task.sourceConversationId}?${new URLSearchParams({
        ...(task.sourceMessageId ? { message: task.sourceMessageId } : {}),
        from: pathname,
      }).toString()}`
    : null;
  const canal = libelleDuCanal(task.conversationCanal);
  const conversationHref = task.conversationId
    ? `/conversations/${task.conversationId}?from=${from}`
    : null;
  const filtered = (options ?? []).filter((o) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      o.title.toLowerCase().includes(q) ||
      o.reference.toLowerCase().includes(q)
    );
  });
  const aLire =
    subject ||
    task.manuelle ||
    task.conversationTitle ||
    (task.sourceActor === "ai" && task.relvo);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Une seule colonne, bornée à la largeur de la feuille : un titre de
          sujet long se tronque, une phrase de Relvo revient à la ligne — rien
          ne pousse la feuille hors de l'écran. Trop haute, elle défile. */}
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto p-5">
        {/* En tête : la case, le titre, « Modifier ». La croix du dialog
            occupe le coin, d'où la marge droite. */}
        <DialogHeader className="pr-9">
          <div className="flex items-start gap-3">
            <button
              type="button"
              aria-label={done ? "Remettre à faire" : "Marquer comme faite"}
              onClick={onToggle}
              className={cn(
                "relative mt-0.5 grid size-[22px] flex-none place-items-center rounded-full border-2 transition-colors before:absolute before:-inset-[11px] before:content-['']",
                done
                  ? "border-relvo bg-relvo text-white"
                  : "border-(--gris-clair) bg-white text-transparent",
              )}
            >
              <Check className="size-3.5" strokeWidth={3} />
            </button>
            {editingTitle ? (
              <>
                <DialogTitle className="sr-only">{saved}</DialogTitle>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={validerLeTitre}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  autoFocus
                  aria-label="Intitulé de la tâche"
                  className="min-w-0 flex-1 border-b-2 border-relvo bg-transparent pb-0.5 text-[17px] leading-[22px] font-medium outline-none"
                />
              </>
            ) : (
              <>
                <DialogTitle
                  className={cn(
                    "min-w-0 flex-1 text-left text-[17px] leading-[22px] font-medium wrap-anywhere text-noir",
                    done && "text-gris line-through",
                  )}
                >
                  {title}
                </DialogTitle>
                <button
                  type="button"
                  onClick={() => setEditingTitle(true)}
                  className="relative flex-none pt-0.5 text-[13px] font-medium text-relvo before:absolute before:-inset-2.5 before:content-['']"
                >
                  Modifier
                </button>
              </>
            )}
          </div>
        </DialogHeader>

        {/* La date et l'heure : deux puces, qui s'enregistrent en changeant. */}
        <div className="flex flex-wrap items-center gap-2">
          <label className={PUCE}>
            {date ? dateEnMots(date) : "Ajouter une date"}
            <input
              type="date"
              value={date}
              aria-label="Date de la tâche"
              onClick={(e) => e.currentTarget.showPicker?.()}
              onChange={(e) => poserLaDate(e.target.value, time)}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
          </label>
          {date ? (
            <label className={PUCE}>
              {time || "Ajouter une heure"}
              <input
                type="time"
                value={time}
                aria-label="Heure de la tâche"
                onClick={(e) => e.currentTarget.showPicker?.()}
                onChange={(e) => poserLaDate(date, e.target.value)}
                className="absolute inset-0 size-full cursor-pointer opacity-0"
              />
            </label>
          ) : null}
          {date ? (
            <button
              type="button"
              onClick={() => poserLaDate("", "")}
              aria-label="Retirer la date"
              className="relative grid size-9 flex-none place-items-center rounded-full text-gris before:absolute before:-inset-1 before:content-[''] active:bg-(--fond-puce)"
            >
              <X className="size-[18px]" strokeWidth={2} />
            </button>
          ) : null}
        </div>

        {/* Ce qui se lit : le sujet, la conversation, ce que Relvo en dit. */}
        {aLire ? (
          <dl className="space-y-2.5 rounded-(--rayon-carte) bg-(--fond-enfonce) px-3.5 py-3 text-[13.5px] leading-[1.4]">
            {subject || task.manuelle ? (
              <div className="flex items-start gap-3">
                <dt className="w-[92px] flex-none pt-0.5 text-gris">Sujet</dt>
                <dd className="flex min-w-0 flex-1 items-center gap-2">
                  {subject ? (
                    <Link
                      href={`/sujets/${subject.id}?from=${from}`}
                      className="inline-flex min-w-0 items-center gap-1.5 rounded-(--rayon-pilule) bg-white px-2.5 py-1 font-medium text-noir"
                    >
                      <span
                        aria-hidden
                        className="size-2 flex-none rounded-full"
                        style={{
                          background: folderVisual({
                            slug: subject.folderSlug,
                            color: subject.folderColor,
                          }).color,
                        }}
                      />
                      <span className="truncate">{subject.title}</span>
                    </Link>
                  ) : (
                    <span className="text-gris">Aucun</span>
                  )}
                  {task.manuelle ? (
                    <button
                      type="button"
                      onClick={ouvrirLeChoix}
                      className="relative ml-auto flex-none font-medium text-relvo before:absolute before:-inset-2.5 before:content-['']"
                    >
                      {picking ? "Fermer" : "Changer"}
                    </button>
                  ) : null}
                </dd>
              </div>
            ) : null}
            {task.conversationTitle ? (
              <div className="flex items-start gap-3">
                <dt className="w-[92px] flex-none text-gris">Conversation</dt>
                <dd className="min-w-0 flex-1 wrap-anywhere">
                  {conversationHref ? (
                    <Link
                      href={conversationHref}
                      className="font-medium text-relvo"
                    >
                      {task.conversationTitle}
                    </Link>
                  ) : (
                    task.conversationTitle
                  )}
                  {canal ? <span className="text-gris"> · {canal}</span> : null}
                </dd>
              </div>
            ) : null}
            {task.sourceActor === "ai" && task.relvo ? (
              <div className="flex items-start gap-3">
                <dt className="w-[92px] flex-none text-gris">Relvo</dt>
                <dd className="min-w-0 flex-1 wrap-anywhere text-noir">
                  {task.relvo.raison}
                  {task.relvo.provenance ? (
                    <span
                      className={cn(
                        "block text-[12.5px] text-gris",
                        task.relvo.raison && "mt-0.5",
                      )}
                    >
                      {task.relvo.provenance}
                    </span>
                  ) : null}
                </dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        {picking ? (
          <div className="overflow-hidden rounded-(--rayon-carte) border border-(--filet) bg-white shadow-carte">
            <div className="flex items-center gap-2 border-b border-(--filet) px-3 py-2.5">
              <Search className="size-4 flex-none text-gris" strokeWidth={2} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un sujet…"
                className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none"
              />
            </div>
            <div className="max-h-[200px] overflow-y-auto">
              {subject ? (
                <button
                  type="button"
                  onClick={() => choisirLeSujet(null)}
                  className="flex w-full items-center border-b border-(--filet) px-3.5 py-2.5 text-left text-[13.5px] text-gris"
                >
                  Aucun sujet
                </button>
              ) : null}
              {options === null ? (
                <p className="px-3.5 py-3 text-[13px] text-gris">Chargement…</p>
              ) : filtered.length === 0 ? (
                <p className="px-3.5 py-3 text-[13px] text-gris">
                  Aucun sujet trouvé.
                </p>
              ) : (
                filtered.slice(0, 50).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => choisirLeSujet(o)}
                    className="flex w-full items-center gap-2 border-b border-(--filet) px-3.5 py-2.5 text-left text-[13.5px] last:border-b-0"
                  >
                    <span
                      aria-hidden
                      className="size-2 flex-none rounded-full"
                      style={{
                        background: folderVisual({
                          slug: o.folderSlug,
                          color: o.folderColor,
                        }).color,
                      }}
                    />
                    <span className="truncate font-medium">{o.title}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : null}

        {messageHref ? (
          <Link
            href={messageHref}
            className="inline-flex items-center gap-0.5 self-start text-[14px] font-medium text-relvo"
          >
            Voir le message
            <ChevronRight className="size-[18px]" strokeWidth={2.2} />
          </Link>
        ) : null}

        {replyHref ? (
          <Link
            href={replyHref}
            className="pressable flex h-11 items-center justify-center gap-2 rounded-(--rayon-pilule) bg-relvo text-[14.5px] font-medium text-white"
          >
            <ArrowBendUpLeft className="size-4" />
            {aDecider ? "Décider et répondre" : "Répondre"}
          </Link>
        ) : null}

        <button
          type="button"
          onClick={supprimer}
          disabled={pending}
          className="self-center py-1 text-[13.5px] font-medium text-urgent disabled:opacity-60"
        >
          Supprimer la tâche
        </button>
      </DialogContent>
    </Dialog>
  );
}
