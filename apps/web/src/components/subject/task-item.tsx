"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, ChevronRight, RotateCcw } from "lucide-react";
import { folderVisual } from "@/lib/folders";
import { ancienneteDe, echeanceDeLigne } from "@/lib/tache-ligne";
import { type TaskItemData } from "@/lib/task-item-data";
import { Trash } from "@/components/shared/picto";
import { SwipeRow } from "@/components/shared/swipe-row";
import { useFeuilleDeTache } from "@/components/subject/feuille-de-tache";
import { CaseTemoin } from "@/components/ui/checkbox";
import {
  completeTaskAction,
  deleteTaskAction,
  reopenTaskAction,
  restoreTaskAction,
} from "@/server/actions/tasks";
import { cn } from "@/lib/utils";

// TaskItem — LA LIGNE D'UNE TÂCHE, la même sur toutes les pages (invariant
// n° 31, planche `V-Tache-Formes`). Une ligne en verre par tâche :
//
//   • à gauche, un LISERÉ à la couleur de son activité, puis la case — un
//     TÉMOIN de son état, sans geste à lui ;
//   • l'intitulé, avec son heure ou son jour À SA DROITE — rouges, et un
//     point rouge devant l'intitulé, quand l'échéance est passée ;
//   • dessous : son SUJET dans un badge teinté à la couleur de l'activité,
//     avec l'icône du dossier où il est rangé — sans sujet, le contact en
//     texte ; puis depuis quand elle attend, pour une tâche sans date ;
//   • au bout, son action quand elle se fait ailleurs : « Répondre › » ou
//     « Décider › » (`domain/tache-action.ts`). « Ouvrir le message » n'est
//     que dans la feuille.
//
// LA LIGNE SE BALAIE, comme un sujet : vers la DROITE elle se termine — faite,
// le même geste la remet à faire —, vers la GAUCHE elle se supprime ; le
// bandeau dit ce qui vient d'être fait, sur quelle tâche, et l'annule. Toucher
// la ligne, case comprise, ouvre sa feuille : c'est là que la case se coche.
// ⚠️ La case de la ligne ne se coche pas : un toucher sur elle terminait la
// tâche ET ouvrait sa feuille.

export type { TaskItemData };

/** Une suite de tâches : une ligne en verre chacune, jamais une carte autour. */
export function ListeDeTaches({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>{children}</div>
  );
}

