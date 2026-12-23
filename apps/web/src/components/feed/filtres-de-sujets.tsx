"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import {
  ChoixDeFiltre,
  PUCE_DE_FILTRE,
  PUCE_LIBRE,
  PUCE_PRISE,
  TitreDeFiltre,
} from "@/components/shared/recherche";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { initialsFor } from "@/lib/display";
import { folderVisual } from "@/lib/folders";
import { MOT_ETAT_DE_SUJET } from "@/lib/sujet-ligne";
import {
  type ActiviteDeSujets,
  type ContactDeSujets,
  type FiltresDeSujets,
  AUCUN_FILTRE,
  ETATS_A_FILTRER,
  SANS_DOSSIER,
  compteDeSujets,
  normaliser,
} from "@/lib/sujets";
import { cn } from "@/lib/utils";

// LA FEUILLE « FILTRER » DE LA PAGE SUJETS (M39.5) — trois filtres : un
// contact, un dossier, un état. Elle ne montre que ce qui sert :
//  - le CONTACT se cherche — aucun n'est proposé d'avance ; seul celui qui
//    est posé se montre, pour se retirer ;
//  - le DOSSIER ne se propose que dans UNE activité : sur « Toutes », la
//    feuille n'en parle pas. Chaque dossier porte son icône, à la couleur de
//    l'activité, comme partout où un dossier se nomme ;
//  - l'ÉTAT.
// Chaque choix se pose aussitôt — la liste suit derrière la feuille — et le
// bouton dit ce qu'il reste à voir.

/** Combien de contacts une recherche montre au plus. */
const CONTACTS_TROUVES = 8;

