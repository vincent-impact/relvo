"use client";

import { useState } from "react";
import { CalendrierDuJour } from "@/components/home/calendrier-du-jour";
import { CasesDeTaches } from "@/components/home/cases-de-taches";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { ListeVide } from "@/components/shared/liste-vide";
import { NouvelleTache } from "@/components/subject/nouvelle-tache";
import { ListeDeTaches, TaskItem } from "@/components/subject/task-item";
import { type CaseDeTaches, compteursDesCases } from "@/lib/accueil";
import type { TaskItemData } from "@/lib/task-item-data";

// L'ACCUEIL, CE QU'IL Y A À FAIRE (M38.5, invariant n° 43) — trois cases
// chiffrées qui agissent comme des onglets, et UNE SEULE liste à la fois, lue
// partout de la même façon (`TaskItem`) :
//  - Aujourd'hui : le calendrier — une semaine ou un mois — et les tâches du
//                  jour choisi. Un rendez-vous s'y lit à son heure.
//  - À faire     : les tâches ouvertes SANS DATE, les plus récentes d'abord ;
//                  poser une date fait sortir la tâche de la liste.
//  - En retard   : les tâches dont la date est passée, de la plus récente à la
//                  plus ancienne.
// Chaque case compte ce que sa liste montre (`compteursDesCases`). « Ajouter
// une tâche » est la première ligne des deux listes où l'on pose une tâche.

/** Ce que « À faire » montre d'abord ; le reste se déplie. */
const A_FAIRE_VISIBLES = 30;

export function AccueilTaches({
  tasksByDay,
  duJour,
  mois,
  du,
  au,
  todayKey,
  overdue,
  aFaire,
}: {
  /** Les tâches datées de ce que le serveur a chargé : un mois et ses abords. */
  tasksByDay: Record<string, TaskItemData[]>;
  /** Celles d'aujourd'hui, même quand on regarde un autre mois. */
  duJour: TaskItemData[];
  mois: string;
  du: string;
  au: string;
  todayKey: string;
  overdue: TaskItemData[];
  aFaire: TaskItemData[];
}) {
  const [ouverte, setOuverte] = useState<CaseDeTaches>("aujourdhui");
  const [toutes, setToutes] = useState(false);
  const [ajout, setAjout] = useState(false);
  const visibles = toutes ? aFaire : aFaire.slice(0, A_FAIRE_VISIBLES);
  const autres = aFaire.length - visibles.length;

  const compteurs = compteursDesCases({
    duJour,
    aFaire,
    enRetard: overdue,
  });

  return (
    <>
      <div className="px-5 pt-4">
        <CasesDeTaches
          ouverte={ouverte}
          onOuvrir={setOuverte}
          compteurs={compteurs}
        />
      </div>

      {/* `overflow-anchor` : le mois qui se replie raccourcit la page ; le
          navigateur ne doit pas rattraper ce saut de lui-même. */}
      <div className="flex flex-col px-4 pt-2.5 [overflow-anchor:none]">
        {ouverte === "aujourdhui" ? (
          <CalendrierDuJour
            initialTasksByDay={tasksByDay}
            mois={mois}
            du={du}
            au={au}
            todayKey={todayKey}
            aFaire={aFaire.length}
          />
        ) : null}

        {ouverte === "afaire" ? (
          <>
            <LigneAjouter onClick={() => setAjout(true)} className="mb-1.5">
              Ajouter une tâche
            </LigneAjouter>
            {aFaire.length === 0 ? (
              <ListeVide
                titre="Rien à faire sans date."
                detail="Les tâches que Relvo relève dans vos messages arrivent ici."
              />
            ) : (
              <ListeDeTaches>
                {visibles.map((t) => (
                  <TaskItem key={t.id} task={t} flat />
                ))}
                {autres > 0 ? (
                  <button
                    type="button"
                    onClick={() => setToutes(true)}
                    className="min-h-11 px-3.5 text-left text-[13px] font-bold text-relvo-texte active:opacity-70"
                  >
                    {autres} autre{autres > 1 ? "s" : ""} tâche
                    {autres > 1 ? "s" : ""}…
                  </button>
                ) : null}
              </ListeDeTaches>
            )}
            {ajout ? <NouvelleTache open onOpenChange={setAjout} /> : null}
          </>
        ) : null}

        {ouverte === "retard" ? (
          overdue.length === 0 ? (
            <ListeVide titre="Aucune tâche en retard." />
          ) : (
            <ListeDeTaches>
              {overdue.map((t) => (
                <TaskItem key={t.id} task={t} flat />
              ))}
            </ListeDeTaches>
          )
        ) : null}
      </div>
    </>
  );
}
