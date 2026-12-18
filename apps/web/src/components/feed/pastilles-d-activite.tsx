"use client";

import { couleurActivite } from "@/lib/activites";
import type { ActiviteDeSujets } from "@/lib/sujets";
import { cn } from "@/lib/utils";

// LES PASTILLES D'ACTIVITÉ (M39.2, planches `S-Liste`, `W-Liste-Activite`) —
// en tête de la page Sujets, « Toutes » puis une pastille par activité : une
// seule choisie, et la liste comme les trois compteurs la suivent. La pastille
// choisie est pleine — au violet de Relvo pour « Toutes », à la couleur de
// l'activité pour la sienne ; les autres sont en verre, un point à leur
// couleur. Elles défilent de côté quand elles ne tiennent pas.

const BASE =
  "flex h-10 flex-none items-center gap-2 rounded-full px-3.5 text-[14px] font-extrabold whitespace-nowrap transition-transform duration-(--dur-presse) active:translate-y-px";

export function PastillesDActivite({
  activites,
  choisie,
  onChoisir,
}: {
  activites: readonly ActiviteDeSujets[];
  /** L'activité regardée, ou `null` pour « Toutes ». */
  choisie: string | null;
  onChoisir: (activite: string | null) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Activité"
      className="-mx-5 flex [scrollbar-width:none] gap-2 overflow-x-auto px-5 [&::-webkit-scrollbar]:hidden"
    >
      <button
        type="button"
        role="radio"
        aria-checked={choisie === null}
        onClick={() => onChoisir(null)}
        className={cn(
          BASE,
          choisie === null ? "bg-relvo text-white" : "verre text-encre",
        )}
      >
        Toutes
      </button>
      {activites.map((a) => {
        const couleur = couleurActivite(a.color) ?? "var(--contour)";
        const prise = a.id === choisie;
        return (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={prise}
            onClick={() => onChoisir(a.id)}
            className={cn(BASE, prise ? "text-white" : "verre text-encre")}
            style={prise ? { background: couleur } : undefined}
          >
            {prise ? null : (
              <span
                aria-hidden
                className="size-2.5 rounded-full"
                style={{ background: couleur }}
              />
            )}
            {a.name}
          </button>
        );
      })}
    </div>
  );
}
