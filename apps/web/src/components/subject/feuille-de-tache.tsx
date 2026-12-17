"use client";

import { createContext, use, useCallback, useState } from "react";
import { usePathname } from "next/navigation";
import { TaskSheet } from "@/components/subject/task-sheet";
import type { TaskItemData } from "@/lib/task-item-data";

// L'HÔTE DE LA FEUILLE D'UNE TÂCHE (M38.3) — une seule feuille, posée
// au-dessus des listes, dans la coquille. Une ligne ne porte pas sa feuille :
// elle demande à l'ouvrir. C'est ce qui la garde ouverte quand la tâche QUITTE
// sa liste sous le doigt — on retire sa date depuis « Aujourd'hui », elle part
// dans « À faire », et la feuille reste, avec son bandeau « Annuler ».
//
// La case reste celle de la ligne : la feuille lui dit l'état voulu, la ligne
// l'enregistre (et tient ses compteurs). L'hôte garde sa propre copie de
// l'état coché, pour que la feuille le montre même si la ligne n'est plus là.

type Ligne = {
  /** L'état coché au moment d'ouvrir. */
  done: boolean;
  /** Marque la tâche faite, ou la remet à faire. */
  basculer: (faite: boolean) => void;
};

type Ouvrir = (task: TaskItemData, ligne: Ligne) => void;

const Contexte = createContext<Ouvrir>(() => {});

/** Ouvre la feuille d'une tâche. */
export const useFeuilleDeTache = () => use(Contexte);

export function FeuilleDeTacheHote({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [ouverte, setOuverte] = useState<
    (Ligne & { task: TaskItemData; chemin: string }) | null
  >(null);
  const ouvrir = useCallback<Ouvrir>(
    (task, ligne) => setOuverte({ task, ...ligne, chemin: pathname }),
    [pathname],
  );

  return (
    <Contexte value={ouvrir}>
      {children}
      {/* Elle ne suit pas d'un écran à l'autre : ouverte ici, elle se lit ici. */}
      {ouverte && ouverte.chemin === pathname ? (
        <TaskSheet
          key={ouverte.task.id}
          open
          onOpenChange={(v) => {
            if (!v) setOuverte(null);
          }}
          task={ouverte.task}
          done={ouverte.done}
          onToggle={() => {
            const faite = !ouverte.done;
            setOuverte({ ...ouverte, done: faite });
            ouverte.basculer(faite);
          }}
        />
      ) : null}
    </Contexte>
  );
}
