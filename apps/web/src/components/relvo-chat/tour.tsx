import { Check } from "lucide-react";
import { RelvoLogo } from "@/components/layout/relvo-logo";
import { cn } from "@/lib/utils";

// LES PIÈCES D'UN FIL AVEC RELVO (M43.1, M43.2, planches `R-Fil`, `R-Echange`,
// `R-Action`) — les mêmes dans l'échange du dirigeant et dans un échange de
// Relvo : ce qu'on écrit est une bulle violette, à droite ; ce que Relvo dit se
// lit à nu sous son étiquette ; ce qu'il a FAIT ou ce qu'il DEMANDE tient dans
// un bloc violet cerné — le seul fond qu'il porte.

/** Un tour de Relvo : son étiquette, puis ce qu'il dit et ce qu'il montre. */
export function TourDeRelvo({
  label = "Relvo",
  children,
}: {
  /** Le nom de la zone pour les lecteurs d'écran. */
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={label} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <RelvoLogo size={22} className="text-relvo" title="" />
        <span className="text-[12px] leading-4 font-extrabold text-relvo-texte">
          Relvo
        </span>
      </div>
      {children}
    </section>
  );
}

/** Une phrase de Relvo : à nu, à la taille de ce qu'on lui écrit. */
export function Phrase({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p className={cn("text-[15px] leading-[22px] text-encre", className)}>
      {children}
    </p>
  );
}

/** Ce que le dirigeant a écrit, ou répondu. */
export function BulleDuDirigeant({ children }: { children: React.ReactNode }) {
  return (
    <p className="max-w-[82%] self-end rounded-[20px_20px_4px_20px] bg-relvo px-3.5 py-2.5 text-[15px] leading-[21px] break-words whitespace-pre-line text-white">
      {children}
    </p>
  );
}

/** Trois points qui respirent : Relvo travaille. */
export function Respire({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "respire inline-flex items-center gap-[3px] align-middle text-relvo",
        className,
      )}
      aria-hidden
    >
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-[4px] rounded-full bg-current" />
      ))}
    </span>
  );
}

/**
 * Ce que Relvo est EN TRAIN de faire : un anneau qui tourne, et la phrase —
 * « Je regarde le sujet Ouverture Nîmes… ». Les points de suspension sont les
 * siens.
 */
export function EnTrainDe({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-[13px] leading-[18px] text-secondaire">
      <span
        aria-hidden
        className="size-3.5 flex-none animate-spin rounded-full border-2 border-relvo/25 border-t-relvo"
      />
      <span className="min-w-0">{children}…</span>
    </p>
  );
}

/** Une ligne discrète du fil : ce que Relvo a cherché, ce qui n'est plus là. */
export function Discret({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[13px] leading-[18px] text-secondaire">{children}</p>
  );
}

/** Ce que Relvo liste et que le produit n'a pas en lignes : une carte de verre, un filet entre ses rangs. */
export function CarteDeLignes({ children }: { children: React.ReactNode }) {
  return (
    <div className="verre divide-y divide-contour-clair overflow-hidden rounded-(--rayon-ligne)">
      {children}
    </div>
  );
}

/** Le bloc violet cerné : ce que Relvo a fait, ce qu'il demande, où il en est. */
export const BLOC_VIOLET =
  "rounded-(--rayon-ligne) border-[1.5px] border-relvo-filet bg-relvo-voile";

/** Ce qui se touche dans un tour de Relvo : une pilule cernée de violet. */
export const PILULE =
  "inline-flex h-9 items-center rounded-full border-[1.5px] border-relvo-filet px-3.5 text-[13px] font-extrabold text-relvo-texte active:bg-relvo-pale disabled:opacity-50";

/**
 * Un GESTE de Relvo : la coche, la phrase de ce qu'il a fait, et dessous ce
 * qu'on peut en faire — le voir, l'annuler — en pilules.
 */
export function BlocDAction({
  phrase,
  children,
}: {
  phrase: React.ReactNode;
  /** Les pilules du geste ; sans elles, le bloc ne dit que ce qui est fait. */
  children?: React.ReactNode;
}) {
  return (
    <div className={cn(BLOC_VIOLET, "flex gap-2.5 py-3 pr-3.5 pl-3.5")}>
      <Check
        className="mt-[3px] size-4 flex-none text-relvo"
        strokeWidth={3}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="text-[14px] leading-5 font-bold text-encre">{phrase}</p>
        {children ? (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {children}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Trois points violets, plus gros : une ligne ou une carte où Relvo travaille. */
export function PointsVivants({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "respire inline-flex flex-none items-center gap-1 text-relvo",
        className,
      )}
      aria-hidden
    >
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1.5 rounded-full bg-current" />
      ))}
    </span>
  );
}

/** La barre de ce qui est fait, quand Relvo sait combien il y a à faire. */
export function BarreDAvancement({
  part,
  label,
  className,
}: {
  /** De 0 à 1. */
  part: number;
  /** Ce que la barre mesure, pour les lecteurs d'écran. */
  label: string;
  className?: string;
}) {
  const pourcent = Math.round(part * 100);
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pourcent}
      className={cn(
        "block h-[5px] overflow-hidden rounded-full bg-relvo/18",
        className,
      )}
    >
      <span
        className="block h-full rounded-full bg-relvo"
        style={{ width: `${pourcent}%` }}
      />
    </span>
  );
}
