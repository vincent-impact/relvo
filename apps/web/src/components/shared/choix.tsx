import { cn } from "@/lib/utils";

// UN CHOIX DANS UNE FEUILLE (planches `S-Creer-Sujet-Choix`, `F-Ranger`) — une
// carte bordée, une ligne par possibilité : un bouton radio rond, ce qui la
// reconnaît dans 30 px (la tuile d'un dossier, le point d'une activité — rien
// pour « Sans… »), son nom. Celle qui est prise a le rond plein de violet et
// le nom en gras. La carte se pose dans un `role="radiogroup"` nommé.

/** La carte : à poser sur le `radiogroup`. */
export const CARTE_DE_CHOIX =
  "overflow-hidden rounded-(--rayon-bloc) border border-filet";

function Rond({ pris }: { pris: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "size-5 flex-none rounded-full",
        pris ? "border-[6px] border-relvo" : "border-2 border-contour",
      )}
    />
  );
}

export function LigneDeChoix({
  pris,
  onChoisir,
  tuile,
  haute = false,
  disabled = false,
  children,
}: {
  pris: boolean;
  onChoisir: () => void;
  /** Ce qui précède le nom, dans 30 px — vide pour « Sans… ». */
  tuile?: React.ReactNode;
  /** 54 px au lieu de 50 : la feuille n'a que ce choix à montrer. */
  haute?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={pris}
      disabled={disabled}
      onClick={onChoisir}
      className={cn(
        "flex w-full items-center gap-3 border-t border-filet px-3.5 text-left text-[15px] text-encre-feuille first:border-t-0 active:bg-fond-puce",
        haute ? "h-[54px]" : "h-[50px]",
        pris ? "font-bold" : "font-semibold",
      )}
    >
      <Rond pris={pris} />
      <span
        aria-hidden
        className="grid size-[30px] flex-none place-items-center"
      >
        {tuile}
      </span>
      <span className="min-w-0 truncate">{children}</span>
    </button>
  );
}
