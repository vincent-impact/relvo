"use client";

import { useEffect, useRef, useState } from "react";
import type { Picto } from "@/components/shared/picto";
import { cn } from "@/lib/utils";

// Swipe BIDIRECTIONNEL (M6ter) — glisser à GAUCHE révèle l'action « left »,
// à DROITE l'action « right ». Chaque sens est OPTIONNEL : sans handler, le
// glissé dans ce sens ne fait rien (utile pour n'exposer qu'un geste selon le
// canal). Un tap franc (sans glissé) déclenche `onTap`.
//
// Discipline de scroll : `onTap` uniquement sur un
// pointerup sans déplacement ; un scroll vertical (pointercancel) n'ouvre rien.
//
// Une ligne peut aussi GARDER SES CLICS (une tâche : la ligne ouvre sa
// feuille, son badge mène au sujet) : le doigt n'est retenu par la ligne
// qu'une fois le glissé parti — un toucher franc arrive donc à ce qu'il
// touche —, et le clic qui suit un glissé est avalé : glisser n'ouvre rien.

const THRESHOLD = 80;
/** Ce qu'une ligne en verre laisse voir de son fond : la colonne du geste. */
const COLONNE = 104;

type SwipeAction = {
  onAct: () => void;
  label: string;
  icon: Picto;
  tone: "danger" | "success" | "warning" | "brand" | "neutre";
  /** Ne PAS replier la ligne au déclenchement — elle revient en place et `onAct`
   *  prend le relais (ex. ouvrir une confirmation avant d'écarter). */
  keepOnAct?: boolean;
};

const TONE_BG: Record<SwipeAction["tone"], string> = {
  danger: "bg-brand-accent",
  success: "bg-(--green-600)",
  warning: "bg-(--amber-600)",
  brand: "bg-brand",
  neutre: "bg-secondaire",
};

// Sous une ligne en verre, trois fonds : le violet de Relvo pour ce qui se
// fait, le rouge pour ce qui écarte ou efface, et le gris pour ce qui RETIRE
// sans rien effacer — une conversation qui sort d'un sujet y reste entière.
const FOND_VERRE: Record<SwipeAction["tone"], string> = {
  danger: "bg-urgent",
  success: "bg-relvo",
  warning: "bg-relvo",
  brand: "bg-relvo",
  neutre: "bg-secondaire",
};

