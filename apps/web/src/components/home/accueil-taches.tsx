"use client";

import { useRef, useState } from "react";
import { CalendrierDuJour } from "@/components/home/calendrier-du-jour";
import {
  CasesDeTaches,
  HAUT_DES_PASTILLES,
  PastillesDeTaches,
} from "@/components/home/cases-de-taches";
import { ListeAFaire, ListeEnRetard } from "@/components/home/listes-de-taches";
import { usePasseLeHaut, zoneDe } from "@/hooks/use-passe-le-haut";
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
// une tâche » est la première ligne des deux listes où l'on pose une tâche
// (`CalendrierDuJour`, `ListeAFaire`).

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

  const compteurs = compteursDesCases({
    duJour,
    aFaire,
    enRetard: overdue,
  });

  // Les cases sortent par le haut : elles se réduisent en pastilles collées.
  const repere = useRef<HTMLDivElement | null>(null);
  const reduit = usePasseLeHaut(repere);

  /** Ouvrir une liste ; depuis les pastilles, elle commence juste sous elles. */
  function ouvrir(c: CaseDeTaches) {
    const zone = zoneDe(repere.current);
    if (reduit && zone && repere.current) {
      zone.scrollTop +=
        repere.current.getBoundingClientRect().top -
        zone.getBoundingClientRect().top +
        1;
    }
    setOuverte(c);
  }

  return (
    <>
      {/* Sans hauteur : collé en haut dès que la page défile, il porte la
          bande des pastilles par-dessus la liste, sans rien déplacer. */}
      <div className="sticky top-0 z-20 h-0">
        {reduit ? (
          <div className="absolute inset-x-0 top-0">
            <PastillesDeTaches
              ouverte={ouverte}
              onOuvrir={ouvrir}
              compteurs={compteurs}
            />
          </div>
        ) : null}
      </div>

      <div className="relative px-5 pt-4" inert={reduit}>
        <CasesDeTaches
          ouverte={ouverte}
          onOuvrir={ouvrir}
          compteurs={compteurs}
        />
        {/* Le repère : il sort par le haut quand le bas des cases arrive
            sous la bande des pastilles. */}
        <div
          ref={repere}
          aria-hidden
          className="absolute inset-x-0"
          style={{ bottom: HAUT_DES_PASTILLES }}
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
          <ListeAFaire
            taches={aFaire}
            todayKey={todayKey}
            parJour={tasksByDay}
          />
        ) : null}
        {ouverte === "retard" ? <ListeEnRetard taches={overdue} /> : null}
      </div>
    </>
  );
}
