"use client";

import { type RefObject, useEffect, useRef, useState } from "react";

// CE QUI PASSE SOUS LE HAUT DE L'ÉCRAN (M38.6, M38.8) — un repère, posé dans la
// page, dit quand il est sorti par le haut de la zone de défilement : c'est le
// moment où une bande se colle (les pastilles de l'accueil, la semaine).
//
// Le repère porte lui-même son seuil, EN CSS : décalé vers le haut de la
// hauteur de ce qui est déjà collé au-dessus de lui (`top: calc(-1 * …)`), il
// « passe » quand ce qu'il marque arrive sous cette bande. Le script n'a donc
// rien à savoir de l'encoche du téléphone.

/** La zone de défilement d'un écran : son `<main>` (`Screen`). */
export const zoneDe = (el: Element | null): HTMLElement | null =>
  el?.closest("main") ?? null;

export function usePasseLeHaut(
  repere: RefObject<HTMLElement | null>,
  /** Appelé au moment où le repère sort par le haut — pas à son retour. */
  auPassage?: () => void,
): boolean {
  const [passe, setPasse] = useState(false);
  const etait = useRef(false);
  const rappel = useRef(auPassage);
  useEffect(() => {
    rappel.current = auPassage;
  });

  useEffect(() => {
    const zone = zoneDe(repere.current);
    if (!zone) return;
    const lire = () => {
      const el = repere.current;
      if (!el) return;
      const est =
        el.getBoundingClientRect().top < zone.getBoundingClientRect().top - 0.5;
      if (est === etait.current) return;
      etait.current = est;
      setPasse(est);
      if (est) rappel.current?.();
    };
    zone.addEventListener("scroll", lire, { passive: true });
    return () => zone.removeEventListener("scroll", lire);
  }, [repere]);

  return passe;
}
