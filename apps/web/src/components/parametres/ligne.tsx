import Link from "next/link";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import { Chevron } from "@/components/parametres/icones";
import { cn } from "@/lib/utils";

// UNE LIGNE DE RÉGLAGES (planches `M-Menu`, `M-Profil`) — en verre : une icône
// au trait dans un carré violet pâle, le nom de ce qu'elle ouvre, ce que cela
// tient en une ligne, un chevron. Elle POUSSE un écran : sa flèche y ramène.

export const LIGNE_DE_REGLAGES =
  "verre pressable flex w-full items-center gap-3 rounded-(--rayon-ligne) text-left";

export function LigneDeReglages({
  href,
  icone,
  label,
  dire,
  alerte = false,
  fin,
  className,
}: {
  href: string;
  icone: React.ReactNode;
  label: string;
  /** Ce que la page tient, en une ligne. */
  dire: React.ReactNode;
  /** La ligne demande l'attention : sa phrase passe à l'ambre. */
  alerte?: boolean;
  /** Avant le chevron : une pastille qui compte. */
  fin?: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      transitionTypes={[ECRAN_POUSSE]}
      className={cn(LIGNE_DE_REGLAGES, "min-h-16 px-3 py-2.5", className)}
    >
      <span className="grid size-11 flex-none place-items-center rounded-(--rayon-champ) bg-relvo-voile text-relvo">
        {icone}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] leading-[22px] font-extrabold text-encre">
          {label}
        </span>
        <span
          className={cn(
            "block truncate text-[12.5px] leading-[17px]",
            alerte ? "font-extrabold text-attente-texte" : "text-secondaire",
          )}
        >
          {dire}
        </span>
      </span>
      {fin}
      <Chevron />
    </Link>
  );
}
