"use client";

import { useState } from "react";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { NouvelleTache } from "@/components/subject/nouvelle-tache";

// Ajout de tâche (onglet Tâches de la fiche Sujet) — « + Ajouter une tâche »
// ouvre « Nouvelle tâche » sur le sujet de la fiche : la tâche en prend
// l'activité. Le sujet reste modifiable dans la feuille, comme partout.
// Il s'aligne sur la gouttière de la section qui le porte (pas de marge propre).

export function AddTask({ subjectId }: { subjectId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <LigneAjouter onClick={() => setOpen(true)} className="mb-1.5">
        Ajouter une tâche
      </LigneAjouter>

      {open ? (
        <NouvelleTache open onOpenChange={setOpen} initial={{ subjectId }} />
      ) : null}
    </>
  );
}
