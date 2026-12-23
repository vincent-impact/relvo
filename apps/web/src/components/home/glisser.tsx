"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type Modifier,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { type Picto, CalendarBlank } from "@/components/shared/picto";
import { TaskItem } from "@/components/subject/task-item";
import {
  type GesteDuGlisser,
  chargeDuJour,
  consigneDuGlisser,
  libelleDuJour,
  restantesDe,
} from "@/lib/accueil";
import { vibrer } from "@/lib/haptique";
import type { TaskItemData } from "@/lib/task-item-data";
import { cn } from "@/lib/utils";

// GLISSER UNE TÂCHE SUR UN JOUR (M38.9 ; planches `V-Glisser`,
// `V-Glisser-AFaire`, `V-Glisser-Depose`). Un appui long soulève la tâche : sa
// place reste, en pointillé ; une miniature suit le doigt ; le jour survolé
// s'allume et la consigne dit où elle ira. Lâchée, un bandeau permet d'annuler.
//
// Le geste est le même depuis la liste d'un jour (il DÉPLACE) et depuis « À
// faire » (il DATE) : ce fichier en porte les pièces communes — les capteurs,
// la tâche qui se prend, la miniature, la consigne, le jour qui reçoit.
//
// Les capteurs sont ceux du glisser de la page Sujets, éprouvés au doigt : la
// souris part après quelques points, le doigt après un maintien — un
// défilement ne prend jamais une tâche.

/** Ce qui se prend : rien ne se sélectionne, aucun menu du téléphone ne s'ouvre. */
export const PRENABLE = "select-none [-webkit-touch-callout:none]";

/** Le geste, d'un bout à l'autre : ce qui est pris, le jour survolé, le dépôt. */
/** Ce qu'un doigt peut trembler sans avoir « glissé » : la tolérance du maintien. */
const SUR_PLACE_PX = 10;

export function useGlisser(
  auDepot: (id: string, vers: string) => void,
  /**
   * Tenu puis lâché SANS AVOIR BOUGÉ : ce n'était pas un glisser, c'était un
   * appui long — là où une ligne se glisse, c'est ainsi qu'il se fait.
   */
  auLacherSurPlace?: (id: string) => void,
) {
  const [pris, setPris] = useState<string | null>(null);
  const [survol, setSurvol] = useState<string | null>(null);
  // Lâcher une tâche sur elle-même fait naître un clic : il ne doit pas
  // ouvrir la feuille de celle qu'on vient de tenir.
  const vientDeGlisser = useRef(false);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 320, tolerance: 10 },
    }),
  );

  function finir() {
    setPris(null);
    setSurvol(null);
    setTimeout(() => {
      vientDeGlisser.current = false;
    }, 60);
  }

  return {
    pris,
    survol,
    /** À poser sur le `DndContext`. */
    contexte: {
      sensors,
      // C'est le doigt qui désigne le jour, pas le coin de la miniature.
      collisionDetection: pointerWithin,
      // La semaine est à l'écran pendant tout le geste : la page ne défile pas
      // sous le doigt qui s'en approche.
      autoScroll: false,
      onDragStart(e: DragStartEvent) {
        vientDeGlisser.current = true;
        vibrer();
        setPris(String(e.active.id));
      },
      onDragOver(e: DragOverEvent) {
        setSurvol(e.over ? String(e.over.id) : null);
      },
      onDragEnd(e: DragEndEvent) {
        const id = String(e.active.id);
        const vers = e.over ? String(e.over.id) : null;
        finir();
        if (vers) auDepot(id, vers);
        else if (
          auLacherSurPlace &&
          Math.hypot(e.delta.x, e.delta.y) <= SUR_PLACE_PX
        ) {
          auLacherSurPlace(id);
        }
      },
      onDragCancel: finir,
    },
    /** À poser en `onClickCapture` autour des tâches. */
    garde(e: React.MouseEvent) {
      if (vientDeGlisser.current) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };
}

function pointDuDoigt(e: Event): { x: number; y: number } | null {
  if (typeof TouchEvent !== "undefined" && e instanceof TouchEvent) {
    const t = e.touches[0] ?? e.changedTouches[0];
    return t ? { x: t.clientX, y: t.clientY } : null;
  }
  if ("clientX" in e) {
    const m = e as MouseEvent;
    return { x: m.clientX, y: m.clientY };
  }
  return null;
}

/** Ce qui sépare le doigt du haut de la miniature. */
const SOUS_LE_DOIGT = 26;
/** Ce que la miniature garde entre elle et le bord de l'écran. */
const MARGE = 8;

/**
 * Pose la miniature SOUS le doigt, centrée sur lui : le jour qu'il survole
 * reste visible au-dessus d'elle (planche `V-Glisser`). Elle ne sort pas de
 * l'écran quand le doigt s'approche d'un bord.
 */
export const sousLeDoigt: Modifier = ({
  activatorEvent,
  draggingNodeRect,
  overlayNodeRect,
  windowRect,
  transform,
}) => {
  const rect = overlayNodeRect ?? draggingNodeRect;
  if (!rect || !draggingNodeRect || !activatorEvent) return transform;
  const c = pointDuDoigt(activatorEvent);
  if (!c) return transform;
  // Où la miniature se poserait, puis ce que l'écran lui laisse.
  let gauche = c.x + transform.x - rect.width / 2;
  if (windowRect) {
    gauche = Math.max(
      MARGE,
      Math.min(gauche, windowRect.width - rect.width - MARGE),
    );
  }
  return {
    ...transform,
    x: gauche - draggingNodeRect.left,
    y: transform.y + c.y - draggingNodeRect.top + SOUS_LE_DOIGT,
  };
};

