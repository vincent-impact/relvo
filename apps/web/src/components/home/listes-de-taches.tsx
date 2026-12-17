"use client";

import { useState } from "react";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { ListeVide } from "@/components/shared/liste-vide";
import { NouvelleTache } from "@/components/subject/nouvelle-tache";
import { ListeDeTaches, TaskItem } from "@/components/subject/task-item";
import { motDesAutres, repliDe } from "@/lib/accueil";
import type { TaskItemData } from "@/lib/task-item-data";

// « À FAIRE » ET « EN RETARD » (M38.7 ; planches `V-AFaire`, `V-AFaire-Vide`,
// `V-AFaire-Beaucoup`, `V-Retard`, `V-Retard-Vide`). Deux listes de l'accueil,
// les mêmes lignes que partout :
//  - À faire   : les tâches ouvertes SANS DATE, les plus récentes d'abord ;
//                « Ajouter une tâche » en première ligne. Une tâche sans date
//                est toujours visible ici — nulle part elle ne se perd.
//  - En retard : celles dont la date est passée, de la plus récente à la plus
//                ancienne ; on n'y ajoute rien.
// Une longue liste montre ses premières tâches, puis « N autres tâches… ».

/** Ce qu'une liste dit d'elle-même, au-dessus de sa première ligne. */
function SousTitre({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-1 pb-2.5 text-[12px] leading-[18px] text-secondaire">
      {children}
    </p>
  );
}

/** Les tâches d'une liste, repliées au-delà des premières. */
function Taches({ taches }: { taches: TaskItemData[] }) {
  const [toutes, setToutes] = useState(false);
  const { visibles, autres } = repliDe(taches, toutes);
  return (
    <>
      <ListeDeTaches>
        {visibles.map((t) => (
          <TaskItem key={t.id} task={t} flat />
        ))}
      </ListeDeTaches>
      {autres > 0 ? (
        <button
          type="button"
          onClick={() => setToutes(true)}
          className="mt-1.5 ml-[46px] h-11 self-start text-left text-[14px] font-bold text-relvo-texte active:opacity-70"
        >
          {motDesAutres(autres)}
        </button>
      ) : null}
    </>
  );
}

export function ListeAFaire({ taches }: { taches: TaskItemData[] }) {
  const [ajout, setAjout] = useState(false);
  return (
    <>
      <SousTitre>Sans date, les plus récentes d’abord</SousTitre>
      <LigneAjouter onClick={() => setAjout(true)} className="mb-1.5">
        Ajouter une tâche
      </LigneAjouter>
      {taches.length === 0 ? (
        <ListeVide
          titre="Rien à faire sans date."
          detail="Les tâches que Relvo relève dans vos messages arrivent ici."
        />
      ) : (
        <Taches taches={taches} />
      )}
      {ajout ? <NouvelleTache open onOpenChange={setAjout} /> : null}
    </>
  );
}

export function ListeEnRetard({ taches }: { taches: TaskItemData[] }) {
  if (taches.length === 0) {
    return <ListeVide titre="Aucune tâche en retard." />;
  }
  return (
    <>
      <SousTitre>De la plus récente à la plus ancienne</SousTitre>
      <Taches taches={taches} />
    </>
  );
}
