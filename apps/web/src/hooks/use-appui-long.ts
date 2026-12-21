"use client";

import { useRef } from "react";
import { vibrer } from "@/lib/haptique";

// L'APPUI LONG — maintenir une ligne, là où rien ne se glisse : le doigt reste
// posé le temps d'un maintien, sans bouger, et le geste part. Ce qu'il ouvre
// s'ouvre SOUS UN DOIGT ENCORE POSÉ : son lâcher ne doit rien toucher — ni la
// ligne qu'on vient de tenir, ni le voile d'une feuille, qui la refermerait.
// Le lâcher ne fait donc naître aucun clic (`onTouchEnd`). La souris n'y passe
// pas : un clic un peu lent n'est pas un maintien — elle a la poignée, et son
// CLIC DROIT, qui est son maintien à elle (`useClicDroit`).

/** Le temps du maintien et ce que le doigt peut trembler : ceux du glisser. */
const MAINTIEN_MS = 320;
const TOLERANCE_PX = 10;
/** Le temps laissé au clic du lâcher pour arriver. */
const APRES_LE_LACHER_MS = 400;

/**
 * LE CLIC DROIT — le maintien de la souris. Sur un téléphone, le même
 * évènement suit un doigt resté posé : il n'y ouvre rien, il empêche seulement
 * le menu du téléphone de s'ouvrir sur ce qu'on tient.
 */
export function useClicDroit(auClicDroit: () => void) {
  const souris = useRef(false);
  return {
    onPointerDown(e: React.PointerEvent) {
      souris.current = e.pointerType === "mouse";
    },
    onContextMenu(e: React.MouseEvent) {
      e.preventDefault();
      if (souris.current) auClicDroit();
    },
  };
}

export function useAppuiLong(auMaintien: () => void) {
  const clicDroit = useClicDroit(auMaintien);
  const minuterie = useRef<ReturnType<typeof setTimeout> | null>(null);
  const depart = useRef<{ x: number; y: number } | null>(null);
  const vientDeTenir = useRef(false);

  function lacher() {
    if (minuterie.current) clearTimeout(minuterie.current);
    minuterie.current = null;
    depart.current = null;
  }

  return {
    onPointerDown(e: React.PointerEvent) {
      clicDroit.onPointerDown(e);
      if (e.pointerType === "mouse") return;
      depart.current = { x: e.clientX, y: e.clientY };
      minuterie.current = setTimeout(() => {
        vientDeTenir.current = true;
        vibrer();
        auMaintien();
      }, MAINTIEN_MS);
    },
    onPointerMove(e: React.PointerEvent) {
      const d = depart.current;
      if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > TOLERANCE_PX) {
        lacher();
      }
    },
    onPointerUp() {
      lacher();
      // Un long maintien ne fait pas toujours naître un clic : la garde ne
      // doit pas avaler le prochain toucher.
      if (vientDeTenir.current) {
        setTimeout(() => {
          vientDeTenir.current = false;
        }, APRES_LE_LACHER_MS);
      }
    },
    onPointerCancel: lacher,
    onPointerLeave: lacher,
    // Le doigt qui se lève après un maintien ne clique sur rien : sans cela,
    // son clic tomberait sur le voile de la feuille qu'il vient d'ouvrir.
    onTouchEnd(e: React.TouchEvent) {
      if (vientDeTenir.current) e.preventDefault();
    },
    onClickCapture(e: React.MouseEvent) {
      if (!vientDeTenir.current) return;
      vientDeTenir.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    // Le menu du téléphone ne s'ouvre pas sur ce qu'on maintient ; la souris,
    // elle, y fait son maintien.
    onContextMenu: clicDroit.onContextMenu,
  };
}
