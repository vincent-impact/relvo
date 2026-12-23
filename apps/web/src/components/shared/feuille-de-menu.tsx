"use client";

import { X } from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { type Picto } from "@/components/shared/picto";
import { cn } from "@/lib/utils";

// LA FEUILLE « AUTRES ACTIONS » (planches `F-Menu`, `P-Menu`) — ce qu'ouvre le
// bouton aux trois points d'un en-tête : une feuille du bas au nom de ce qu'on
// regarde, et ce qu'on peut en faire, UNE LIGNE PAR GESTE — son pictogramme,
// son mot. Un geste qui détruit est en rouge. Écrite une fois, pour la fiche
// d'un sujet et la page d'une conversation.

export type LigneDeMenu = {
  cle: string;
  mot: string;
  picto: Picto;
  /** Un geste qui jette : en rouge. */
  danger?: boolean;
  onChoisir: () => void;
};

/**
 * La tête d'une feuille : son titre sur une ligne, et la croix qui la ferme.
 * `entier` : le titre est une adresse, qui se lit en entier — il passe à la
 * ligne plutôt que de se couper.
 */
export function TeteDeFeuille({
  titre,
  entier = false,
}: {
  titre: string;
  entier?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <SheetTitle
        className={cn(
          "min-w-0 text-[20px] leading-[26px] font-extrabold text-encre-feuille",
          entier ? "break-words" : "truncate",
        )}
      >
        {titre}
      </SheetTitle>
      <SheetClose
        type="button"
        aria-label="Fermer"
        className="grid size-11 flex-none place-items-center rounded-full bg-fond-puce text-encre-feuille"
      >
        <X className="size-5" strokeWidth={2.4} />
      </SheetClose>
    </div>
  );
}

/** Les gestes, en lignes dans un cadre. */
export function LignesDeMenu({ lignes }: { lignes: readonly LigneDeMenu[] }) {
  return (
    <div className="overflow-hidden rounded-(--rayon-bloc) border border-filet">
      {lignes.map(({ cle, mot, picto: Icone, danger, onChoisir }) => (
        <button
          key={cle}
          type="button"
          onClick={onChoisir}
          className={cn(
            "flex h-[54px] w-full items-center gap-3.5 border-t border-filet px-3.5 text-left text-[15px] font-bold first:border-t-0 active:bg-fond-puce",
            danger ? "text-urgent" : "text-encre-feuille",
          )}
        >
          <Icone aria-hidden className="size-5 flex-none" />
          <span className="min-w-0 truncate">{mot}</span>
        </button>
      ))}
    </div>
  );
}

export function FeuilleDeMenu({
  open,
  onOpenChange,
  titre,
  description,
  lignes,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titre: string;
  /** Ce que la feuille propose, pour un lecteur d'écran. */
  description: string;
  lignes: readonly LigneDeMenu[];
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" showCloseButton={false}>
        <SheetDescription className="sr-only">{description}</SheetDescription>
        <div className="flex flex-col gap-3.5">
          <TeteDeFeuille titre={titre} />
          <LignesDeMenu lignes={lignes} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
