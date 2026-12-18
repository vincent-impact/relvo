"use client";

import { useState } from "react";
import { EcranTransition } from "@/components/layout/ecran-transition";
import { FondMotifs, type Motif } from "@/components/shared/fond-motifs";
import { SegTabs } from "@/components/shared/seg-tabs";
import { type OngletDeFiche, ongletsDeFiche } from "@/lib/sujet-fiche";

// LE CORPS DE LA FICHE D'UN SUJET (M40.3) — son en-tête, puis TROIS onglets
// soulignés : Tâches · Conversations · Documents. Le premier porte ce que
// Relvo en dit et les tâches : le sujet, c'est ce qu'il reste à faire, on n'a
// pas à changer d'onglet pour le voir. Les conversations sont une LISTE : une
// ligne ouvre la conversation dans son écran (`/conversations/[id]`), seule
// surface de lecture et de réponse. Le journal n'a pas d'onglet.
//
// Le fond à motifs suit l'onglet ouvert. Le padding-bas réserve le dock et le
// débord du bouton Relvo.

export type SubjectTab = OngletDeFiche;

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
  /** Tâches ouvertes — le compte du premier onglet. */
  tasksCount: number;
  conversationsCount: number;
  /** Au moins une conversation a du non-lu : un point rouge sur son onglet. */
  conversationsHasNew: boolean;
  informationsPane: React.ReactNode;
  conversationsPane: React.ReactNode;
  documentsPane: React.ReactNode;
  documentsCount: number;
}) {
  const [tab, setTab] = useState<SubjectTab>(defaultTab);

  const volets: Record<SubjectTab, React.ReactNode> = {
    informations: informationsPane,
    conversations: conversationsPane,
    documents: documentsPane,
  };
  const onglets = ongletsDeFiche({
    tachesOuvertes: tasksCount,
    conversations: conversationsCount,
    documents: documentsCount,
  });

  return (
    <EcranTransition>
      {/* Le fond de la fiche suit l'onglet ouvert ; la zone de défilement
          passe devant (`relative`). */}
      <FondMotifs motif={MOTIF_DE_L_ONGLET[tab]}>
        <main className="entre-ecran relative min-h-0 flex-1 overflow-y-auto pb-[calc(92px+env(safe-area-inset-bottom))]">
          {header}
          <SegTabs
            etale
            libelle="Contenu du sujet"
            className="mx-5 mt-3"
            value={tab}
            onValueChange={(v) => setTab(v as SubjectTab)}
            options={onglets.map((o) => ({
              value: o.cle,
              label: o.mot,
              count: o.compte,
              dot: o.cle === "conversations" && conversationsHasNew,
            }))}
          />
          <div className="px-4 pt-3.5 text-[14px]">
            {/* UN seul enfant, jamais trois places dont deux vides : un
                volet arrive du serveur, et React, en développement, réclame
                une clé à ce qui se charge encore parmi plusieurs enfants. */}
            {volets[tab]}
          </div>
        </main>
      </FondMotifs>
    </EcranTransition>
  );
}
