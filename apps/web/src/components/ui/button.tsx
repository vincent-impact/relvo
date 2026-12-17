import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// Le bouton (02-composants, « Un seul bouton principal »). `default` EST le
// bouton principal : un aplat violet, texte blanc, pilule de 52 px — il n'y en
// a pas d'autre. Les variantes qui suivent ne sont pas des boutons principaux
// d'une autre couleur : un bouton secondaire (blanc cerclé), un bouton d'icône
// (en verre sur la page, gris dans une feuille), un geste qui efface (le mot en
// rouge, sans fond), un lien.
//
// Pas de `hover:` : le produit est tactile, un survol s'y déclenche au toucher
// et reste collé. Ce qui se presse s'enfonce d'un pixel.

const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding font-bold whitespace-nowrap transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-(--dur-presse) outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "bg-relvo font-extrabold text-white",
        outline:
          "bg-white text-encre-feuille shadow-[inset_0_0_0_1.5px_var(--contour-clair)]",
        secondary: "bg-fond-puce text-encre-feuille",
        verre: "verre text-encre",
        ghost: "text-encre",
        destructive: "text-urgent",
        link: "text-relvo-texte",
      },
      size: {
        default: "h-13 gap-2 px-5 text-base",
        lg: "h-13 gap-2 px-5 text-base",
        sm: "h-11 gap-1.5 px-4 text-sm",
        // 36 px de haut, 44 px de zone de toucher.
        xs: "h-9 gap-1 px-3.5 text-[13px] after:absolute after:-inset-y-1 after:inset-x-0",
        icon: "size-11 rounded-(--rayon-champ)",
        "icon-lg": "size-11",
        "icon-sm": "size-9 after:absolute after:-inset-1",
        "icon-xs":
          "size-7 after:absolute after:-inset-2 [&_svg:not([class*='size-'])]:size-3.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
