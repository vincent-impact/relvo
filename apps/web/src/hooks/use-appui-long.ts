"use client";

import { useRef } from "react";
import { vibrer } from "@/lib/haptique";

// L'APPUI LONG — maintenir une ligne, là où rien ne se glisse : le doigt reste
// posé le temps d'un maintien, sans bouger, et le geste part. Le clic qui suit
// le lâcher n'ouvre pas la ligne qu'on vient de tenir. La souris n'y passe
// pas : un clic un peu lent n'est pas un maintien — elle a la poignée.

/** Le temps du maintien et ce que le doigt peut trembler : ceux du glisser. */
const MAINTIEN_MS = 320;
const TOLERANCE_PX = 10;

export function useAppuiLong(auMaintien: () => void) {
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
    onPointerUp: lacher,
    onPointerCancel: lacher,
    onPointerLeave: lacher,
    onClickCapture(e: React.MouseEvent) {
      if (!vientDeTenir.current) return;
      vientDeTenir.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    // Le menu du téléphone ne s'ouvre pas sur ce qu'on maintient.
    onContextMenu(e: React.MouseEvent) {
      e.preventDefault();
    },
  };
}
