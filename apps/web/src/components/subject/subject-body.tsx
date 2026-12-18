"use client";

import { useRef, useState } from "react";
import {
  FicheDefilante,
  type SousLaBande,
} from "@/components/layout/fiche-defilante";
import { type Motif } from "@/components/shared/fond-motifs";
import { SegTabs } from "@/components/shared/seg-tabs";
import { RetourDeFiche } from "@/components/subject/fiche-entete";
import { type OngletDeFiche, ongletsDeFiche } from "@/lib/sujet-fiche";

// LE CORPS DE LA FICHE D'UN SUJET (M40.3) — son en-tête, puis TROIS onglets
// soulignés : Tâches · Conversations · Documents. Le premier porte ce que
// Relvo en dit et les tâches : le sujet, c'est ce qu'il reste à faire, on n'a
// pas à changer d'onglet pour le voir. Les conversations sont une LISTE : une
// ligne ouvre la conversation dans son écran (`/conversations/[id]`), seule
// surface de lecture et de réponse. Le journal n'a pas d'onglet.
//
// LA FICHE DÉFILÉE (M40.9, planche `F-Defile`) : l'en-tête part avec la page ;
// quand les onglets arrivent en haut, une bande en verre s'y colle — le
// retour, l'intitulé sur une ligne, les autres actions, et les onglets dessous
// (`layout/fiche-defilante.tsx`, partagé avec la page d'une conversation).
//
// Le fond à motifs suit l'onglet ouvert. Le bas réserve le dock et le débord
// du bouton Relvo.

export type SubjectTab = OngletDeFiche;

const MOTIF_DE_L_ONGLET: Record<SubjectTab, Motif> = {
  informations: "taches",
  conversations: "conversations",
  documents: "documents",
};

export function SubjectBody({
  header,
  retour,
  titre,
  menu,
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
  /** Ce que l'en-tête réduit reprend : où la flèche ramène, l'intitulé, le menu. */
  retour: string;
  titre: string;
  menu: React.ReactNode;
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

  // Ouvrir un onglet depuis la bande : son volet commence juste sous elle.
  const sousLaBandeRef = useRef<SousLaBande | null>(null);
  const rangee = (className: string) => (
    <SegTabs
      etale
      libelle="Contenu du sujet"
      className={className}
      value={tab}
      onValueChange={(v) => {
        sousLaBandeRef.current?.();
        setTab(v as SubjectTab);
      }}
      options={onglets.map((o) => ({
        value: o.cle,
        label: o.mot,
        count: o.compte,
        dot: o.cle === "conversations" && conversationsHasNew,
      }))}
    />
  );

  return (
    <FicheDefilante
      sousLaBandeRef={sousLaBandeRef}
      motif={MOTIF_DE_L_ONGLET[tab]}
      entete={header}
      reduit={
        <>
          <RetourDeFiche href={retour} />
          {/* L'intitulé de la page, tant que celui de l'en-tête est sorti :
              un seul se lit à la fois. */}
          <h1 className="min-w-0 flex-1 truncate text-[17px] font-extrabold text-encre">
            {titre}
          </h1>
          {/* Seul dans sa place : ce qui arrive du serveur ne se range pas
              parmi plusieurs enfants (une clé lui serait réclamée, en
              développement). */}
          <div className="flex-none">{menu}</div>
        </>
      }
      rangee={rangee}
    >
      {/* UN seul enfant, jamais trois places dont deux vides : un volet arrive
          du serveur, et React, en développement, réclame une clé à ce qui se
          charge encore parmi plusieurs enfants. */}
      {volets[tab]}
    </FicheDefilante>
  );
}
