"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { ArrowBendUpLeft } from "@/components/shared/picto";
import { toast } from "sonner";
import { libelleDuCanal } from "@/lib/canal";
import { folderVisual } from "@/lib/folders";
import { type TaskItemData } from "@/lib/task-item-data";
import { TaskSheet } from "@/components/subject/task-sheet";
import { completeTaskAction, reopenTaskAction } from "@/server/actions/tasks";
import { cn } from "@/lib/utils";
import { jourDecale, jourParis } from "@relvo/db/temps";

// TaskItem — présentation UNIQUE d'une tâche, partout. Gauche : CASE À COCHER
// ronde (distingue une tâche d'un sujet). Pas de bande de domaine : le sujet
// est écrit sous le titre, précédé de la PASTILLE de son dossier — c'est elle
// qui dit, d'un coup d'œil, qu'un sujet porte la tâche et lequel
// (design-system/02-composants, « une bande par carte ou par ligne »). Centre : titre + sujet/interlocuteur (si « à
// plat ») — une tâche SANS SUJET se situe par sa conversation, son nom et son
// canal (M33.4) : aucun badge « sans sujet », aucune alerte. DROITE : colonne ~22 % réservée à l'HEURE (RDV) et, selon le contexte
// (`meta`), à la DATE — pour repérer un RDV / une échéance en un coup d'œil :
//   meta="none"  → pas de colonne (ex. « À trier », sans date)
//   meta="time"  → heure (ou « — »)            (ex. agenda « Aujourd'hui »)
//   meta="date"  → date + heure                (ex. « En retard », liste d'un sujet)
// Cocher = terminer / décocher = remettre « à faire » (état fait : barré + gris).
// Tap sur la ligne = la feuille de la tâche (M33.1). « Répondre » (M7.7) sur une tâche qui se
// règle par un message : ouvre le fil avec le brouillon de Relvo en rédaction.

export type { TaskItemData };

