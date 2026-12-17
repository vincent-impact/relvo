"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { SKY_BTN } from "@/components/layout/relvo-header";
import { NouvelleTache } from "@/components/subject/nouvelle-tache";
import { useSelectedDay } from "@/components/calendrier/selected-day";

// Bouton « + » posé sur le ciel du Calendrier → ouvre « Nouvelle tâche », sans
// sujet (une tâche peut ne pas en avoir). La date proposée est le jour
// sélectionné dans le rail de la semaine, s'il y en a un.

export function CreateTaskButton() {
  const [open, setOpen] = useState(false);
  const day = useSelectedDay();
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Nouvelle tâche"
        className={SKY_BTN}
      >
        <Plus className="size-[18px]" strokeWidth={2.4} />
      </button>

      {open ? (
        <NouvelleTache open onOpenChange={setOpen} initial={{ date: day }} />
      ) : null}
    </>
  );
}
