import Link from "next/link";
import { IconeDeParcours } from "@/components/parcours/icones";
import { buttonVariants } from "@/components/ui/button";
import type { IconeDeParcours as Icone } from "@/lib/parcours";
import { cn } from "@/lib/utils";

// UN PARCOURS QUE RELVO PROPOSE, dans le fil (M46.2, planche
// `B-Retrouver-Echange`) — quand on lui demande comment faire, il ne récite pas
// les étapes : un bloc violet cerné nomme le parcours, dit sa taille, et un
// bouton l'ouvre. Sa croix ramène chez Relvo.

export function ParcoursPropose({
  parcours,
}: {
  parcours: {
    nom: string;
    icone: Icone;
    /** « Parcours · 2 étapes » */
    dire: string;
    href: string;
    /** « Commencer », « Rejouer », « Une autre ». */
    geste: string;
  };
}) {
  return (
    <section
      aria-label={`Parcours : ${parcours.nom}`}
      className="flex flex-col gap-3 rounded-(--rayon-ligne) border-[1.5px] border-relvo-filet bg-relvo-voile p-3"
    >
      <div className="flex items-center gap-3">
        <span className="grid size-11 flex-none place-items-center rounded-(--rayon-champ) bg-white text-relvo">
          <IconeDeParcours icone={parcours.icone} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base leading-[22px] font-extrabold text-encre">
            {parcours.nom}
          </span>
          <span className="block text-[12.5px] leading-[17px] font-bold text-relvo-texte">
            {parcours.dire}
          </span>
        </span>
      </div>
      <Link
        href={parcours.href}
        prefetch={false}
        className={cn(buttonVariants({ size: "sm" }), "w-full text-[15px]")}
      >
        {parcours.geste}
      </Link>
    </section>
  );
}
