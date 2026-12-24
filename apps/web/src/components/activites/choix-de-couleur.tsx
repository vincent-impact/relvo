"use client";

import { Check } from "lucide-react";
import { Lock } from "@/components/shared/picto";
import {
  COULEURS_ACTIVITE_CSS,
  type CleCouleurActivite,
  couleursPrises,
  NOMS_DES_COULEURS_D_ACTIVITE,
} from "@/lib/activites";
import { cn } from "@/lib/utils";

// LA COULEUR D'UNE ACTIVITÉ SE CHOISIT ICI (planche `B-Activite-2`) — les
// teintes de la palette en ronds, sur quatre colonnes ; celle qui est prise
// porte une coche dans un anneau à sa couleur. Écrite une fois : l'écran du
// parcours « Créer une activité » (M46.4) et la feuille « Modifier
// l'activité » (M45.12) la posent — la feuille, SERRÉE : huit teintes par
// ligne, pour laisser sa place au reste.
//
// UNE COULEUR QU'UNE AUTRE ACTIVITÉ PORTE SE VOIT, ET NE SE PREND PAS
// (`dejaPrises`) : pâlie, un cadenas dessus — deux activités ne se confondent
// pas. La règle est dans `lib/activites.ts` (`couleursPrises`) : la palette
// épuisée, plus rien n'est retenu.

export function ChoixDeCouleur({
  nom,
  couleur,
  onCouleur,
  dejaPrises = [],
  serree = false,
  className,
}: {
  /** Ce que le groupe choisit, pour un lecteur d'écran. */
  nom: string;
  /** La clé de la couleur prise. */
  couleur: string;
  onCouleur: (cle: string) => void;
  /** Les couleurs que portent les AUTRES activités du compte. */
  dejaPrises?: readonly string[];
  /** Dans une feuille : huit par ligne, des ronds plus petits. */
  serree?: boolean;
  className?: string;
}) {
  const retenues = couleursPrises(dejaPrises, couleur);
  return (
    <div
      role="radiogroup"
      aria-label={nom}
      className={cn(
        "grid justify-items-center",
        serree ? "grid-cols-8 gap-y-1" : "grid-cols-4 gap-y-1.5",
        className,
      )}
    >
      {(Object.keys(COULEURS_ACTIVITE_CSS) as CleCouleurActivite[]).map(
        (cle) => {
          const prise = cle === couleur;
          const retenue = retenues.has(cle);
          return (
            <button
              key={cle}
              type="button"
              role="radio"
              aria-checked={prise}
              aria-label={
                retenue
                  ? `${NOMS_DES_COULEURS_D_ACTIVITE[cle]} — déjà prise`
                  : NOMS_DES_COULEURS_D_ACTIVITE[cle]
              }
              disabled={retenue}
              onClick={() => onCouleur(cle)}
              className={cn(
                "grid place-items-center rounded-full transition-transform duration-(--dur-presse) enabled:active:scale-95",
                serree ? "size-[42px]" : "size-[62px]",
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
                  serree ? "size-8" : "size-[48px]",
                  prise && (serree ? "border-2" : "border-[3px]"),
                  prise && "border-white",
                  retenue && "opacity-30",
                )}
                style={{ background: COULEURS_ACTIVITE_CSS[cle] }}
              >
                {prise ? (
                  <Check
                    className={serree ? "size-3.5" : "size-5"}
                    strokeWidth={3}
                  />
                ) : retenue ? (
                  <Lock className={serree ? "size-3.5" : "size-[18px]"} />
                ) : null}
              </span>
            </button>
          );
        },
      )}
    </div>
  );
}
