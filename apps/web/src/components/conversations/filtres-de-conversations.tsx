"use client";

import type { BoiteDeConversations } from "@relvo/db";
import { ChoixDeFiltre, TitreDeFiltre } from "@/components/shared/recherche";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  type FiltresDeConversations,
  AFFICHAGES_A_CHOISIR,
  AUCUN_FILTRE,
  MOT_DE_PRESENCE,
  MOT_D_AFFICHAGE,
  NATURES_A_FILTRER,
  compteDeConversations,
  motDeNature,
} from "@/lib/conversations";

// LA FEUILLE « FILTRER » DE LA PAGE CONVERSATIONS (M41.4, planche `C-Filtres`)
// — ce qu'on affiche (tout, ce qui est à traiter, les ignorées — M41.1), la
// boîte par où la conversation est arrivée, sa nature, la présence d'un sujet
// en cours. Chaque choix se pose aussitôt : la liste suit derrière la
// feuille, et le bouton dit ce qu'il reste à voir. Les règles sont dans
// `lib/conversations.ts`.

export function FiltresDeConversationsSheet({
  open,
  onOpenChange,
  filtres,
  onFiltrer,
  boites,
  restants,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filtres: FiltresDeConversations;
  /** Poser, changer ou retirer un filtre : la liste suit aussitôt. */
  onFiltrer: (filtres: Partial<FiltresDeConversations>) => void;
  /** Les boîtes du compte — avec une seule, on ne filtre pas par boîte. */
  boites: readonly BoiteDeConversations[];
  /** Ce que les filtres laissent dans la liste qu'on regarde. */
  restants: number;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[88dvh] overflow-y-auto">
        <div className="flex min-h-11 items-center pr-14">
          <SheetTitle>Filtrer</SheetTitle>
          <SheetDescription className="sr-only">
            Choisir ce qu’on affiche, et filtrer les conversations par boîte,
            par nature ou selon qu’un sujet s’en nourrit
          </SheetDescription>
        </div>

        <TitreDeFiltre>Afficher</TitreDeFiltre>
        <div
          role="radiogroup"
          aria-label="Afficher"
          className="flex flex-wrap gap-2"
        >
          <ChoixDeFiltre
            pris={filtres.afficher === null}
            onClick={() => onFiltrer({ afficher: null })}
          >
            Tout
          </ChoixDeFiltre>
          {AFFICHAGES_A_CHOISIR.map((a) => (
            <ChoixDeFiltre
              key={a}
              pris={filtres.afficher === a}
              onClick={() => onFiltrer({ afficher: a })}
            >
              {MOT_D_AFFICHAGE[a]}
            </ChoixDeFiltre>
          ))}
        </div>

        {boites.length > 1 ? (
          <>
            <TitreDeFiltre>Boîte</TitreDeFiltre>
            <div
              role="radiogroup"
              aria-label="Boîte"
              className="flex flex-wrap gap-2"
            >
              <ChoixDeFiltre
                pris={filtres.boite === null}
                onClick={() => onFiltrer({ boite: null })}
              >
                Toutes
              </ChoixDeFiltre>
              {boites.map((b) => (
                <ChoixDeFiltre
                  key={b.id}
                  pris={filtres.boite === b.id}
                  onClick={() => onFiltrer({ boite: b.id })}
                >
                  {b.mot}
                </ChoixDeFiltre>
              ))}
            </div>
          </>
        ) : null}

        <TitreDeFiltre>Nature</TitreDeFiltre>
        <div
          role="radiogroup"
          aria-label="Nature"
          className="flex flex-wrap gap-2"
        >
          <ChoixDeFiltre
            pris={filtres.nature === null}
            onClick={() => onFiltrer({ nature: null })}
          >
            Toutes
          </ChoixDeFiltre>
          {NATURES_A_FILTRER.map((n) => (
            <ChoixDeFiltre
              key={n}
              pris={filtres.nature === n}
              onClick={() => onFiltrer({ nature: n })}
            >
              {motDeNature(n)}
            </ChoixDeFiltre>
          ))}
        </div>

        <TitreDeFiltre>Sujet</TitreDeFiltre>
        <div
          role="radiogroup"
          aria-label="Sujet"
          className="flex flex-wrap gap-2"
        >
          <ChoixDeFiltre
            pris={filtres.sujet === null}
            onClick={() => onFiltrer({ sujet: null })}
          >
            Avec ou sans
          </ChoixDeFiltre>
          {(["avec", "sans"] as const).map((p) => (
            <ChoixDeFiltre
              key={p}
              pris={filtres.sujet === p}
              onClick={() => onFiltrer({ sujet: p })}
            >
              {MOT_DE_PRESENCE[p]}
            </ChoixDeFiltre>
          ))}
        </div>

        <Button className="mt-1" onClick={() => onOpenChange(false)}>
          {restants === 0
            ? "Aucune conversation à afficher"
            : `Afficher ${compteDeConversations(restants).toLowerCase()}`}
        </Button>
        <Button
          variant="link"
          size="sm"
          className="-mt-2"
          onClick={() => onFiltrer(AUCUN_FILTRE)}
        >
          Tout effacer
        </Button>
      </SheetContent>
    </Sheet>
  );
}