export function TaskItem({
  task,
  flat = false,
  dansSonJour = false,
  dansSaConversation = false,
  dansSonSujet = false,
  gele,
  onStatusChange,
}: {
  task: TaskItemData;
  /** true : liste à plat → la ligne dit son sujet, ou son contact. */
  flat?: boolean;
  /** La liste est celle du jour de la tâche : seule l'heure reste à dire. */
  dansSonJour?: boolean;
  /** La ligne se lit DANS sa conversation : inutile de nommer le contact. */
  dansSaConversation?: boolean;
  /** La ligne se lit DANS son sujet : elle dit son contact, pas son sujet. */
  dansSonSujet?: boolean;
  /** Un autre geste tient la ligne (elle se glisse sur un jour) : pas de balayage. */
  gele?: () => boolean;
  /** Notifie le parent du changement de statut (optimiste) — ex. l'agenda met
   *  à jour ses compteurs sans attendre le router.refresh. */
  onStatusChange?: (id: string, status: "open" | "done") => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const ouvrirLaFeuille = useFeuilleDeTache();
  const [done, setDone] = useState(task.status === "done");
  // La ligne balayée vers la gauche se retire ; un refus, ou « Annuler », la
  // remet : elle se remonte.
  const [remise, setRemise] = useState(0);

  /** Pose l'état, ici et chez qui compte (optimiste). */
  function poser(faite: boolean) {
    setDone(faite);
    onStatusChange?.(task.id, faite ? "done" : "open");
  }

  /**
   * Termine, ou remet à faire. `annulable` : le geste vient du balayage — le
   * bandeau nomme la tâche et l'annule ; depuis la feuille, sa case le défait.
   */
  function toggle(next = !done, annulable = false) {
    poser(next); // optimiste
    startTransition(async () => {
      const res = next
        ? await completeTaskAction(task.id)
        : await reopenTaskAction(task.id);
      if (!res.ok) {
        toast.error(res.message);
        poser(!next);
        return;
      }
      router.refresh();
      const dit = next ? "Tâche terminée" : "Tâche remise à faire";
      if (!annulable) return void toast.success(dit);
      toast(dit, {
        description: task.title,
        action: {
          label: "Annuler",
          // Le bandeau survit à la ligne : son geste ne dépend pas d'elle.
          onClick: () => {
            void (
              next ? reopenTaskAction(task.id) : completeTaskAction(task.id)
            ).then((r) => {
              if (!r.ok) return void toast.error(r.message);
              poser(!next);
              router.refresh();
            });
          },
        },
      });
    });
  }

  /** Supprime la tâche ; le bandeau la rend telle qu'elle était. */
  function supprimer() {
    startTransition(async () => {
      const res = await deleteTaskAction(task.id);
      if (!res.ok) {
        toast.error(res.message);
        setRemise((n) => n + 1);
        return;
      }
      router.refresh();
      toast("Tâche supprimée", {
        description: task.title,
        action: {
          label: "Annuler",
          onClick: () => {
            void restoreTaskAction(task.id).then((r) => {
              if (!r.ok) return void toast.error(r.message);
              setRemise((n) => n + 1);
              router.refresh();
            });
          },
        },
      });
    });
  }

  const now = new Date();
  const visuel = folderVisual({
    slug: task.folderSlug,
    color: task.folderColor,
    icon: task.folderIcon,
  });
  const Icone = visuel.icon;
  const retour = `from=${encodeURIComponent(pathname)}`;

  const late = Boolean(task.overdue) && !done;
  const echeance = echeanceDeLigne(task, now, dansSonJour);
  const sujet =
    flat && !dansSonSujet && task.subjectId && task.subjectTitle ? task : null;
  const contact =
    (flat || dansSonSujet) && !sujet && !dansSaConversation
      ? (task.contactName ?? null)
      : null;
  // Depuis quand elle attend : une tâche sans date, encore à faire.
  const anciennete =
    !done && !task.startDate && task.createdAt
      ? ancienneteDe(task.createdAt, now)
      : null;
  // Son action, quand elle se fait ailleurs que dans sa feuille.
  const action =
    !done &&
    task.replyConversationId &&
    (task.action === "repondre" || task.action === "decider")
      ? {
          mot: task.action === "decider" ? "Décider" : "Répondre",
          href: `/conversations/${task.replyConversationId}?repondre=${task.id}&${retour}`,
        }
      : null;

  const ouvrir = () =>
    ouvrirLaFeuille(task, { done, basculer: (faite) => toggle(faite) });

  return (
    <SwipeRow
      key={remise}
      verre
      gele={gele}
      right={{
        onAct: () => {
          if (!pending) toggle(!done, true);
        },
        label: done ? "À faire" : "Terminer",
        icon: done ? RotateCcw : Check,
        tone: "brand",
      }}
      left={{
        onAct: supprimer,
        label: "Supprimer",
        icon: Trash,
        tone: "danger",
      }}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={ouvrir}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            ouvrir();
          }
        }}
        className="verre flex cursor-pointer overflow-hidden rounded-(--rayon-ligne) outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-white/70"
      >
        <span
          aria-hidden
          className={cn("w-1.5 flex-none", done && "opacity-45")}
          style={{ background: visuel.color }}
        />
        <div className="flex min-w-0 flex-1 items-start gap-1 py-2 pr-3">
          {/* Le témoin de l'état : la case se coche dans la feuille. */}
          <span className="flex size-11 flex-none items-center justify-center">
            <CaseTemoin coche={done} />
          </span>

          <div className="min-w-0 flex-1 py-[3px]">
            <div className="flex items-baseline gap-2.5">
              <p
                className={cn(
                  "min-w-0 flex-1 text-[15px] leading-5 font-bold",
                  done ? "text-secondaire line-through" : "text-encre",
                )}
              >
                {done ? <span className="sr-only">Faite : </span> : null}
                {late ? (
                  <span
                    aria-hidden
                    className="mr-1.5 inline-block size-2 rounded-full bg-urgent align-[1px]"
                  />
                ) : null}
                {task.title}
              </p>
              {echeance ? (
                <span
                  className={cn(
                    "chiffre flex-none leading-5",
                    echeance.genre === "heure"
                      ? "text-[15px] font-extrabold"
                      : "text-[13px] font-bold",
                    late
                      ? "text-urgent"
                      : echeance.genre === "heure" && !done
                        ? "text-encre"
                        : "text-secondaire",
                  )}
                >
                  {late ? <span className="sr-only">En retard : </span> : null}
                  {echeance.texte}
                </span>
              ) : null}
            </div>

            {sujet || contact || anciennete || action ? (
              <div className="mt-0.5 flex min-h-[22px] items-center gap-1.5 text-[12px] leading-[18px] text-secondaire">
                {sujet ? (
                  <Link
                    href={`/sujets/${sujet.subjectId}?${retour}`}
                    onClick={(e) => e.stopPropagation()}
                    className={cn(
                      "inline-flex h-[22px] min-w-0 items-center gap-[5px] rounded-(--rayon-petit) pr-2 text-[12px] font-bold text-encre",
                      task.inFolder ? "pl-1.5" : "pl-2",
                      done && "opacity-55",
                    )}
                    style={{
                      background: `color-mix(in srgb, ${visuel.color} 14%, transparent)`,
                    }}
                  >
                    {task.inFolder ? (
                      <Icone
                        aria-hidden
                        className="size-[13px] flex-none"
                        style={{ color: visuel.color }}
                      />
                    ) : null}
                    <span className="truncate">{sujet.subjectTitle}</span>
                  </Link>
                ) : contact ? (
                  <span className="truncate">{contact}</span>
                ) : null}
                {anciennete ? (
                  <span className="flex-none">
                    {contact ? "· " : ""}
                    {anciennete}
                  </span>
                ) : null}
                {action ? (
                  <Link
                    href={action.href}
                    onClick={(e) => e.stopPropagation()}
                    // La zone de toucher dépasse le mot : 44 px de haut.
                    className="relative ml-auto inline-flex flex-none items-center gap-0.5 text-[12px] font-extrabold text-relvo-texte after:absolute after:-inset-x-2 after:-inset-y-[13px] active:opacity-70"
                  >
                    {action.mot}
                    <ChevronRight
                      aria-hidden
                      className="size-3"
                      strokeWidth={2.8}
                    />
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </SwipeRow>
  );
}