/**
 * La miniature qui suit le doigt : la case et l'intitulé, soulevés, un peu
 * penchés. `nue` : sans case — ce qu'on tient n'est pas une tâche (un dossier,
 * planche `A-Glisser`).
 */
export function Miniature({
  titre,
  nue = false,
}: {
  titre: string;
  nue?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-[46px] w-max max-w-[280px] -rotate-2 items-center gap-2.5 rounded-full bg-white pr-[18px] shadow-souleve",
        nue ? "pl-[18px]" : "pl-3",
      )}
    >
      {nue ? null : (
        <span
          aria-hidden
          className="size-[22px] flex-none rounded-[6px] border-2 border-contour"
        />
      )}
      <span className="min-w-0 truncate text-[15px] leading-5 font-bold text-encre-feuille">
        {titre}
      </span>
    </div>
  );
}

/** Une tâche qui se prend. Prise, elle laisse sa place en pointillé. */
export function TacheGlissable({
  task,
  dansSonJour,
  onStatusChange,
}: {
  task: TaskItemData;
  dansSonJour?: boolean;
  onStatusChange?: (id: string, status: "open" | "done") => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
  });
  // Tenue pour être glissée sur un jour, la ligne ne se balaie pas : un seul
  // geste parle à la fois.
  const tenue = useRef(false);
  useEffect(() => {
    tenue.current = isDragging;
  }, [isDragging]);
  const gele = useCallback(() => tenue.current, []);
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn(
        PRENABLE,
        "rounded-(--rayon-ligne)",
        isDragging &&
          "outline-[1.5px] -outline-offset-[1.5px] outline-contour-doux outline-dashed",
      )}
    >
      <div className={cn(isDragging && "invisible")}>
        <TaskItem
          task={task}
          flat
          dansSonJour={dansSonJour}
          gele={gele}
          onStatusChange={onStatusChange}
        />
      </div>
    </div>
  );
}

/**
 * La consigne d'un glisser : un pictogramme, et où ira ce qu'on tient si on
 * le lâche. Écrite une fois, pour une tâche et pour un dossier.
 */
export function ConsigneDeGlisser({
  picto: Icone,
  className,
  children,
}: {
  picto: Picto;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex h-11 items-center gap-2 text-[15px] font-extrabold text-relvo-texte",
        className,
      )}
    >
      <Icone aria-hidden className="size-5 flex-none" />
      <span className="min-w-0 truncate">{children}</span>
    </div>
  );
}

/** La consigne : où ira la tâche si on la lâche. */
export function Consigne({
  geste,
  vers,
  className,
}: {
  geste: GesteDuGlisser;
  vers: string | null;
  className?: string;
}) {
  return (
    <ConsigneDeGlisser picto={CalendarBlank} className={className}>
      {consigneDuGlisser(geste, vers)}
    </ConsigneDeGlisser>
  );
}

/** Ce qu'un jour montre, d'où qu'on le lise. */
export type EtatDuJour = {
  aujourdhui: string;
  /** Le jour choisi ; aucun là où l'on ne choisit pas de jour. */
  choisi: string | null;
  parJour: Record<string, { status: string }[]>;
  onChoisir?: (jour: string) => void;
};

const date = (jour: string) => new Date(`${jour}T00:00:00.000Z`);

const jourCourt = (jour: string) => {
  const s = date(jour)
    .toLocaleDateString("fr-FR", { weekday: "short", timeZone: "UTC" })
    .replace(".", "");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * Un jour de la semaine : aujourd'hui plein, un autre jour choisi cerclé, un
 * point quand il porte encore des tâches. Sous une tâche qu'on glisse, il
 * s'allume.
 */
export function JourDeSemaine({
  jour,
  etat,
}: {
  jour: string;
  etat: EtatDuJour;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: jour });
  const estAujourdhui = jour === etat.aujourdhui;
  const estChoisi = jour === etat.choisi;
  const taches = etat.parJour[jour];
  const charge = chargeDuJour(taches, jour, etat.aujourdhui);
  return (
    <button
      ref={setNodeRef}
      type="button"
      aria-label={libelleDuJour(jour, {
        aujourdhui: etat.aujourdhui,
        choisi: etat.choisi ?? "",
        restantes: restantesDe(taches ?? []),
      })}
      aria-current={estAujourdhui ? "date" : undefined}
      aria-pressed={etat.choisi == null ? undefined : estChoisi}
      onClick={() => etat.onChoisir?.(jour)}
      className={cn(
        "flex h-[60px] flex-col items-center justify-center gap-px rounded-(--rayon-bloc) transition-transform duration-(--dur-presse)",
        estAujourdhui && "bg-relvo",
        !estAujourdhui &&
          estChoisi &&
          !isOver &&
          "shadow-[inset_0_0_0_2px_var(--relvo)]",
        isOver && "scale-[1.08]",
        isOver &&
          (estAujourdhui
            ? "shadow-[0_0_0_2px_var(--relvo-filet)]"
            : "bg-relvo/16 shadow-[inset_0_0_0_2px_var(--relvo)]"),
      )}
    >
      <span
        className={cn(
          "text-[11px]",
          estAujourdhui
            ? "font-semibold text-white"
            : isOver
              ? "font-extrabold text-relvo"
              : "font-semibold text-secondaire",
        )}
      >
        {jourCourt(jour)}
      </span>
      <span
        className={cn(
          "chiffre text-[17px] font-extrabold",
          estAujourdhui ? "text-white" : "text-encre",
        )}
      >
        {date(jour).getUTCDate()}
      </span>
      <span
        aria-hidden
        className={cn(
          "size-1.5 rounded-full",
          !charge
            ? "bg-transparent"
            : estAujourdhui
              ? "bg-white"
              : charge === "retard"
                ? "bg-urgent"
                : "bg-relvo",
        )}
      />
    </button>
  );
}
