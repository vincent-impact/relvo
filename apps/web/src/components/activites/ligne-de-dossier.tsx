import Link from "next/link";
import { DotsSixVertical, Folder } from "@/components/shared/picto";
import { folderVisual } from "@/lib/folders";
import { compteDeSujets } from "@/lib/sujets";

// LA LIGNE D'UN DOSSIER, dans l'espace de construction (planches `A-Arbre`,
// `A-Fiche-Dossiers`) — en verre : sa tranche à la couleur de SON ACTIVITÉ,
// avec son icône à lui (`A-Couleur`), son nom, ses sujets en cours. La ligne
// ouvre la page Sujets filtrée sur lui. Quand le dossier peut changer
// d'activité, elle porte une POIGNÉE — six points : la toucher ouvre la feuille
// « Changer d'activité ». La poignée est à côté du lien, jamais dedans.

export function LigneDeDossier({
  href,
  nom,
  icone,
  couleur,
  enCours,
  poignee,
}: {
  href: string;
  nom: string;
  icone: string | null;
  couleur: string;
  enCours: number;
  /** Le dossier peut changer d'activité : ce que la poignée dit, ce qu'elle ouvre. */
  poignee?: { mot: string; onToucher: () => void };
}) {
  const Icone = icone ? folderVisual({ icon: icone }).icon : Folder;
  return (
    <div className="verre flex h-[52px] items-center overflow-hidden rounded-(--rayon-ligne)">
      <Link
        href={href}
        // Un lien se laisserait emporter par la souris : c'est la ligne qu'on tient.
        draggable={false}
        className="flex min-w-0 flex-1 items-center gap-3 self-stretch pr-3 active:opacity-80"
      >
        <span
          aria-hidden
          className="grid w-[38px] flex-none place-items-center self-stretch text-white"
          style={{ background: couleur }}
        >
          <Icone className="size-[18px]" />
        </span>
        <span className="min-w-0 flex-1 truncate text-[16px] font-extrabold text-encre">
          {nom}
        </span>
        <span className="flex-none text-[12px] text-secondaire">
          {compteDeSujets(enCours)}
        </span>
      </Link>
      {poignee ? (
        <button
          type="button"
          aria-label={poignee.mot}
          onClick={poignee.onToucher}
          className="-ml-1.5 grid w-10 flex-none place-items-center self-stretch text-contour"
        >
          <DotsSixVertical aria-hidden className="size-5" />
        </button>
      ) : null}
    </div>
  );
}
