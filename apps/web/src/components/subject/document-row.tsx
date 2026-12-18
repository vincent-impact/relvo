"use client";

import { PieceIcone } from "@/components/shared/piece-icone";
import { AttachmentViewer } from "@/components/shared/attachment-viewer";
import type { EtatPiece } from "@/lib/pieces";

// Une ligne de l'onglet Documents de la fiche : l'icône, le nom, ce que Relvo
// a lu dans la pièce, le moment. Composant CLIENT pour que l'icône pleine
// (Phosphor) soit rendue de ce côté-ci : passée en enfant d'un composant
// client depuis la page serveur, ses chemins traversent la frontière sans
// clés et React s'en plaint à chaque rendu.

export function DocumentRow({
  id,
  name,
  mimeType,
  label,
  time,
  etat = "stockee",
  vignette = null,
}: {
  id: string;
  name: string;
  mimeType: string | null;
  /** Où en est la pièce (M25.3) : une référence se charge à l'ouverture. */
  etat?: EtatPiece;
  /** Sa vignette, montrée le temps que l'original arrive. */
  vignette?: string | null;
  /** L'étiquette posée par Relvo (« Bon de livraison »), ou rien. */
  label: string | null;
  /** Le moment, déjà formaté (« 1 h »). */
  time: string | null;
}) {
  return (
    <AttachmentViewer
      id={id}
      name={name}
      mimeType={mimeType}
      enAttente={etat !== "stockee"}
      vignette={vignette}
      className="verre flex w-full cursor-pointer items-center gap-3 rounded-(--rayon-ligne) py-2.5 pr-3.5 pl-3 text-left active:bg-white/70"
    >
      <PieceIcone name={name} mimeType={mimeType} size="tuile" ton="relvo" />
      <span className="block min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate text-[15px] leading-5 font-bold text-encre">
            {name}
          </span>
          {time ? (
            <span className="flex-none text-[12px] text-secondaire">
              {time}
            </span>
          ) : null}
        </span>
        {/* Ce que Relvo en dit (« Bon de livraison ») — ou qu'elle n'est plus là. */}
        {etat === "indisponible" ? (
          <span className="block truncate text-[13px] leading-[18px] text-secondaire">
            Plus disponible à la source
          </span>
        ) : label ? (
          <span className="block truncate text-[13px] leading-[18px] text-secondaire">
            {label}
          </span>
        ) : null}
      </span>
    </AttachmentViewer>
  );
}
