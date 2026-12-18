"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

// LA CONFIRMATION, EN FEUILLE DU BAS (02-composants, « La feuille du bas » ;
// planches `S-Geste-Confirmer`, `S-Termines-Supprimer`). Elle ne s'ouvre que
// quand un geste COÛTE : sa question nomme ce sur quoi il porte, sa phrase dit
// ce qu'il coûte — un nombre, une conséquence —, son bouton principal redit le
// geste, et dessous un lien garde les choses comme elles sont. Fermer la
// feuille, c'est garder.

export function FeuilleDeConfirmation({
  open,
  onOpenChange,
  question,
  phrase,
  confirmer,
  garder,
  ton = "ordinaire",
  enCours = false,
  onConfirmer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** « Terminer « Ouverture Nîmes » ? » */
  question: string;
  /** Ce que le geste coûte : « Il reste 3 tâches à faire dans ce sujet. » */
  phrase: string;
  /** Le bouton principal : il redit le geste. */
  confirmer: string;
  /** Le lien qui renonce : « Garder en cours ». */
  garder: string;
  /** `efface` : le geste ne s'annule pas — le bouton est rouge. */
  ton?: "ordinaire" | "efface";
  enCours?: boolean;
  onConfirmer: () => void;
}) {
  // Le regard se pose sur la question, pas sur le bouton : un geste qui coûte
  // ne se confirme pas d'une touche Entrée partie trop vite.
  const titre = useRef<HTMLHeadingElement>(null);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        role="alertdialog"
        initialFocus={titre}
        className="gap-2.5"
      >
        <SheetTitle
          ref={titre}
          tabIndex={-1}
          className="mt-2 text-[22px] tracking-[-0.01em] outline-none"
        >
          {question}
        </SheetTitle>
        <SheetDescription className="mb-2.5 text-[15px] leading-[22px] text-secondaire">
          {phrase}
        </SheetDescription>
        <Button
          disabled={enCours}
          onClick={onConfirmer}
          className={cn(ton === "efface" && "bg-urgent")}
        >
          {confirmer}
        </Button>
        <Button
          variant="link"
          disabled={enCours}
          onClick={() => onOpenChange(false)}
          className="h-12 text-[15px]"
        >
          {garder}
        </Button>
      </SheetContent>
    </Sheet>
  );
}
