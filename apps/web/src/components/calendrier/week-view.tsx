"use client";

import { useState } from "react";
import { AgendaWeek } from "@/components/calendrier/agenda-week";
import {
  TaskKpiTabs,
  type TaskTab,
} from "@/components/calendrier/task-kpi-tabs";
import { TaskItem, type TaskItemData } from "@/components/subject/task-item";
import { ListPanel } from "@/components/shared/list-panel";

// La vue SEMAINE du Calendrier (ex-accueil « plan d'action ») — UNE SEULE barre
// qui fusionne la carte KPI et la barre de tri : trois menus chiffrés qui
// agissent comme onglets, lus de la même façon (TaskItem) :
//  - Aujourd'hui : semainier SLIDABLE (passé / futur) + tâches du jour, drag&drop.
//                  Un rendez-vous du jour s'y lit à son heure.
//  - À faire     : toutes les tâches ouvertes SANS DATE, les plus récentes en
//                  tête (M33.3) ; poser une date fait sortir la tâche de la liste.
//  - En retard   : toutes les tâches en retard, de la plus récente à la plus
//                  ancienne (à plat, avec leur date d'échéance).
// Chaque ligne porte le TITRE du sujet en clair (impératif produit).

/** Ce que « À faire » montre d'abord ; le reste se déplie. */
const A_FAIRE_VISIBLES = 30;

export function WeekView({
  tasksByDay,
  rangeStartKey,
  rangeDays,
  todayKey,
  overdue,
  aFaire,
}: {
  tasksByDay: Record<string, TaskItemData[]>;
  rangeStartKey: string;
  rangeDays: number;
  todayKey: string;
  overdue: TaskItemData[];
  aFaire: TaskItemData[];
}) {
  const [tab, setTab] = useState<TaskTab>("agenda");
  const [toutes, setToutes] = useState(false);
  const visibles = toutes ? aFaire : aFaire.slice(0, A_FAIRE_VISIBLES);
  const autres = aFaire.length - visibles.length;

  // Chaque lentille compte ce que sa liste montre — rien d'autre : « 6 »
  // au-dessus de dix lignes faisait douter de l'application.
  const counts: Record<TaskTab, number> = {
    agenda: (tasksByDay[todayKey] ?? []).filter((t) => t.status !== "done")
      .length,
    afaire: aFaire.length,
    retard: overdue.length,
  };

  return (
    <>
      <TaskKpiTabs active={tab} onChange={setTab} counts={counts} />

      {/* Espace sous la barre pour laisser respirer l'interface. */}
      <div className="pt-4" />

      {tab === "agenda" ? (
        <AgendaWeek
          initialTasksByDay={tasksByDay}
          rangeStartKey={rangeStartKey}
          rangeDays={rangeDays}
          todayKey={todayKey}
        />
      ) : null}

      {tab === "afaire" ? (
        aFaire.length === 0 ? (
          <Empty>Rien à faire sans date.</Empty>
        ) : (
          <ListPanel className="mt-4">
            {visibles.map((t) => (
              <TaskItem key={t.id} task={t} flat />
            ))}
            {autres > 0 ? (
              <button
                type="button"
                onClick={() => setToutes(true)}
                className="w-full px-3.5 py-3 text-left text-[13px] font-medium text-relvo active:bg-(--fond-puce)"
              >
                {autres} autre{autres > 1 ? "s" : ""} tâche
                {autres > 1 ? "s" : ""}…
              </button>
            ) : null}
          </ListPanel>
        )
      ) : null}

      {tab === "retard" ? (
        overdue.length === 0 ? (
          <Empty>Aucune tâche en retard.</Empty>
        ) : (
          <ListPanel className="mt-4">
            {overdue.map((t) => (
              <TaskItem key={t.id} task={t} flat meta="date" />
            ))}
          </ListPanel>
        )
      ) : null}
    </>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-[22px] py-10 text-center text-[14px] font-light text-gris">
      {children}
    </p>
  );
}
