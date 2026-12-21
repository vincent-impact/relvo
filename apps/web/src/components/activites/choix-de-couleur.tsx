"use client";

import { Check } from "lucide-react";
import {
  COULEURS_ACTIVITE_CSS,
  type CleCouleurActivite,
  NOMS_DES_COULEURS_D_ACTIVITE,
} from "@/lib/activites";
import { cn } from "@/lib/utils";

// LA COULEUR D'UNE ACTIVITÉ SE CHOISIT ICI (planche `B-Activite-2`) — les
// teintes de la palette en ronds, sur quatre colonnes ; celle qui est prise
// porte une coche dans un anneau à sa couleur. Écrite une fois : l'écran du
// parcours « Créer une activité » (M46.4) et la feuille « Modifier
// l'activité » (M45.12) la posent — la feuille, SERRÉE : les huit teintes sur
// une ligne, pour laisser sa place au reste.

export function ChoixDeCouleur({
  nom,
  couleur,
  onCouleur,
  serree = false,
  className,
}: {
  /** Ce que le groupe choisit, pour un lecteur d'écran. */
  nom: string;
  /** La clé de la couleur prise. */
  couleur: string;
  onCouleur: (cle: string) => void;
  /** Dans une feuille : une seule ligne, des ronds plus petits. */
  serree?: boolean;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={nom}
      className={cn(
        "grid justify-items-center",
        serree ? "grid-cols-8" : "grid-cols-4 gap-y-3",
        className,
      )}
    >
      {(Object.keys(COULEURS_ACTIVITE_CSS) as CleCouleurActivite[]).map(
        (cle) => {
          const prise = cle === couleur;
          return (
            <button
              key={cle}
              type="button"
              role="radio"
              aria-checked={prise}
              aria-label={NOMS_DES_COULEURS_D_ACTIVITE[cle]}
              onClick={() => onCouleur(cle)}
              className={cn(
                "grid place-items-center rounded-full transition-transform duration-(--dur-presse) active:scale-95",
                serree ? "size-[42px]" : "size-[68px]",
              )}
              style={
                prise
                  ? {
                      boxShadow: `inset 0 0 0 3px ${COULEURS_ACTIVITE_CSS[cle]}`,
                    }
                  : undefined
              }
            >
              <span
                aria-hidden
                className={cn(
                  "grid place-items-center rounded-full text-white",
                  serree ? "size-8" : "size-[54px]",
                  prise && (serree ? "border-2" : "border-[3px]"),
                  prise && "border-white",
                )}
                style={{ background: COULEURS_ACTIVITE_CSS[cle] }}
              >
                {prise ? (
                  <Check
                    className={serree ? "size-3.5" : "size-5"}
                    strokeWidth={3}
                  />
                ) : null}
              </span>
            </button>
          );
        },
      )}
    </div>
  );
}
