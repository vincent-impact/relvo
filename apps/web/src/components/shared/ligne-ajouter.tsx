import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

// La ligne « Ajouter … » (02-composants, « Ajouter, en première ligne »). La
// première ligne d'une liste : un cadre en pointillé, le « + » dans sa zone de
// 44 px, le mot en violet parce qu'il se touche. Une seule forme partout — on
// ne cherche pas où créer.
//
// `LigneAjouter` est un bouton. Quand la ligne mène à une page, un lien prend
// `ligneAjouterClasses` et `LigneAjouterContenu` : la forme reste la même.
// Dans une feuille, l'invitation tient dans une puce : `puceAjouterClasses`.

export const ligneAjouterClasses =
  "flex h-13 w-full items-center gap-1 rounded-(--rayon-bloc) border-[1.5px] border-dashed border-contour-doux pl-0.5 pr-4 text-left text-[15px] font-bold text-relvo-texte transition-transform duration-(--dur-presse) active:translate-y-px disabled:opacity-50";

/**
 * La même invitation, en petit : la PUCE « + … » d'une feuille (« Ajouter à un
 * sujet », « Dossier », « Interlocuteur »). Vide, elle est en pointillé ; le
 * choix fait, elle se remplit.
 */
export const puceAjouterClasses =
  "flex h-11 min-w-0 items-center gap-1.5 rounded-full border-[1.5px] border-dashed border-contour-doux px-3.5 text-[13px] font-bold text-discret";

export function LigneAjouterContenu({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <span aria-hidden className="grid size-11 flex-none place-items-center">
        <Plus className="size-[22px]" strokeWidth={2.4} />
      </span>
      <span className="min-w-0 truncate">{children}</span>
    </>
  );
}

export function LigneAjouter({
  children,
  className,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="ligne-ajouter"
      className={cn(ligneAjouterClasses, className)}
      {...props}
    >
      <LigneAjouterContenu>{children}</LigneAjouterContenu>
    </button>
  );
}
