import Link from "next/link";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import {
  BILAN_DE_L_ACCUEIL,
  type SemaineDeLAccueil,
  progressionDeLaSemaine,
} from "@/lib/bilan";

// LA PROGRESSION DE LA SEMAINE (M38.10, planche `V-Jour`) — sous les trois
// cases : « Cette semaine · 9 tâches faites », ce qui reste, et une barre. Le
// chiffre est celui du Bilan, et la ligne l'ouvre : sa flèche ramène ici.
// Elle ne se montre pas tant qu'aucune messagerie n'est reliée.

/** Ce que la ligne montre, sans ce qui la rend touchable : un dessin s'en sert. */
export function CorpsDeLaProgression({
  semaine,
}: {
  semaine: SemaineDeLAccueil;
}) {
  const p = progressionDeLaSemaine(semaine);
  return (
    <>
      <span className="flex items-baseline justify-between text-[13px] leading-[18px] text-secondaire tabular-nums">
        <span>
          Cette semaine ·{" "}
          <span className="font-extrabold text-encre">{p.faites}</span>
        </span>
        <span>{p.restantes}</span>
      </span>
      <span
        aria-hidden
        className="block h-1.5 overflow-hidden rounded-full bg-relvo/18"
      >
        <span
          className="block h-1.5 rounded-full bg-relvo"
          style={{ width: `${p.part}%` }}
        />
      </span>
    </>
  );
}

export function ProgressionDeLaSemaine({
  semaine,
}: {
  semaine: SemaineDeLAccueil;
}) {
  return (
    <Link
      href={BILAN_DE_L_ACCUEIL}
      aria-label={progressionDeLaSemaine(semaine).dire}
      transitionTypes={[ECRAN_POUSSE]}
      className="pressable mt-3 flex min-h-11 flex-col justify-center gap-[7px] px-1"
    >
      <CorpsDeLaProgression semaine={semaine} />
    </Link>
  );
}
