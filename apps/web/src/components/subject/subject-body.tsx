"use client";

import { useRef, useState } from "react";
import { EcranTransition } from "@/components/layout/ecran-transition";
import { FondMotifs, type Motif } from "@/components/shared/fond-motifs";
import { SegTabs } from "@/components/shared/seg-tabs";
import { RetourDeFiche } from "@/components/subject/fiche-entete";
import { usePasseLeHaut, zoneDe } from "@/hooks/use-passe-le-haut";
import { type OngletDeFiche, ongletsDeFiche } from "@/lib/sujet-fiche";
import { cn } from "@/lib/utils";

// LE CORPS DE LA FICHE D'UN SUJET (M40.3) — son en-tête, puis TROIS onglets
// soulignés : Tâches · Conversations · Documents. Le premier porte ce que
// Relvo en dit et les tâches : le sujet, c'est ce qu'il reste à faire, on n'a
// pas à changer d'onglet pour le voir. Les conversations sont une LISTE : une
// ligne ouvre la conversation dans son écran (`/conversations/[id]`), seule
// surface de lecture et de réponse. Le journal n'a pas d'onglet.
//
// LA FICHE DÉFILÉE (M40.9, planche `F-Defile`) : l'en-tête part avec la page ;
// quand les onglets arrivent en haut, une bande en verre s'y colle — le
// retour, l'intitulé sur une ligne, les autres actions, et les onglets dessous.
// Elle paraît là où les onglets passaient : rien ne saute.
//
// Le fond à motifs suit l'onglet ouvert. Le padding-bas réserve le dock et le
// débord du bouton Relvo.

/** La hauteur de l'en-tête réduit — ce que les onglets collés ont au-dessus d'eux. */
const HAUT_REDUIT = "calc(env(safe-area-inset-top) + 56px)";
/**
 * Ce qu'un volet occupe au moins, une fois la fiche défilée : la zone, moins
 * l'en-tête réduit et les onglets. Un onglet court ouvert depuis la bande
 * tient alors sous elle, au lieu de faire remonter la page d'un coup.
 */
const VOLET_TENU = `calc(100% - ${HAUT_REDUIT} - 46px + 2px)`;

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

  // Les onglets arrivent sous l'en-tête réduit : la bande se colle.
  const repere = useRef<HTMLDivElement | null>(null);
  const reduit = usePasseLeHaut(repere);
  // La page a quitté son haut : ses volets gardent leur place jusqu'à ce
  // qu'elle y revienne.
  const haut = useRef<HTMLDivElement | null>(null);
  const aDefile = usePasseLeHaut(haut);

  /** Ouvrir un onglet ; depuis la bande, son volet commence juste sous elle. */
  function ouvrir(v: SubjectTab) {
    const zone = zoneDe(repere.current);
    if (reduit && zone && repere.current) {
      zone.scrollTop +=
        repere.current.getBoundingClientRect().top -
        zone.getBoundingClientRect().top +
        1;
    }
    setTab(v);
  }

  const rangee = (className: string) => (
    <SegTabs
      etale
      libelle="Contenu du sujet"
      className={className}
      value={tab}
      onValueChange={(v) => ouvrir(v as SubjectTab)}
      options={onglets.map((o) => ({
        value: o.cle,
        label: o.mot,
        count: o.compte,
        dot: o.cle === "conversations" && conversationsHasNew,
      }))}
    />
  );

  return (
    <EcranTransition>
      {/* Le fond de la fiche suit l'onglet ouvert ; la zone de défilement
          passe devant (`relative`). */}
      <FondMotifs motif={MOTIF_DE_L_ONGLET[tab]}>
        <main className="entre-ecran relative min-h-0 flex-1 overflow-y-auto pb-[calc(92px+env(safe-area-inset-bottom))]">
          <div ref={haut} aria-hidden />
          {/* Sans hauteur : collée en haut dès que les onglets y arrivent,
              la bande passe par-dessus la page sans rien déplacer. */}
          <div className="sticky top-0 z-20 h-0">
            {reduit ? (
              <div className="verre absolute inset-x-0 top-0 border-x-0 border-t-0">
                <div
                  className="flex items-center gap-2.5 px-4 pb-0.5"
                  style={{
                    paddingTop: "calc(env(safe-area-inset-top) + 10px)",
                  }}
                >
                  <RetourDeFiche href={retour} />
                  {/* L'intitulé de la page, tant que celui de l'en-tête est
                      sorti : un seul se lit à la fois. */}
                  <h1 className="min-w-0 flex-1 truncate text-[17px] font-extrabold text-encre">
                    {titre}
                  </h1>
                  {/* Seul dans sa place : ce qui arrive du serveur ne se
                      range pas parmi plusieurs enfants (une clé lui serait
                      réclamée, en développement). */}
                  <div className="flex-none">{menu}</div>
                </div>
                {rangee("mx-5 border-transparent")}
              </div>
            ) : null}
          </div>

          {/* Sous la bande, l'en-tête et ses onglets ne se voient plus : le
              verre laisserait lire « Urgent » derrière l'intitulé. */}
          <div className={cn(reduit && "invisible")} inert={reduit}>
            {header}
          </div>
          <div
            className={cn("relative mx-5 mt-3", reduit && "invisible")}
            inert={reduit}
          >
            {rangee("")}
            {/* Le repère : il sort par le haut quand les onglets arrivent
                sous l'en-tête réduit. */}
            <div
              ref={repere}
              aria-hidden
              className="absolute inset-x-0"
              style={{ top: `calc(-1 * ${HAUT_REDUIT})` }}
            />
          </div>
          <div
            className="px-4 pt-3.5 text-[14px]"
            style={aDefile ? { minHeight: VOLET_TENU } : undefined}
          >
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
