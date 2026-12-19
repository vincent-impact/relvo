import { Check } from "lucide-react";
import Link from "next/link";
import { Chevron } from "@/components/parametres/icones";
import { CorpsDeLigne, LIGNE_DE_REGLAGES } from "@/components/parametres/ligne";
import { IconeDeParcours } from "@/components/parcours/icones";
import { BarreDAvancement } from "@/components/relvo-chat/tour";
import type { BilanDesParcours, LigneDeParcours } from "@/lib/parcours-liste";
import { cn } from "@/lib/utils";

// LA PAGE PARCOURS (M46.2, planche `B-Retrouver-Plus`) — où l'on retrouve tout
// ce que Relvo explique, demande et annonce. En tête, où l'on en est ; puis
// une ligne par parcours : à faire, elle l'ouvre ; fait, elle le dit, et un
// bouton le rejoue. Un parcours s'ouvre hors de l'application, sans dock : sa
// croix ramène ici.

/** « 3 parcours faits sur 5 · 2 à faire », et la barre de ce qui est fait. */
export function BilanDesParcoursEnTete({ bilan }: { bilan: BilanDesParcours }) {
  return (
    <div className="px-1">
      <p className="flex items-baseline justify-between gap-3 text-[13px] leading-[18px] text-secondaire">
        <span>
          <strong className="font-extrabold text-encre">
            {bilan.direFaits}
          </strong>{" "}
          {bilan.direTotal}
        </span>
        <span>{bilan.direReste}</span>
      </p>
      <BarreDAvancement
        part={bilan.part}
        label={`${bilan.direFaits} ${bilan.direTotal}`}
        className="mt-1.5"
      />
    </div>
  );
}

const BOUTON =
  "pressable grid h-9 flex-none place-items-center rounded-full bg-white/40 px-3.5 text-[13px] font-extrabold text-relvo-texte shadow-[inset_0_0_0_1.5px_var(--relvo-filet)]";

export function LigneDeLaListe({ ligne }: { ligne: LigneDeParcours }) {
  const { parcours } = ligne;
  const icone = <IconeDeParcours icone={parcours.icone} />;
  if (!ligne.fait) {
    return (
      <Link
        href={ligne.href}
        prefetch={false}
        className={cn(LIGNE_DE_REGLAGES, "min-h-16 px-3 py-2.5")}
      >
        <CorpsDeLigne icone={icone} label={parcours.nom} dire={ligne.dire} />
        <Chevron />
      </Link>
    );
  }
  return (
    <div
      className={cn(
        "verre flex min-h-16 w-full items-center gap-3 rounded-(--rayon-ligne) px-3 py-2.5",
      )}
    >
      <CorpsDeLigne
        icone={icone}
        label={parcours.nom}
        dire={
          <span className="flex items-center gap-1 font-bold text-relvo-texte">
            <Check aria-hidden className="size-3.5 flex-none" strokeWidth={3} />
            <span className="truncate">{ligne.dire}</span>
          </span>
        }
      />
      <Link
        href={ligne.href}
        prefetch={false}
        aria-label={`${ligne.geste} : ${parcours.nom}`}
        className={BOUTON}
      >
        {ligne.geste}
      </Link>
    </div>
  );
}