export function SwipeRow({
  left,
  right,
  onTap,
  gele,
  verre = false,
  retenue = null,
  children,
}: {
  left?: SwipeAction;
  right?: SwipeAction;
  onTap?: () => void;
  /** Le geste est gelé (un glisser-déposer tient la ligne) : ni balayage, ni tap. */
  gele?: () => boolean;
  /**
   * La ligne est en VERRE (un sujet, M39.4) : au repos rien ne se pose
   * derrière elle — un fond de couleur se lirait à travers — ; dès qu'elle
   * glisse, elle devient opaque et son fond d'action paraît, aux mêmes coins.
   */
  verre?: boolean;
  /**
   * La ligne est RETENUE ouverte sur un de ses gestes — le temps d'une
   * confirmation : elle montre sa colonne, et se referme quand on la lâche.
   */
  retenue?: "left" | "right" | null;
  children: React.ReactNode;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  // Sens du glissé en cours : -1 gauche · 0 repos · 1 droite. Sert UNIQUEMENT à
  // n'afficher que le fond concerné (cf. le masquage dans le rendu).
  const [dir, setDir] = useState(0);
  const g = useRef({
    sx: 0,
    sy: 0,
    dx: 0,
    active: false,
    decided: false,
    horiz: false,
    moved: false,
    /** Le doigt est retenu par la ligne : le glissé est parti. */
    retenu: false,
    /** Un glissé vient de finir : le clic qu'il fait naître ne compte pas. */
    glisse: false,
  });

  function setX(x: number, animate = false) {
    const el = cardRef.current;
    if (!el) return;
    // Le retour en place : une sortie, sur la courbe de sortie (01-tokens).
    el.style.transition = animate
      ? "transform var(--dur-moyen) var(--courbe-sortie)"
      : "none";
    el.style.transform = `translateX(${x}px)`;
  }

  // Retenue : la ligne tient sur sa colonne ; lâchée, elle revient.
  const tenue = useRef(false);
  useEffect(() => {
    if (retenue) {
      tenue.current = true;
      setX(retenue === "left" ? -COLONNE : COLONNE, true);
    } else if (tenue.current) {
      tenue.current = false;
      setX(0, true);
    }
  }, [retenue]);
  // Le sens que la ligne montre : celui où on la tient, sinon celui du doigt.
  const sens = retenue === "left" ? -1 : retenue === "right" ? 1 : dir;

  function onPointerDown(e: React.PointerEvent) {
    const s = g.current;
    s.sx = e.clientX;
    s.sy = e.clientY;
    s.dx = 0;
    s.active = true;
    s.decided = false;
    s.horiz = false;
    s.moved = false;
    s.retenu = false;
  }

  function onPointerMove(e: React.PointerEvent) {
    const s = g.current;
    if (!s.active) return;
    if (gele?.()) {
      if (s.dx !== 0) {
        s.dx = 0;
        setDir(0);
        setX(0);
      }
      return;
    }
    const mx = e.clientX - s.sx;
    const my = e.clientY - s.sy;
    if (!s.decided && (Math.abs(mx) > 8 || Math.abs(my) > 8)) {
      s.decided = true;
      s.horiz = Math.abs(mx) > Math.abs(my);
      s.moved = true;
    }
    if (s.decided && s.horiz) {
      // Le glissé est parti : la ligne retient le doigt jusqu'au lâcher.
      if (!s.retenu) {
        s.retenu = true;
        cardRef.current?.setPointerCapture?.(e.pointerId);
      }
      // On ne suit le doigt que dans un sens ARMÉ (handler présent).
      let dx = mx;
      if (dx < 0 && !left) dx = 0;
      if (dx > 0 && !right) dx = 0;
      s.dx = dx;
      const nextDir = dx > 0 ? 1 : dx < 0 ? -1 : 0;
      if (nextDir !== dir) setDir(nextDir);
      setX(dx);
    }
  }

  function finish(cancelled: boolean) {
    const s = g.current;
    if (!s.active) return;
    s.active = false;
    if (s.horiz) {
      s.glisse = true;
      window.setTimeout(() => {
        s.glisse = false;
      }, 400);
    }
    if (gele?.()) {
      setDir(0);
      setX(0, true);
      return;
    }
    if (s.horiz && s.dx < -THRESHOLD && left) {
      if (left.keepOnAct) {
        // La ligne revient en place ; l'action (confirmation) prend le relais.
        setX(0, true);
        setDir(0);
        left.onAct();
      } else {
        setX(-window.innerWidth, true);
        setLeaving(true);
        left.onAct();
      }
    } else if (s.horiz && s.dx > THRESHOLD && right) {
      // Le swipe droite ne « retire » pas la ligne : on la remet en place, c'est
      // l'action (navigation, création de sujet) qui prend le relais.
      setX(0, true);
      setDir(0);
      right.onAct();
    } else {
      if (!cancelled && !s.moved) onTap?.();
      setDir(0);
      setX(0, true);
    }
  }

  return (
    <div
      className={cn(
        "overflow-hidden transition-[max-height,opacity] duration-(--dur-moyen) ease-sortie",
        leaving ? "max-h-0 opacity-0" : "max-h-[600px]",
      )}
    >
      <div
        className={cn(
          "relative overflow-hidden",
          verre && "rounded-(--rayon-ligne)",
          verre && sens < 0 && left && FOND_VERRE[left.tone],
          verre && sens > 0 && right && FOND_VERRE[right.tone],
        )}
      >
        {verre ? (
          // Sous une ligne en verre : UNE colonne, du côté que la ligne
          // découvre — le pictogramme, son mot dessous.
          (() => {
            const action = sens < 0 ? left : sens > 0 ? right : undefined;
            if (!action) return null;
            return (
              <span
                aria-hidden
                className={cn(
                  "absolute inset-y-0 flex flex-col items-center justify-center gap-0.5 text-[12px] font-extrabold text-white",
                  sens < 0 ? "right-0" : "left-0",
                )}
                style={{ width: COLONNE }}
              >
                <action.icon className="size-[22px]" />
                {action.label}
              </span>
            );
          })()
        ) : (
          <>
            {/* ⚠️ Les deux fonds occupent le MÊME `inset-0` : sans masquage,
                celui rendu en dernier (le droit) recouvre l'autre en entier.
                On n'affiche donc que le fond du sens en cours. */}
            {/* Fond GAUCHE (révélé en glissant à gauche) : libellé à droite. */}
            {left ? (
              <div
                className={cn(
                  "absolute inset-0 flex items-center justify-end gap-2 pr-6 text-white",
                  TONE_BG[left.tone],
                  dir >= 0 && "hidden",
                )}
              >
                <span className="text-[11px] font-semibold tracking-[0.3px]">
                  {left.label}
                </span>
                <left.icon className="size-[22px]" />
              </div>
            ) : null}
            {/* Fond DROIT (révélé en glissant à droite) : libellé à gauche. */}
            {right ? (
              <div
                className={cn(
                  "absolute inset-0 flex items-center justify-start gap-2 pl-6 text-white",
                  TONE_BG[right.tone],
                  dir < 0 && "hidden",
                )}
              >
                <right.icon className="size-[22px]" />
                <span className="text-[11px] font-semibold tracking-[0.3px]">
                  {right.label}
                </span>
              </div>
            ) : null}
          </>
        )}
        <div
          ref={cardRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => finish(false)}
          onPointerCancel={() => finish(true)}
          onClickCapture={(e) => {
            if (!g.current.glisse) return;
            g.current.glisse = false;
            e.preventDefault();
            e.stopPropagation();
          }}
          className={cn(
            "relative flow-root touch-pan-y",
            verre
              ? sens !== 0 && "rounded-(--rayon-ligne) bg-white"
              : "bg-white",
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