// « Aujourd'hui » et « Demain » en mots : une date du jour écrite « 15 oct. »
// ne dit pas qu'elle presse.
function dateShortLabel(startDate: string | null): string | null {
  if (!startDate) return null;
  const today = jourParis(new Date());
  if (startDate === today) return "Aujourd'hui";
  if (startDate === jourParis(jourDecale(new Date(), 1))) return "Demain";
  return new Date(`${startDate}T00:00:00.000Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function TaskItem({
  task,
  flat = false,
  meta = "none",
  dansSaConversation = false,
  onStatusChange,
}: {
  task: TaskItemData;
  /** true : liste à plat (Accueil) → montre le sujet + l'interlocuteur. */
  flat?: boolean;
  /** Colonne droite heure/date : none | time (heure seule) | date (date+heure) |
   *  mot (la date en un mot : aujourd'hui, à faire, en retard — M32.7). */
  meta?: "none" | "time" | "date" | "mot";
  /** La ligne se lit DANS sa conversation : inutile de la nommer. */
  dansSaConversation?: boolean;
  /** Notifie le parent du changement de statut (optimiste) — ex. l'agenda met
   *  à jour ses badges sans attendre le router.refresh. */
  onStatusChange?: (id: string, status: "open" | "done") => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(task.status === "done");

  function toggle() {
    const next = !done;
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

  const showSubjectLine =
    flat && Boolean(task.subjectTitle || task.contactName);
  // Sans sujet, la tâche se situe par sa conversation.
  const canal = libelleDuCanal(task.conversationCanal);
  const conversationLine =
    flat && !dansSaConversation && !task.subjectTitle && task.conversationTitle
      ? {
          href: task.conversationId
            ? `/conversations/${task.conversationId}?from=${encodeURIComponent(pathname)}`
            : null,
          titre: task.conversationTitle,
        }
      : null;
  // Le sujet (sous le titre) est CLIQUABLE → fiche du sujet. `from` = page
  // courante pour que le bouton « Retour » y ramène (ex. l'écran Actions).
  const subjectHref =
    task.subjectId && task.subjectTitle
      ? `/sujets/${task.subjectId}?from=${encodeURIComponent(pathname)}`
      : null;

  // Répondre d'un appui : le fil de la tâche, avec le brouillon de Relvo.
  const replyHref =
    task.replyConversationId && !done
      ? `/conversations/${task.replyConversationId}?repondre=${task.id}&from=${encodeURIComponent(pathname)}`
      : null;

  // Les décisions portées par la tâche : à prendre (violet, l'appel de Relvo)
  // ou prises (« Décidé : Oui, commandez »).
  // Une tâche cochée sans qu'aucune décision ait été répondue (la réponse est
  // partie depuis le téléphone) n'affiche rien : « Décidé : » sans rien
  // derrière serait un mensonge.
  const decisions = task.decisions ?? [];
  const restantes = decisions.filter((d) => d.reponse === null).length;
  const prises = decisions
    .map((d) => d.reponse)
    .filter((r): r is string => r !== null);
  const aDecider = restantes > 0 && !done;
  const decisionsLine = aDecider
    ? `✦ ${restantes} décision${restantes > 1 ? "s" : ""} à prendre`
    : prises.length > 0
      ? `Décidé : ${prises.join(" · ")}`
      : null;

  const late = task.overdue && !done;
  // La date en un mot (M32.7) : faite, en retard, aujourd'hui, à faire — sinon le jour.
  const mot =
    meta !== "mot"
      ? null
      : done
        ? "faite"
        : late
          ? "en retard"
          : !task.startDate
            ? "à faire"
            : (dateShortLabel(task.startDate)?.toLowerCase() ?? null);
  const dateLine =
    meta === "date" ? dateShortLabel(task.startDate) : (mot ?? null);
  const timeLine =
    meta !== "none" && meta !== "mot" ? (task.startTime ?? null) : null;
  const colEmpty = !dateLine && !timeLine;

  return (
    <>
      <div
        data-list-row
        onClick={() => setOpen(true)}
        className={cn(
          "flex cursor-pointer items-start gap-3 border-b border-(--filet) px-3.5 py-3 active:bg-(--fond-puce)",
          done && "bg-(--fond-enfonce)",
        )}
      >
        {/* Case à cocher (gauche) — terminer / remettre à faire. */}
        <button
          type="button"
          aria-label={done ? "Remettre à faire" : "Marquer comme faite"}
          disabled={pending}
          onClick={(e) => {
            e.stopPropagation();
            toggle();
          }}
          // 22 px de dessin, 44 px de frappe : la case se coche au pouce sans
          // ouvrir la modale de la ligne.
          className={cn(
            "relative mt-px grid size-[22px] flex-none place-items-center rounded-full border-2 transition-colors before:absolute before:-inset-[11px] before:content-['']",
            done
              ? "border-relvo bg-relvo text-white"
              : "border-(--gris-clair) bg-white text-transparent",
            pending && "opacity-60",
          )}
        >
          <Check className="size-3.5" strokeWidth={3} />
        </button>

        {/* Centre — titre + sujet/interlocuteur. */}
        <div className="min-w-0 flex-1">
          <div
            className={cn(
              "text-[14.5px] leading-[18px] font-normal",
              done && "text-gris line-through",
            )}
          >
            {/* Retard : le signal est un POINT rouge + la date en rouge, plus un
                aplat rose sur toute la ligne (la rareté est le signal). */}
            {late ? (
              <span
                aria-hidden
                className="mr-1.5 inline-block size-2 rounded-full bg-urgent align-middle"
              />
            ) : null}
            {task.title}
          </div>
          {conversationLine ? (
            <p className="mt-0.5 truncate text-[12px] font-normal text-gris">
              {conversationLine.href ? (
                <Link
                  href={conversationLine.href}
                  onClick={(e) => e.stopPropagation()}
                  className="underline decoration-(--gris-clair) underline-offset-2"
                >
                  {conversationLine.titre}
                </Link>
              ) : (
                conversationLine.titre
              )}
              {canal ? ` · ${canal}` : ""}
            </p>
          ) : showSubjectLine ? (
            <p className="mt-0.5 truncate text-[12px] font-normal text-gris">
              {task.subjectTitle ? (
                <span
                  aria-hidden
                  className="mr-1.5 inline-block size-2 rounded-full align-[0.5px]"
                  style={{
                    background: folderVisual({
                      slug: task.folderSlug,
                      color: task.folderColor,
                    }).color,
                  }}
                />
              ) : null}
              {task.subjectTitle ? (
                subjectHref ? (
                  <Link
                    href={subjectHref}
                    onClick={(e) => e.stopPropagation()}
                    className="underline decoration-(--gris-clair) underline-offset-2"
                  >
                    {task.subjectTitle}
                  </Link>
                ) : (
                  task.subjectTitle
                )
              ) : null}
              {task.subjectTitle && task.contactName ? " · " : ""}
              {task.contactName}
            </p>
          ) : null}
          {/* Les décisions de la tâche (05 §3.1) : ce qu'il reste à décider,
              ou ce qui l'a été — la réponse reste lisible sur la tâche. */}
          {decisionsLine ? (
            <p
              className={cn(
                "mt-1 text-[12.5px] font-medium",
                aDecider ? "text-relvo" : "text-gris",
              )}
            >
              {decisionsLine}
            </p>
          ) : null}
          {replyHref ? (
            <Link
              href={replyHref}
              onClick={(e) => e.stopPropagation()}
              className="mt-1.5 inline-flex h-9 items-center gap-1.5 rounded-(--rayon-pilule) bg-relvo-pale px-3.5 text-[12px] font-medium text-relvo active:opacity-80"
            >
              <ArrowBendUpLeft className="size-[14px]" />
              {aDecider ? "Décider et répondre" : "Répondre"}
            </Link>
          ) : null}
        </div>

        {/* Droite — colonne heure / date (~22 %). */}
        {meta !== "none" ? (
          <div className="flex w-[78px] flex-none flex-col items-end self-center text-right leading-tight">
            {/* Sans heure ni date, la colonne reste vide : un tiret dirait
                « donnée manquante ». */}
            {colEmpty ? null : (
              <>
                {dateLine ? (
                  <span
                    className={cn(
                      "chiffre text-[13px]",
                      late && meta === "mot"
                        ? "text-urgent"
                        : late
                          ? "text-urgent line-through decoration-2"
                          : "text-gris",
                    )}
                  >
                    {dateLine}
                  </span>
                ) : null}
                {timeLine ? (
                  <span
                    className={cn(
                      "chiffre text-[19px] leading-[22px]",
                      late
                        ? "text-urgent line-through decoration-2"
                        : "text-noir",
                    )}
                  >
                    {timeLine}
                  </span>
                ) : null}
              </>
            )}
          </div>
        ) : null}
      </div>

      {open ? (
        <TaskSheet
          open
          onOpenChange={setOpen}
          task={task}
          done={done}
          onToggle={toggle}
        />
      ) : null}
    </>
  );
}
