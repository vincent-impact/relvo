"use client";

import { createPortal } from "react-dom";
import { MicrophoneTrait } from "@/components/shared/picto";
import type { EtatDictee } from "@/hooks/use-dictee";
import { motsDeLEcoute } from "@/lib/dictee-regles";
import { cn } from "@/lib/utils";

// L'ÉCRAN D'ÉCOUTE (M22.8, M43.8, planche `R-Ecoute`). Quand on maintient un
// micro pour parler — celui de la saisie, ou le disque du dock —, ce n'est pas
// le bouton qui change : c'est LA PAGE ENTIÈRE qui écoute. Elle passe sous un
// violet profond, et au milieu un disque blanc porte le micro, dans deux
// anneaux qui respirent ; dessous, « Je vous écoute », puis le geste qui reste
// — « Relâchez pour envoyer ». La durée ne se montre que près du bout. Relâché,
// l'écran reste le temps de la transcription et dit que Relvo écrit.
//
// Pourquoi un voile et pas un changement de page : le doigt est POSÉ sur le
// bouton, et c'est lui qui tient l'enregistrement (capture du pointeur). Une
// navigation pendant le maintien démonterait le bouton, perdrait le geste et
// le micro avec lui. Le voile donne l'écran d'écoute sans rien démonter ; ce
// qui suit vient au relâcher, quand il n'y a plus de geste à tenir.
//
// Un portail vers le corps du document : le disque du dock est transformé à
// l'appui (`scale`), et un élément fixe dans un ancêtre transformé se fixe à
// lui, pas à la fenêtre. Au-dessus de tout, dock compris : on ne lit plus que
// lui. `pointer-events: none` : le relâcher arrive au bouton, jamais au voile.

/** Ce que l'écran d'écoute montre — sans portail, pour qu'un test le rende. */
export function EcranDEcoute({
  etat,
  dureeS,
  dureeMaxS,
}: {
  etat: "enregistre" | "transcrit";
  dureeS: number;
  dureeMaxS: number;
}) {
  const { titre, dessous } = motsDeLEcoute(etat, dureeS, dureeMaxS);
  return (
    <div
      role="status"
      aria-live="polite"
      className="voile-ecoute pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-center gap-7 px-6 text-white select-none"
    >
      {/* Deux anneaux qui respirent, et le disque blanc, immobile, dessus. */}
      <span
        aria-hidden
        className={cn(
          "voile-ecoute-anneaux relative grid size-[200px] place-items-center",
          etat === "transcrit" && "voile-ecoute-repos",
        )}
      >
        <span className="absolute inset-0 rounded-full bg-white/10" />
        <span className="absolute inset-[26px] rounded-full bg-white/16" />
        <span className="relative grid size-24 place-items-center rounded-full bg-white text-relvo">
          <MicrophoneTrait className="size-9" />
        </span>
      </span>
      <span className="text-center">
        <span className="block text-[26px] leading-8 font-extrabold tracking-[-0.02em]">
          {titre}
        </span>
        <span className="mt-1 block text-[15px] leading-[22px] text-white/85">
          {dessous}
        </span>
      </span>
    </div>
  );
}

export function VoileEcoute({
  etat,
  dureeS,
  dureeMaxS,
}: {
  etat: EtatDictee;
  dureeS: number;
  dureeMaxS: number;
}) {
  if (etat !== "enregistre" && etat !== "transcrit") return null;
  return createPortal(
    <EcranDEcoute etat={etat} dureeS={dureeS} dureeMaxS={dureeMaxS} />,
    document.body,
  );
}
