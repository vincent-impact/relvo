"use client";

import { useEffect } from "react";
import { EcranTransition } from "@/components/layout/ecran-transition";
import { useNavScroll } from "@/components/layout/nav-visibility";
import { FondMotifs, type Motif } from "@/components/shared/fond-motifs";
import { cn } from "@/lib/utils";

// Conteneur scrollable d'un écran à onglets. Une seule zone de scroll par
// page : le ciel scrolle avec le contenu, et le dock flottant (ancré, absolu)
// le chevauche. Le padding-bas réserve la place du dock et de son disque — ou,
// quand l'écran ancre un composer qui grandit (brouillon posé), la place que ce
// composer occupe (`bottomInset`, mesuré par l'appelant) : le fil doit rester
// lisible et scrollable jusqu'à son dernier message, on ne rédige pas une
// réponse sans pouvoir relire ce à quoi on répond.
//
// `entree` : un écran POUSSÉ (fiche, création, recherche) entre de la droite
// (`.entre-ecran`, 01-tokens « Le mouvement ») ; un onglet du dock, lui, ne
// s'anime pas — on le touche trente fois par jour.
//
// `motif` : le fond à motifs de l'onglet ouvert (page d'une conversation ; la
// fiche d'un sujet tient sa propre zone de défilement et le pose elle-même).
// Il enveloppe la zone de défilement, qui devient transparente et passe devant.

export function Screen({
  children,
  className,
  bottomInset = null,
  entree = false,
  motif = null,
}: {
  children: React.ReactNode;
  className?: string;
  /** Hauteur (px) de ce qui recouvre le bas de l'écran, quand ce n'est pas le dock. */
  bottomInset?: number | null;
  /** Écran poussé : il entre de la droite. */
  entree?: boolean;
  /** Le fond à motifs de l'onglet ouvert. */
  motif?: Motif | null;
}) {
  const { onScroll, reset } = useNavScroll();
  useEffect(() => reset(), [reset]);
  const zone = (
    <main
      onScroll={(e) => onScroll(e.currentTarget.scrollTop)}
      // `overflow-x-hidden` : l'entrée de la droite déborde de 16 px pendant
      // un quart de seconde, et un conteneur en `auto` offrirait ce débord au
      // défilement.
      // `fond-halos` : le fond tient à la boîte de la zone de défilement, pas
      // à son contenu — les halos restent en place quand la page défile — et
      // il est opaque, ce qu'il faut à un écran qui glisse sur un autre. Avec
      // un motif, c'est son cadre qui porte ce fond.
      className={cn(
        motif ? "relative" : "fond-halos",
        "min-h-0 flex-1 overflow-x-hidden overflow-y-auto",
      )}
    >
      <div
        className={cn(entree && "entre-ecran", className)}
        style={{
          paddingBottom:
            bottomInset != null
              ? `${bottomInset + 12}px`
              : "calc(var(--tab-h) + 20px + env(safe-area-inset-bottom))",
        }}
      >
        {children}
      </div>
    </main>
  );
  return (
    <EcranTransition>
      {motif ? <FondMotifs motif={motif}>{zone}</FondMotifs> : zone}
    </EcranTransition>
  );
}
