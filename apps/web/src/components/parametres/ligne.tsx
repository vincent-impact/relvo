import Link from "next/link";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import { Chevron } from "@/components/parametres/icones";
import { WarningCircleTrait } from "@/components/shared/picto";
import { cn } from "@/lib/utils";

// UNE LIGNE DE RÉGLAGES (planches `M-Menu`, `M-Profil`) — en verre : une icône
// au trait dans un carré violet pâle, le nom de ce qu'elle ouvre, ce que cela
// tient en une ligne, un chevron. Elle POUSSE un écran : sa flèche y ramène.
// Quand elle DEMANDE L'ATTENTION (`M-Menu-Alerte`), sa phrase passe à l'ambre,
// en gras, derrière un point d'exclamation cerclé : c'est la phrase qui
// alerte, jamais une pastille de plus.

export const LIGNE_DE_REGLAGES =
  "verre pressable flex w-full items-center gap-3 rounded-(--rayon-ligne) text-left";

/**
 * Ce que la ligne MONTRE — son icône dans son carré, son nom, sa phrase —,
 * sans ce qui la rend touchable : une ligne peut pousser un écran, ouvrir une
 * feuille, ou ne rien ouvrir. `serree` : la ligne d'une messagerie, sur la
 * fiche d'une activité (planche `A-Fiche-Messageries`), un cran plus petite.
 */
export function CorpsDeLigne({
  icone,
  label,
  dire,
  alerte = false,
  serree = false,
  entiere = false,
}: {
  icone: React.ReactNode;
  label: string;
  dire: React.ReactNode;
  alerte?: boolean;
  serree?: boolean;
  /** La phrase se lit en entier, sur deux lignes s'il le faut. */
  entiere?: boolean;
}) {
  return (
    <>
      <span
        className={cn(
          "grid flex-none place-items-center bg-relvo-voile text-relvo",
          serree ? "size-10 rounded-[13px]" : "size-11 rounded-(--rayon-champ)",
        )}
      >
        {icone}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block truncate font-extrabold text-encre",
            serree
              ? "text-[15.5px] leading-[21px]"
              : "text-[16px] leading-[22px]",
          )}
        >
          {label}
        </span>
        {alerte ? (
          <span className="flex items-center gap-1.5 text-[12.5px] leading-[17px] font-extrabold text-attente-texte">
            <WarningCircleTrait aria-hidden className="size-[15px] flex-none" />
            <span className="truncate">{dire}</span>
          </span>
        ) : (
          <span
            className={cn(
              "block text-[12.5px] leading-[17px] text-secondaire",
              !entiere && "truncate",
            )}
          >
            {dire}
          </span>
        )}
      </span>
    </>
  );
}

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
      <CorpsDeLigne icone={icone} label={label} dire={dire} alerte={alerte} />
      {fin}
      <Chevron />
    </Link>
  );
}
