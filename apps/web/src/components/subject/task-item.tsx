"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronRight } from "lucide-react";
import { folderVisual } from "@/lib/folders";
import { ancienneteDe, echeanceDeLigne } from "@/lib/tache-ligne";
import { type TaskItemData } from "@/lib/task-item-data";
import { useFeuilleDeTache } from "@/components/subject/feuille-de-tache";
import { Checkbox } from "@/components/ui/checkbox";
import { completeTaskAction, reopenTaskAction } from "@/server/actions/tasks";
import { cn } from "@/lib/utils";

// TaskItem — LA LIGNE D'UNE TÂCHE, la même sur toutes les pages (invariant
// n° 31, planche `V-Tache-Formes`). Une ligne en verre par tâche :
//
//   • à gauche, un LISERÉ à la couleur de son activité, puis la case ;
//   • l'intitulé, avec son heure ou son jour À SA DROITE — rouges, et un
//     point rouge devant l'intitulé, quand l'échéance est passée ;
//   • dessous : son SUJET dans un badge teinté à la couleur de l'activité,
//     avec l'icône du dossier où il est rangé — sans sujet, le contact en
//     texte ; puis depuis quand elle attend, pour une tâche sans date ;
//   • au bout, son action quand elle se fait ailleurs : « Répondre › » ou
//     « Décider › » (`domain/tache-action.ts`). « Ouvrir le message » n'est
//     que dans la feuille.
//
// Cocher termine, décocher remet à faire ; toucher la ligne ouvre sa feuille.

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
  /** Notifie le parent du changement de statut (optimiste) — ex. l'agenda met
   *  à jour ses compteurs sans attendre le router.refresh. */
  onStatusChange?: (id: string, status: "open" | "done") => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const ouvrirLaFeuille = useFeuilleDeTache();
  const [done, setDone] = useState(task.status === "done");

  function toggle(next = !done) {
    setDone(next); // optimiste
    onStatusChange?.(task.id, next ? "done" : "open");
    startTransition(async () => {
      const res = next
        ? await completeTaskAction(task.id)
        : await reopenTaskAction(task.id);
      if (res.ok) {
        toast.success(next ? "Tâche terminée" : "Tâche rouverte");
        router.refresh();
      } else {
        toast.error(res.message);
        setDone(!next);
        onStatusChange?.(task.id, next ? "open" : "done");
      }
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

  return (
    <>
      <div
        onClick={() => ouvrirLaFeuille(task, { done, basculer: toggle })}
        className="verre flex cursor-pointer overflow-hidden rounded-(--rayon-ligne) active:bg-white/70"
      >
        <span
          aria-hidden
          className={cn("w-1.5 flex-none", done && "opacity-45")}
          style={{ background: visuel.color }}
        />
        <div className="flex min-w-0 flex-1 items-start gap-1 py-2 pr-3">
          <span className="flex size-11 flex-none items-center justify-center">
            <Checkbox
              aria-label={
                done
                  ? `Remettre à faire : ${task.title}`
                  : `Marquer comme faite : ${task.title}`
              }
              checked={done}
              disabled={pending}
              // La case se coche au pouce sans ouvrir la feuille de la ligne.
              onClick={(e) => e.stopPropagation()}
              onCheckedChange={() => toggle()}
            />
          </span>

          <div className="min-w-0 flex-1 py-[3px]">
            <div className="flex items-baseline gap-2.5">
              <p
                className={cn(
                  "min-w-0 flex-1 text-[15px] leading-5 font-bold",
                  done ? "text-secondaire line-through" : "text-encre",
                )}
              >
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
    </>
  );
}
