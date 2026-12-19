"use client";

import { Folder } from "@/components/shared/picto";
import { FOLDER_ICONS, folderVisual } from "@/lib/folders";
import { cn } from "@/lib/utils";

// CE QU'ON SAISIT D'UN DOSSIER (M45.7, M46.4 ; planches `A-Creer-Dossier`,
// `B-Activite-5-Ajout`, `B-Activite-5-Icone`) — les deux pièces que partagent
// la feuille « Nouveau dossier » de l'espace de construction et celles du
// parcours « Créer une activité » :
//
// • son NOM, derrière la tuile de son icône à la couleur de l'activité ;
// • son ICÔNE, dans la grille du jeu de dossiers.
//
// Un dossier n'a pas de couleur : la tuile porte celle de son activité.

/** L'icône d'un dossier d'après sa clé ; le dossier nu quand il n'en a pas. */
export function IconeDeDossier({
  cle,
  className,
}: {
  cle: string | null | undefined;
  className?: string;
}) {
  const Glyphe = cle ? folderVisual({ icon: cle }).icon : Folder;
  return <Glyphe aria-hidden className={className} />;
}

export function ChampDeDossier({
  nom,
  onNom,
  icone,
  couleur,
  libelle,
  max,
}: {
  nom: string;
  onNom: (nom: string) => void;
  icone: string | null;
  /** La couleur de l'activité, en CSS. */
  couleur: string;
  /** Ce que le champ attend — son nom pour un lecteur d'écran, et son invite. */
  libelle: string;
  max: number;
}) {
  return (
    // Pas de mise au point d'office : le clavier recouvrirait la feuille.
    <label className="flex h-14 items-center overflow-hidden rounded-(--rayon-bloc) border-2 border-relvo bg-white">
      <span
        aria-hidden
        className="grid w-[52px] flex-none place-items-center self-stretch text-white"
        style={{ background: couleur }}
      >
        <IconeDeDossier cle={icone} className="size-5" />
      </span>
      <input
        value={nom}
        onChange={(e) => onNom(e.target.value)}
        placeholder={libelle}
        aria-label={libelle}
        maxLength={max}
        enterKeyHint="done"
        className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-[18px] font-bold text-encre-feuille outline-none placeholder:font-semibold placeholder:text-contour"
      />
    </label>
  );
}

export function GrilleDIcones({
  prise,
  couleur,
  onChoisir,
  retirable = true,
}: {
  prise: string | null;
  couleur: string;
  /** L'icône touchée ; `null` quand on retouche celle qui est prise. */
  onChoisir: (icone: string | null) => void;
  /** Retoucher l'icône prise la retire : un dossier peut ne pas en avoir. */
  retirable?: boolean;
}) {
  return (
    <div className="grid grid-cols-6 gap-2">
      {FOLDER_ICONS.map((i) => {
        const Glyphe = i.icon;
        const estPrise = i.key === prise;
        return (
          <button
            key={i.key}
            type="button"
            aria-label={i.nom}
            aria-pressed={estPrise}
            onClick={() => onChoisir(estPrise && retirable ? null : i.key)}
            className={cn(
              "grid h-[46px] place-items-center rounded-(--rayon-champ)",
              estPrise ? "text-white" : "bg-fond-puce text-encre-feuille",
            )}
            style={estPrise ? { background: couleur } : undefined}
          >
            <Glyphe aria-hidden className="size-[22px]" />
          </button>
        );
      })}
    </div>
  );
}
