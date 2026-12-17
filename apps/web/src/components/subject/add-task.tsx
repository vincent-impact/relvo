"use client";

import { useState } from "react";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { TaskModal } from "@/components/subject/task-modal";

// Ajout de tâche (onglet Tâches de la fiche Sujet) — « + Ajouter une tâche »
// ouvre la MODALE PARTAGÉE (task-modal) en mode création, sujet pré-rempli sur la
// fiche courante (réassignable/détachable depuis la modale comme partout).
// Il s'aligne sur la gouttière de la section qui le porte (pas de marge propre).

export function AddTask({
  subjectId,
  subjectTitle,
  subjectFolderSlug,
}: {
  subjectId: string;
  subjectTitle: string;
  subjectFolderSlug?: string | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <LigneAjouter onClick={() => setOpen(true)} className="mt-2">
        Ajouter une tâche
      </LigneAjouter>

      {open ? (
        <TaskModal
          open
          onOpenChange={setOpen}
          mode="create"
          initial={{ subjectId, subjectTitle, subjectFolderSlug }}
        />
      ) : null}
    </>
  );
}
