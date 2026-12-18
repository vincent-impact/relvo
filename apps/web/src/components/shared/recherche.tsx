"use client";

import { Search, ListFilter, X } from "lucide-react";
import { cn } from "@/lib/utils";

// La recherche et les filtres d'une liste (02-composants, « Chercher, puis
// filtrer »). Trois pièces, toujours dans cet ordre en tête de page :
//
//   - `BarreRecherche` : une pilule en verre, la loupe, le champ ;
//   - `BoutonFiltres`  : le bouton d'icône en verre à sa droite, qui ouvre la
//     feuille des filtres et porte le nombre de filtres posés ;
//   - `PastilleFiltre` : sous la recherche, un filtre posé — il se retire d'un
//     toucher, sans rouvrir la feuille.

export function BarreRecherche({
  value,
  onValueChange,
  onSubmit,
  placeholder,
  label,
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "value" | "onChange" | "onSubmit"> & {
  value: string;
  onValueChange: (value: string) => void;
  /** Entrée : la recherche part. Sans lui, la liste filtre au fil de la frappe. */
  onSubmit?: (value: string) => void;
  /** Ce qu'on cherche ici, dit aux lecteurs d'écran. */
  label: string;
}) {
  return (
    <div
      role="search"
      aria-label={label}
      data-slot="barre-recherche"
      className={cn(
        // Le champ où l'on tape devient blanc, cerclé de violet : le verre est
        // une règle hors couche, d'où le « ! ».
        "verre flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full px-3.5 text-secondaire focus-within:border-relvo! focus-within:bg-white! focus-within:shadow-[inset_0_0_0_1px_var(--relvo)]",
        className,
      )}
    >
      <Search aria-hidden className="size-[18px] flex-none" strokeWidth={2.2} />
      <input
        type="search"
        enterKeyHint="search"
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onSubmit?.(value);
        }}
        placeholder={placeholder}
        aria-label={label}
        // 16 px : en dessous, Safari zoome sur le champ au toucher.
        className="min-w-0 flex-1 border-none bg-transparent text-base text-encre outline-none placeholder:text-secondaire [&::-webkit-search-cancel-button]:hidden"
        {...props}
      />
      {value ? (
        <button
          type="button"
          aria-label="Effacer la recherche"
          onClick={() => {
            onValueChange("");
            onSubmit?.("");
          }}
          className="relative -mr-1.5 grid size-7 flex-none place-items-center rounded-full text-secondaire after:absolute after:-inset-2"
        >
          <X aria-hidden className="size-4" strokeWidth={2.4} />
        </button>
      ) : null}
    </div>
  );
}

export function BoutonFiltres({
  poses = 0,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "children"> & {
  /** Le nombre de filtres posés : il s'affiche, et se dit. */
  poses?: number;
}) {
  return (
    <button
      type="button"
      data-slot="bouton-filtres"
      aria-label={
        poses > 0
          ? `Filtrer : ${poses} filtre${poses > 1 ? "s" : ""} posé${poses > 1 ? "s" : ""}`
          : "Filtrer"
      }
      className={cn(
        "verre relative grid size-11 flex-none place-items-center rounded-(--rayon-champ) text-encre transition-transform duration-(--dur-presse) active:translate-y-px",
        className,
      )}
      {...props}
    >
      <ListFilter aria-hidden className="size-[22px]" strokeWidth={2.2} />
      {poses > 0 ? (
        <span
          aria-hidden
          className="chiffre absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-relvo px-[5px] text-[11px] text-white"
        >
          {poses}
        </span>
      ) : null}
    </button>
  );
}

export function PastilleFiltre({
  children,
  onRetirer,
  className,
}: {
  /** Le filtre posé, en un mot ou deux. */
  children?: string;
  onRetirer: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      data-slot="pastille-filtre"
      aria-pressed
      aria-label={`${children}. Retirer ce filtre`}
      onClick={onRetirer}
      className={cn(
        // 40 px de haut, 44 px de zone de toucher.
        "relative flex h-10 flex-none items-center gap-2 rounded-full bg-relvo-pale pr-3 pl-3.5 text-[13px] font-extrabold whitespace-nowrap text-relvo-texte transition-transform duration-(--dur-presse) after:absolute after:inset-x-0 after:-inset-y-0.5 active:translate-y-px",
        className,
      )}
    >
      {children}
      <X aria-hidden className="size-3" strokeWidth={2.8} />
    </button>
  );
}

// ── Dans une feuille « Filtrer » ─────────────────────────────────────────────
// Un filtre est un groupe titré de puces ; celle qui est prise est cerclée de
// violet. Chaque choix se pose aussitôt — la liste suit derrière la feuille.

/** Une puce d'une feuille de filtres : 40 px de haut. */
export const PUCE_DE_FILTRE =
  "flex h-10 flex-none items-center rounded-full text-[13px] font-bold transition-transform duration-(--dur-presse) active:translate-y-px";
export const PUCE_PRISE =
  "bg-relvo-pale text-relvo-texte shadow-[inset_0_0_0_1.5px_var(--relvo)]";
export const PUCE_LIBRE = "bg-fond-puce text-encre-feuille";

/** Le titre d'un groupe de filtres. */
export function TitreDeFiltre({ children }: { children: React.ReactNode }) {
  return (
    <p className="-mb-1.5 text-[12px] leading-[18px] font-extrabold text-discret">
      {children}
    </p>
  );
}

/** Un choix parmi ceux d'un filtre — dans un `role="radiogroup"`. */
export function ChoixDeFiltre({
  pris,
  onClick,
  children,
}: {
  pris: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={pris}
      onClick={onClick}
      className={cn(PUCE_DE_FILTRE, "px-3.5", pris ? PUCE_PRISE : PUCE_LIBRE)}
    >
      {children}
    </button>
  );
}
