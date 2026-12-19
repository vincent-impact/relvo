import Link from "next/link";
import { Chevron } from "@/components/parametres/icones";
import { IconeDeParcours } from "@/components/parcours/icones";
import { type Parcours, tailleDuParcours } from "@/lib/parcours";

// UN PARCOURS PROPOSÉ LÀ OÙ IL SERT (planche `M-Assistant-Limites`) — une
// ligne violette qui le nomme, dit sa taille et l'ouvre. Navigation complète :
// un parcours vit hors de l'application, sans dock.

export function LienDeParcours({
  parcours,
  href,
}: {
  parcours: Pick<Parcours, "nom" | "icone" | "taille">;
  href: string;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="pressable flex min-h-13 w-full items-center gap-2.5 rounded-(--rayon-ligne) border-[1.5px] border-relvo-filet bg-relvo-voile px-2.5 py-2 text-left"
    >
      <span className="grid size-9 flex-none place-items-center text-relvo">
        <IconeDeParcours icone={parcours.icone} taille={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] leading-5 font-extrabold text-encre">
          {parcours.nom}
        </span>
        <span className="block text-[12.5px] leading-[17px] text-secondaire">
          {tailleDuParcours(parcours)}
        </span>
      </span>
      <span aria-hidden className="flex flex-none text-secondaire">
        <Chevron />
      </span>
    </Link>
  );
}
