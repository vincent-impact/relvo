"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";
import { EcranTransition } from "@/components/layout/ecran-transition";
import { FondMotifs, type Motif } from "@/components/shared/fond-motifs";
import { usePasseLeHaut, zoneDe } from "@/hooks/use-passe-le-haut";
import { cn } from "@/lib/utils";

// L'ÉCRAN À ONGLETS QUI DÉFILE (M40.9, M42.1 ; planches `F-Defile`,
// `P-Decision`) — la fiche d'un sujet et la page d'une conversation : un
// en-tête posé sur le fond, des onglets, un volet. L'en-tête part avec la
// page ; quand les onglets arrivent en haut, une bande en verre s'y colle — ce
// que l'écran garde de son en-tête, et les onglets dessous. Elle paraît là où
// les onglets passaient : rien ne saute.
//
// Le fond à motifs suit l'onglet ouvert. Chaque écran dit ce qu'il met dans la
// bande, ses onglets, et ce que le bas de l'écran réserve — le dock, ou la zone
// de réponse.

/** La hauteur de l'en-tête réduit — ce que les onglets collés ont au-dessus d'eux. */
export const HAUT_REDUIT = "calc(env(safe-area-inset-top) + 56px)";
/**
 * Ce qu'un volet occupe au moins, une fois la page défilée : la zone, moins
 * l'en-tête réduit et les onglets. Un onglet court ouvert depuis la bande
 * tient alors sous elle, au lieu de faire remonter la page d'un coup.
 */
const VOLET_TENU = `calc(100% - ${HAUT_REDUIT} - 46px + 2px)`;

/** Depuis la bande : amène le début du volet juste sous elle, avant d'en changer. */
export type SousLaBande = () => void;

export function FicheDefilante({
  motif,
  entete,
  reduit,
  rangee,
  sousLaBandeRef,
  reserve = "calc(92px + env(safe-area-inset-bottom))",
  voletClassName = "px-4 pt-3.5 text-[14px]",
  children,
}: {
  motif: Motif;
  /** L'en-tête entier : il part avec la page. */
  entete: React.ReactNode;
  /** Ce que la bande garde de l'en-tête, au-dessus des onglets. */
  reduit: React.ReactNode;
  /** Les onglets, écrits une fois : dans la page, puis dans la bande. */
  rangee: (className: string) => React.ReactNode;
  /**
   * Le geste que l'écran appelle avant d'ouvrir un onglet : depuis la bande,
   * son volet commence juste sous elle.
   */
  sousLaBandeRef: RefObject<SousLaBande | null>;
  /** Ce que le bas de l'écran réserve : le dock et son disque, ou une zone de réponse. */
  reserve?: string;
  voletClassName?: string;
  /** Le volet de l'onglet ouvert — UN seul enfant. */
  children: React.ReactNode;
}) {
  // Les onglets arrivent sous l'en-tête réduit : la bande se colle.
  const repere = useRef<HTMLDivElement | null>(null);
  const colle = usePasseLeHaut(repere);
  // La page a quitté son haut : ses volets gardent leur place jusqu'à ce
  // qu'elle y revienne.
  const haut = useRef<HTMLDivElement | null>(null);
  const aDefile = usePasseLeHaut(haut);

  const sousLaBande = useCallback(() => {
    const zone = zoneDe(repere.current);
    if (colle && zone && repere.current) {
      zone.scrollTop +=
        repere.current.getBoundingClientRect().top -
        zone.getBoundingClientRect().top +
        1;
    }
  }, [colle]);
  useEffect(() => {
    sousLaBandeRef.current = sousLaBande;
    return () => {
      sousLaBandeRef.current = null;
    };
  }, [sousLaBandeRef, sousLaBande]);

  return (
    <EcranTransition>
      {/* Le fond suit l'onglet ouvert ; la zone de défilement passe devant
          (`relative`). */}
      <FondMotifs motif={motif}>
        <main
          className="entre-ecran relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto"
          style={{ paddingBottom: reserve }}
        >
          <div ref={haut} aria-hidden />
          {/* Sans hauteur : collée en haut dès que les onglets y arrivent,
              la bande passe par-dessus la page sans rien déplacer. */}
          <div className="sticky top-0 z-20 h-0">
            {colle ? (
              <div className="verre absolute inset-x-0 top-0 border-x-0 border-t-0">
                <div
                  className="flex items-center gap-2.5 px-4 pb-0.5"
                  style={{
                    paddingTop: "calc(env(safe-area-inset-top) + 10px)",
                  }}
                >
                  {reduit}
                </div>
                {rangee("mx-5 border-transparent")}
              </div>
            ) : null}
          </div>

          {/* Sous la bande, l'en-tête et ses onglets ne se voient plus : le
              verre laisserait lire l'un derrière l'autre. */}
          <div className={cn(colle && "invisible")} inert={colle}>
            {entete}
          </div>
          <div
            className={cn("relative mx-5 mt-3", colle && "invisible")}
            inert={colle}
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
            className={voletClassName}
            style={aDefile ? { minHeight: VOLET_TENU } : undefined}
          >
            {children}
          </div>
        </main>
      </FondMotifs>
    </EcranTransition>
  );
}
