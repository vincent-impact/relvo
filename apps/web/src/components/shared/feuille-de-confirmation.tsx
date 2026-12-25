"use client";

import { useRef } from "react";
import { Loader2Icon } from "lucide-react";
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
//
// UN GESTE EN COURS SE VOIT : son bouton tourne, et dit ce qu'il fait quand on
// le lui donne (`enCoursMot`) ; un geste long dit d'attendre (`attente`), à la
// place du lien qui renonce — on ne renonce plus à ce qui est parti.

export function FeuilleDeConfirmation({
  open,
  onOpenChange,
  question,
  phrase,
  confirmer,
  garder,
  ton = "ordinaire",
  enCours = false,
  enCoursMot,
  attente,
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
  /** Ce que le bouton dit pendant le geste : « Retrait en cours… ». */
  enCoursMot?: string;
  /** Pour un geste long : ce qu'on dit pendant qu'il travaille. */
  attente?: string;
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
          aria-busy={enCours}
          className={cn(ton === "efface" && "bg-urgent")}
        >
          {enCours ? (
            <Loader2Icon aria-hidden className="animate-spin" />
          ) : null}
          {enCours && enCoursMot ? enCoursMot : confirmer}
        </Button>
        {enCours && attente ? (
          <p
            role="status"
            className="flex min-h-12 items-center justify-center px-2 text-center text-[13.5px] leading-[19px] text-secondaire"
          >
            {attente}
          </p>
        ) : (
          <Button
            variant="link"
            disabled={enCours}
            onClick={() => onOpenChange(false)}
            className="h-12 text-[15px]"
          >
            {garder}
          </Button>
        )}
      </SheetContent>
    </Sheet>
  );
}
