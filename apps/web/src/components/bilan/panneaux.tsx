"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

// LES PANNEAUX À FAIRE GLISSER (M47.7, planche `M-Bilan-Sujets`) — Tâches,
// puis Sujets : une carte à la fois, la suivante dépasse du bord pour dire
// qu'il y en a une. Dessous, deux points disent laquelle on regarde. Le
// défilement est celui du navigateur, aimanté ; rien ne s'anime ici.

export function PanneauxAGlisser({
  libelle,
  noms,
  children,
}: {
  /** Ce que le groupe est, pour un lecteur d'écran. */
  libelle: string;
  /** Le nom de chaque panneau, dans l'ordre. */
  noms: string[];
  children: React.ReactNode;
}) {
  const zone = useRef<HTMLDivElement>(null);
  const [vu, setVu] = useState(0);

  function suivre() {
    const z = zone.current;
    if (!z) return;
    const reste = z.scrollWidth - z.clientWidth;
    if (reste <= 0) return;
    setVu(Math.round((z.scrollLeft / reste) * (noms.length - 1)));
  }

  return (
    <>
      <div
        ref={zone}
        role="group"
        aria-label={libelle}
        onScroll={suivre}
        className="-mx-4 mt-1.5 flex snap-x snap-mandatory [scrollbar-width:none] gap-2 overflow-x-auto px-4 pt-0.5 pb-2.5 [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      <p
        role="img"
        aria-label={`${noms[vu]}, ${vu + 1} sur ${noms.length}`}
        className="flex justify-center gap-[5px]"
      >
        {noms.map((nom, i) => (
          <span
            key={nom}
            className={cn(
              "h-1.5 rounded-full",
              i === vu ? "w-[18px] bg-relvo" : "w-1.5 bg-encre/20",
            )}
          />
        ))}
      </p>
    </>
  );
}
