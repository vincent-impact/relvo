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

export { Checkbox };
