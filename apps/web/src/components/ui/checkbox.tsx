"use client";

import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { CheckIcon } from "lucide-react";

import { cn } from "@/lib/utils";

// La case à cocher (02-composants, « La case est carrée »). Carrée à coins
// arrondis, sur tous les écrans : 24 px, un bord de 2 px ; cochée, elle est
// violette pleine avec sa coche blanche. Sa zone de toucher fait 44 px
// (`after:`), même si la case en fait 24.

function Checkbox({ className, ...props }: CheckboxPrimitive.Root.Props) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer relative flex size-6 shrink-0 items-center justify-center rounded-(--rayon-case) border-2 border-contour transition-[background-color,border-color,box-shadow] duration-(--dur-presse) outline-none after:absolute after:-inset-3 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive data-checked:border-relvo data-checked:bg-relvo data-checked:text-white",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current transition-none [&>svg]:size-3.5"
      >
        <CheckIcon strokeWidth={3} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

/**
 * Le dessin de la case, sans son geste : pour une ligne qui est ELLE-MÊME la
 * case à cocher (`role="checkbox"` sur la ligne — un message à ranger, une
 * réponse à Relvo). Le carré n'y est qu'un témoin ; il est écrit ici pour
 * qu'il n'y ait qu'une case dans l'application.
 */
function CaseTemoin({
  coche,
  className,
}: {
  coche: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      data-slot="case-temoin"
      className={cn(
        "grid size-6 flex-none place-items-center rounded-(--rayon-case) border-2 transition-[background-color,border-color] duration-(--dur-presse)",
        coche
          ? "border-relvo bg-relvo text-white"
          : "border-contour text-transparent",
        className,
      )}
    >
      <CheckIcon className="size-3.5" strokeWidth={3} />
    </span>
  );
}

export { CaseTemoin, Checkbox };
