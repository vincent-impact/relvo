"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { initialsFor } from "@/lib/display";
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

// LA FEUILLE « FILTRER » DE LA PAGE SUJETS (M39.5, planches `W-Filtres`,
// `W-Filtres-Toutes`) — trois filtres : un contact, un dossier, un état. Le
// dossier ne se propose que dans UNE activité : sur « Toutes », la feuille dit
// pourquoi. Chaque choix se pose aussitôt — la liste suit derrière la
// feuille — et le bouton dit ce qu'il reste à voir.

/** Combien de contacts la feuille montre avant qu'on en cherche un. */
const CONTACTS_MONTRES = 6;

const PUCE =
  "flex h-10 flex-none items-center rounded-full text-[13px] font-bold transition-transform duration-(--dur-presse) active:translate-y-px";
const PRISE =
  "bg-relvo-pale text-relvo-texte shadow-[inset_0_0_0_1.5px_var(--relvo)]";
const LIBRE = "bg-fond-puce text-encre-feuille";

function Titre({ children }: { children: React.ReactNode }) {
  return (
    <p className="-mb-1.5 text-[12px] leading-[18px] font-extrabold text-discret">
      {children}
    </p>
  );
}

function Choix({
  pris,
  onClick,
  children,
}: {
  pris: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={pris}
      onClick={onClick}
      className={cn(PUCE, "px-3.5", pris ? PRISE : LIBRE)}
    >
      {children}
    </button>
  );
}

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
  // Sans recherche : les plus présents, et celui qui est posé, toujours.
  const montres = q
    ? contacts.filter((c) => normaliser(c.name).includes(q))
    : contacts.filter(
        (c, i) => i < CONTACTS_MONTRES || c.id === filtres.contact,
      );

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[88dvh] overflow-y-auto">
        <div className="flex min-h-11 items-center pr-14">
          <SheetTitle>Filtrer</SheetTitle>
          <SheetDescription className="sr-only">
            Filtrer les sujets par contact, par dossier ou par état
          </SheetDescription>
        </div>

        <Titre>Contact</Titre>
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
                      PUCE,
                      "max-w-full gap-2 pr-3.5 pl-1.5",
                      pris ? PRISE : LIBRE,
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
          </>
        ) : (
          <p className="rounded-(--rayon-bloc) bg-fond-puce/60 px-3.5 py-3 text-[13.5px] leading-[19px] text-discret">
            Aucun de ces sujets ne nomme un contact.
          </p>
        )}

        <Titre>{hote ? `Dossier · ${hote.name}` : "Dossier"}</Titre>
        {hote ? (
          <div
            role="radiogroup"
            aria-label={`Dossier · ${hote.name}`}
            className="flex flex-wrap gap-2"
          >
            <Choix
              pris={filtres.dossier === null}
              onClick={() => onFiltrer({ dossier: null })}
            >
              Tous
            </Choix>
            {hote.dossiers.map((d) => (
              <Choix
                key={d.id}
                pris={filtres.dossier === d.id}
                onClick={() => onFiltrer({ dossier: d.id })}
              >
                {d.name}
              </Choix>
            ))}
            <Choix
              pris={filtres.dossier === SANS_DOSSIER}
              onClick={() => onFiltrer({ dossier: SANS_DOSSIER })}
            >
              Sans dossier
            </Choix>
          </div>
        ) : (
          <p className="rounded-(--rayon-bloc) bg-fond-puce/60 px-3.5 py-3 text-[13.5px] leading-[19px] text-discret">
            Les dossiers sont propres à chaque activité : choisissez-en une, en
            haut de la page, pour filtrer par dossier.
          </p>
        )}

        <Titre>État</Titre>
        <div
          role="radiogroup"
          aria-label="État"
          className="flex flex-wrap gap-2"
        >
          <Choix
            pris={filtres.etat === null}
            onClick={() => onFiltrer({ etat: null })}
          >
            Tous
          </Choix>
          {ETATS_A_FILTRER.map((etat) => (
            <Choix
              key={etat}
              pris={filtres.etat === etat}
              onClick={() => onFiltrer({ etat })}
            >
              {MOT_ETAT_DE_SUJET[etat]}
            </Choix>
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