export function FiltresDeSujetsSheet({
  open,
  onOpenChange,
  filtres,
  onFiltrer,
  contacts,
  hote,
  restants,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filtres: FiltresDeSujets;
  /** Poser, changer ou retirer un filtre : la liste suit aussitôt. */
  onFiltrer: (filtres: Partial<FiltresDeSujets>) => void;
  /** Les contacts des sujets qu'on regarde, les plus présents d'abord. */
  contacts: readonly ContactDeSujets[];
  /** L'activité dont on propose les dossiers — aucune sur « Toutes ». */
  hote: ActiviteDeSujets | null;
  /** Ce que les filtres laissent dans la liste ouverte. */
  restants: number;
}) {
  const [cherche, setCherche] = useState("");
  const q = normaliser(cherche);
  // Sans recherche : rien que celui qui est posé. On cherche : ceux qui
  // portent ce nom, les plus présents d'abord.
  const montres = q
    ? contacts
        .filter((c) => normaliser(c.name).includes(q))
        .slice(0, CONTACTS_TROUVES)
    : contacts.filter((c) => c.id === filtres.contact);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[88dvh] overflow-y-auto">
        <div className="flex min-h-11 items-center pr-14">
          <SheetTitle>Filtrer</SheetTitle>
          <SheetDescription className="sr-only">
            Filtrer les sujets par contact, par dossier ou par état
          </SheetDescription>
        </div>

        <TitreDeFiltre>Contact</TitreDeFiltre>
        {contacts.length > 0 ? (
          <>
            <label className="flex h-11 items-center gap-2 rounded-full bg-fond-puce px-3.5 text-discret">
              <Search
                aria-hidden
                className="size-[18px] flex-none"
                strokeWidth={2.2}
              />
              <input
                type="search"
                value={cherche}
                onChange={(e) => setCherche(e.target.value)}
                placeholder="Chercher un contact"
                aria-label="Chercher un contact"
                // 16 px : en dessous, Safari zoome sur le champ au toucher.
                className="min-w-0 flex-1 border-none bg-transparent text-base text-encre-feuille outline-none placeholder:text-discret [&::-webkit-search-cancel-button]:hidden"
              />
            </label>
            {montres.length > 0 || q ? (
              <div className="-mt-1 flex flex-wrap gap-2">
                {montres.map((c) => {
                  const pris = c.id === filtres.contact;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={pris}
                      onClick={() => onFiltrer({ contact: pris ? null : c.id })}
                      className={cn(
                        PUCE_DE_FILTRE,
                        "max-w-full gap-2 pr-3.5 pl-1.5",
                        pris ? PUCE_PRISE : PUCE_LIBRE,
                      )}
                    >
                      <span
                        aria-hidden
                        className="grid size-7 flex-none place-items-center rounded-full bg-white text-[10.5px] font-extrabold text-encre-feuille"
                      >
                        {initialsFor(c.name) ?? "?"}
                      </span>
                      <span className="truncate">{c.name}</span>
                    </button>
                  );
                })}
                {montres.length === 0 ? (
                  <p className="py-2 text-[13.5px] leading-[19px] text-discret">
                    Aucun contact à ce nom parmi ces sujets.
                  </p>
                ) : null}
              </div>
            ) : null}
          </>
        ) : (
          <p className="rounded-(--rayon-bloc) bg-fond-puce/60 px-3.5 py-3 text-[13.5px] leading-[19px] text-discret">
            Aucun de ces sujets ne nomme un contact.
          </p>
        )}

        {/* Les dossiers sont propres à une activité : sur « Toutes », il n'y
            a rien à proposer, et la feuille n'en parle pas. */}
        {hote ? (
          <>
            <TitreDeFiltre>{`Dossier · ${hote.name}`}</TitreDeFiltre>
            <div
              role="radiogroup"
              aria-label={`Dossier · ${hote.name}`}
              className="flex flex-wrap gap-2"
            >
              <ChoixDeFiltre
                pris={filtres.dossier === null}
                onClick={() => onFiltrer({ dossier: null })}
              >
                Tous
              </ChoixDeFiltre>
              {hote.dossiers.map((d) => {
                const visuel = folderVisual({
                  color: hote.color,
                  icon: d.icon,
                });
                return (
                  <ChoixDeFiltre
                    key={d.id}
                    pris={filtres.dossier === d.id}
                    onClick={() => onFiltrer({ dossier: d.id })}
                  >
                    <visuel.icon
                      aria-hidden
                      className="mr-1.5 -ml-0.5 size-[17px] flex-none"
                      style={{ color: visuel.color }}
                    />
                    {d.name}
                  </ChoixDeFiltre>
                );
              })}
              <ChoixDeFiltre
                pris={filtres.dossier === SANS_DOSSIER}
                onClick={() => onFiltrer({ dossier: SANS_DOSSIER })}
              >
                Sans dossier
              </ChoixDeFiltre>
            </div>
          </>
        ) : null}

        <TitreDeFiltre>État</TitreDeFiltre>
        <div
          role="radiogroup"
          aria-label="État"
          className="flex flex-wrap gap-2"
        >
          <ChoixDeFiltre
            pris={filtres.etat === null}
            onClick={() => onFiltrer({ etat: null })}
          >
            Tous
          </ChoixDeFiltre>
          {ETATS_A_FILTRER.map((etat) => (
            <ChoixDeFiltre
              key={etat}
              pris={filtres.etat === etat}
              onClick={() => onFiltrer({ etat })}
            >
              {MOT_ETAT_DE_SUJET[etat]}
            </ChoixDeFiltre>
          ))}
        </div>

        <Button className="mt-1" onClick={() => onOpenChange(false)}>
          {restants === 0
            ? "Aucun sujet à afficher"
            : `Afficher ${compteDeSujets(restants).toLowerCase()}`}
        </Button>
        <Button
          variant="link"
          size="sm"
          className="-mt-2"
          onClick={() =>
            onFiltrer({
              contact: AUCUN_FILTRE.contact,
              dossier: AUCUN_FILTRE.dossier,
              etat: AUCUN_FILTRE.etat,
            })
          }
        >
          Tout effacer
        </Button>
      </SheetContent>
    </Sheet>
  );
}
