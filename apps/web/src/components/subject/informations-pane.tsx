"use client";

import { AddTask } from "@/components/subject/add-task";
import { ResolutionBanner } from "@/components/subject/resolution-banner";
import { ListeDeTaches, TaskItem } from "@/components/subject/task-item";
import type { TaskItemData } from "@/lib/task-item-data";
import { partFaite } from "@/lib/sujet-ligne";
import { cn } from "@/lib/utils";

// LE PREMIER ONGLET DE LA FICHE D'UN SUJET : « Tâches ». Dans l'ordre :
//   1. sa FIN, s'il est terminé ou à la corbeille (`fiche-fin`) ;
//   2. son TEXTE — un seul (`fiche-texte`) : ce que Relvo en dit, ou ce que
//      l'utilisateur a écrit à la place. Rien d'autre ne résume le sujet ;
//   3. ce que Relvo signale : un sujet proche, une fin à proposer ;
//   4. les TÂCHES : leur avancée en tête, « Ajouter une tâche » en première
//      ligne, puis les tâches, la plus récente en tête — ce sont elles qui
//      disent la suite, et chacune dit son contact.
// La fiche ne porte aucune autre action de statut : terminer, jeter, supprimer
// vivent dans les gestes de la page Sujets.

export function InformationsPane({
  subjectId,
  texte,
  tasks,
  resolutionSuggested = false,
  proche = null,
  fin = null,
}: {
  subjectId: string;
  /** Le texte du sujet (`FicheTexte`). */
  texte: React.ReactNode;
  /** Les tâches du sujet, la plus récente en tête. */
  tasks: TaskItemData[];
  /** Relvo pense que le sujet est réglé → bandeau de résolution. */
  resolutionSuggested?: boolean;
  /** « Proche de » un autre sujet (M32.13) — la ligne et ses deux gestes. */
  proche?: React.ReactNode;
  /** Sa fin, en tête, quand il est terminé ou à la corbeille (M40.5). */
  fin?: React.ReactNode;
}) {
  const taskTotal = tasks.length;
  const taskDone = tasks.filter((t) => t.status === "done").length;

  return (
    <div className="space-y-4 pb-2">
      {fin}
      {texte}

      {/* Deux sujets proches : fusionner, ou dire que ce n'est pas lié. */}
      {proche}

      {/* Ce que Relvo conclut — RARE, donc fort (cf. ResolutionBanner). */}
      {resolutionSuggested ? <ResolutionBanner subjectId={subjectId} /> : null}

      {/* Tâches — sur la page principale : le sujet, c'est ce qu'il reste
          à faire. Leur avancée en tête, l'ajout en première ligne. */}
      <section>
        <div className="flex items-center gap-2.5 px-1 pb-2">
          <h2 className="text-[13px] leading-[18px] font-extrabold text-secondaire">
            Tâches
          </h2>
          <span
            role="img"
            aria-label={`${taskDone} tâche${taskDone > 1 ? "s" : ""} faite${taskDone > 1 ? "s" : ""} sur ${taskTotal}`}
            className="h-[5px] flex-1 rounded-full bg-relvo/18"
          >
            <span
              className={cn(
                "block h-[5px] rounded-full",
                // Tout est fait : la barre passe au vert, comme sur sa ligne.
                taskTotal > 0 && taskDone >= taskTotal ? "bg-fait" : "bg-relvo",
              )}
              style={{ width: `${partFaite(taskDone, taskTotal)}%` }}
            />
          </span>
          <span className="chiffre text-[12px] font-extrabold text-encre">
            {taskDone}/{taskTotal}
          </span>
        </div>
        {/* Un sujet fini ne reçoit plus de tâche : on le remet d'abord en cours. */}
        {fin ? null : <AddTask subjectId={subjectId} />}
        <ListeDeTaches>
          {tasks.map((t) => (
            <TaskItem key={t.id} task={t} dansSonSujet />
          ))}
        </ListeDeTaches>
      </section>
    </div>
  );
}
