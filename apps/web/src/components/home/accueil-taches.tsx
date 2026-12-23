"use client";

import { useRef, useState } from "react";
import { CalendrierDuJour } from "@/components/home/calendrier-du-jour";
import {
  CasesDeTaches,
  HAUT_DES_PASTILLES,
  PastillesDeTaches,
} from "@/components/home/cases-de-taches";
import { ListeAFaire, ListeEnRetard } from "@/components/home/listes-de-taches";
import { PremiereBoite } from "@/components/home/premiere-boite";
import { useAjout } from "@/components/shared/bouton-ajouter";
import { NouvelleTache } from "@/components/subject/nouvelle-tache";
import { ProgressionDeLaSemaine } from "@/components/home/progression-de-la-semaine";
import { usePasseLeHaut, zoneDe } from "@/hooks/use-passe-le-haut";
import { type CaseDeTaches, compteursDesCases } from "@/lib/accueil";
import type { SemaineDeLAccueil } from "@/lib/bilan";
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
// Chaque case compte ce que sa liste montre (`compteursDesCases`). On ajoute
// une tâche par le « + » de l'en-tête (`BoutonAjouter`) : la liste ouverte y
// répond — au jour regardé, ou sans date. À la première ouverture — rien de relié,
// rien à faire —, une carte tient la place des listes (`PremiereBoite`). Sous
// les cases, la progression de la semaine ouvre le Bilan (M38.10) — absente
// tant qu'aucune messagerie n'est reliée.

export function AccueilTaches({
  tasksByDay,
  duJour,
  mois,
  du,
  au,
  todayKey,
  overdue,
  aFaire,
  premiere = false,
  semaine = null,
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
  /**
   * La première ouverture (`premiereOuverture`) : rien n'est relié, rien n'est
   * à faire — les cases restent, à zéro, et une carte tient la place des listes.
   */
  premiere?: boolean;
  /** La semaine en cours, comptée par le Bilan — rien sans messagerie reliée. */
  semaine?: SemaineDeLAccueil | null;
}) {
  const [ouverte, setOuverte] = useState<CaseDeTaches>("aujourdhui");
  // À la première ouverture aucune liste n'est là pour répondre au « + ».
  const [ajout, setAjout] = useState(false);
  useAjout(() => setAjout(true), premiere);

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

      <div className="px-5 pt-4" inert={reduit}>
        <div className="relative">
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
        {semaine ? <ProgressionDeLaSemaine semaine={semaine} /> : null}
      </div>

      {/* `overflow-anchor` : le mois qui se replie raccourcit la page ; le
          navigateur ne doit pas rattraper ce saut de lui-même. */}
      <div className="flex flex-col px-4 pt-2.5 [overflow-anchor:none]">
        {premiere ? <PremiereBoite /> : null}
        {premiere && ajout ? (
          <NouvelleTache open onOpenChange={setAjout} />
        ) : null}
        {!premiere && ouverte === "aujourdhui" ? (
          <CalendrierDuJour
            initialTasksByDay={tasksByDay}
            mois={mois}
            du={du}
            au={au}
            todayKey={todayKey}
            aFaire={aFaire.length}
          />
        ) : null}

        {!premiere && ouverte === "afaire" ? (
          <ListeAFaire
            taches={aFaire}
            todayKey={todayKey}
            parJour={tasksByDay}
          />
        ) : null}
        {!premiere && ouverte === "retard" ? (
          <ListeEnRetard taches={overdue} />
        ) : null}
      </div>
    </>
  );
}
