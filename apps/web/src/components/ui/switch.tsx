"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";

import { cn } from "@/lib/utils";

// L'interrupteur (02-composants). Une seule taille : 50 × 30, un disque blanc
// de 24. Allumé, il est violet ; éteint, gris — jamais un dégradé. Sa zone de
// toucher déborde (`after:`) jusqu'à 44 px de haut.

function Switch({ className, ...props }: SwitchPrimitive.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer group/switch relative inline-flex h-[30px] w-[50px] shrink-0 items-center rounded-full transition-[background-color,box-shadow] outline-none after:absolute after:-inset-x-2 after:-inset-y-[7px] focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 data-checked:bg-relvo data-unchecked:bg-eteint data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-6 rounded-full bg-white transition-transform data-checked:translate-x-[23px] data-unchecked:translate-x-[3px]"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
