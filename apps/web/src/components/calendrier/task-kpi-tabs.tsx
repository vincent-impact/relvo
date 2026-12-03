"use client";

import { IndicatorTabs } from "@/components/shared/indicator-tabs";

// Les indicateurs du Calendrier — trois lentilles sur les tâches, chacune
// affichant son compteur ET agissant comme onglet :
//   • Aujourd'hui → les tâches du jour ; un rendez-vous s'y lit à son heure
//   • À faire     → toutes les tâches ouvertes SANS DATE (M33.2, M33.3)
//   • En retard   → nombre de tâches en retard, en ROUGE dès qu'il est > 0,
//                   actif ou non : le retard se voit toujours.
// La carte et son cerclage viennent d'IndicatorTabs.

export type TaskTab = "agenda" | "afaire" | "retard";

export function TaskKpiTabs({
  active,
  onChange,
  counts,
}: {
  active: TaskTab;
  onChange: (tab: TaskTab) => void;
  counts: Record<TaskTab, number>;
}) {
  return (
    <IndicatorTabs<TaskTab>
      value={active}
      onChange={onChange}
      tabs={[
        { key: "agenda", label: "aujourd'hui", count: counts.agenda },
        { key: "afaire", label: "à faire", count: counts.afaire },
        {
          key: "retard",
          label: "en retard",
          count: counts.retard,
          tone: "urgent",
        },
      ]}
    />
  );
}
