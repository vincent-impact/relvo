"use client";

import { EcranTransition } from "@/components/layout/ecran-transition";
import { FondMotifs, type Motif } from "@/components/shared/fond-motifs";
import { useState } from "react";
import { ChatsCircle, FileText, ListChecks } from "@/components/shared/picto";
import { SegTabs, type SegTabOption } from "@/components/shared/seg-tabs";

// Orchestrateur de la fiche Sujet (corps interactif). TROIS onglets :
// Informations · Conversations · Documents. La page principale porte le
// dossier, le résumé ET LES TÂCHES : le sujet, c'est ce qu'il reste à faire,
// on n'a pas à changer d'onglet pour le voir.
// L'icône de l'onglet principal est une liste cochée, pas un « i » : ce qu'on y
// trouve, c'est la fiche et ce qu'il reste à faire, et son compteur compte les
// tâches ouvertes.
// Les conversations sont une simple LISTE (plus de fil embarqué ni de composer
// ici) : on clique une ligne pour ouvrir la conversation dans son écran dédié
// (`/conversations/[id]`), seule surface d'affichage. On répond LÀ-BAS.
//
// Le padding-bas réserve la barre d'onglets (le dock du layout) et le débord
// du bouton Relvo.
//
// ⚠️ AUCUN dock d'ACTION ici (2026-09-07, retour bêta). Valider / Fermer /
// Remettre / Supprimer se font TOUS au swipe sur la page Sujets : les boutons de
// la fiche doublonnaient ces gestes et, affichés en grand sous le contenu,
// déroutaient plus qu'ils ne servaient.
// La seule exception est le BANDEAU DE RÉSOLUTION (cf. ResolutionBanner) : il
// n'est pas un dock — il n'apparaît que quand Relvo a proposé la clôture, et il
// évite l'aller-retour qui consistait à revenir sur la liste pour swiper un
// sujet qu'on vient de lire. Un dock est permanent ; celui-là est rare.

export type SubjectTab = "informations" | "conversations" | "documents";

const MOTIF_DE_L_ONGLET: Record<SubjectTab, Motif> = {
  informations: "taches",
  conversations: "conversations",
  documents: "documents",
};

export function SubjectBody({
  header,
  defaultTab = "informations",
  tasksCount,
  conversationsCount,
  conversationsHasNew,
  informationsPane,
  conversationsPane,
  documentsPane,
  documentsCount,
}: {
  header: React.ReactNode;
  defaultTab?: SubjectTab;
  /** Tâches ouvertes — compteur de l'onglet principal. */
  tasksCount: number;
  /** Nombre total de conversations (compteur neutre, homogène aux autres onglets). */
  conversationsCount: number;
  /** Au moins un fil a du non-lu → point rouge sur l'icône. */
  conversationsHasNew: boolean;
  informationsPane: React.ReactNode;
  conversationsPane: React.ReactNode;
  documentsPane: React.ReactNode;
  documentsCount: number;
}) {
  const [tab, setTab] = useState<SubjectTab>(defaultTab);

  const options: SegTabOption[] = [
    {
      value: "informations",
      label: "Tâches",
      icon: ListChecks,
      count: tasksCount,
    },
    {
      value: "conversations",
      label: "Conversations",
      icon: ChatsCircle,
      count: conversationsCount,
      // Point rouge = du non-lu quelque part ; le compteur reste neutre.
      dot: conversationsHasNew,
    },
    {
      value: "documents",
      label: "Documents",
      icon: FileText,
      count: documentsCount,
    },
  ];

  return (
    <>
      <EcranTransition>
        {/* Le fond de la fiche suit l'onglet ouvert ; la zone de défilement
            passe devant (`relative`). */}
        <FondMotifs motif={MOTIF_DE_L_ONGLET[tab]}>
          <main className="entre-ecran relative min-h-0 flex-1 overflow-y-auto pb-[calc(92px+env(safe-area-inset-bottom))]">
            {header}
            <SegTabs
              options={options}
              value={tab}
              onValueChange={(v) => setTab(v as SubjectTab)}
              overlap
              iconOnly
            />

            {tab === "informations" ? informationsPane : null}
            {tab === "conversations" ? conversationsPane : null}
            {tab === "documents" ? documentsPane : null}
          </main>
        </FondMotifs>
      </EcranTransition>
    </>
  );
}
