"use client";

import Image from "next/image";
import {
  ClockTrait,
  EnvelopeTrait,
  ShieldCheckTrait,
  WarningCircleTrait,
} from "@/components/shared/picto";
import { Checkbox } from "@/components/ui/checkbox";
import { couleurActivite } from "@/lib/activites";
import {
  CAPTURES_DE_GOOGLE,
  type EchecDeLaBoite,
  MOTS_DE_LA_BOITE as MOTS,
} from "@/lib/parcours-boite";

// LES ÉCRANS DE « RELIER UNE BOÎTE E-MAIL » (M46.5, planches `B-Email-*`) — ce
// que chacun montre sous son titre. Aucun ne sait où en est le parcours :
// `relier-une-boite.tsx` les enchaîne et part chez Google. L'écran de la
// lecture, qui porte de vraies tâches, vit à part (`boite-lecture.tsx`).

const POINTS = [EnvelopeTrait, ClockTrait, ShieldCheckTrait] as const;

/** Ce que Relvo fera : trois phrases, un pictogramme chacune. */
export function CeQueRelvoFera() {
  return (
    <ul className="flex flex-col gap-3.5 px-1 pt-1">
      {MOTS.presentation.points.map((phrase, i) => {
        const Picto = POINTS[i]!;
        return (
          <li key={phrase} className="flex items-start gap-3">
            <Picto className="mt-0.5 size-5 flex-none text-relvo" />
            <span className="text-[15px] leading-[21px] font-bold">
              {phrase}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Un écran de Google, tel qu'il s'affichera : une vraie capture, le geste à
 * faire désigné dessus. Elle tient la place d'un dessin.
 */
export function CaptureDeGoogle({
  ecran,
}: {
  ecran: keyof typeof CAPTURES_DE_GOOGLE;
}) {
  const capture = CAPTURES_DE_GOOGLE[ecran];
  return (
    <Image
      src={capture.image}
      alt={capture.dit}
      width={660}
      height={953}
      // La première se voit dès l'écran d'avant : elle arrive sans attendre.
      priority={ecran === "adresse"}
      className="h-auto max-h-full w-auto max-w-[286px] rounded-[22px] shadow-souleve ring-1 ring-encre/15"
    />
  );
}

/** Le retour de Google en échec : ce qui manque, et rien d'autre n'a changé. */
export function CarteDEchec({ echec }: { echec: EchecDeLaBoite }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-(--rayon-ligne) border-[1.5px] border-urgent/30 bg-urgent/8 px-3.5 py-3"
    >
      <WarningCircleTrait className="mt-0.5 size-5 flex-none text-urgent" />
      <div className="min-w-0">
        <p className="text-[15px] leading-[21px] font-extrabold">
          {MOTS.echec.cadre}
        </p>
        <p className="mt-0.5 text-[13.5px] leading-[19px]">{echec.message}</p>
      </div>
    </div>
  );
}

export type ActiviteAServir = { id: string; name: string; color: string };

/** Les activités du compte, une case chacune : celles que la boîte sert. */
export function ActivitesServies({
  activites,
  cochees,
  onBascule,
}: {
  activites: readonly ActiviteAServir[];
  cochees: ReadonlySet<string>;
  onBascule: (id: string, sert: boolean) => void;
}) {
  return (
    <>
      <ul className="flex flex-col gap-1.5">
        {activites.map((a) => (
          <li key={a.id}>
            <label className="verre flex h-[62px] items-center gap-3 rounded-(--rayon-ligne) pr-4 pl-3">
              <span
                aria-hidden
                className="size-[38px] flex-none rounded-(--rayon-champ)"
                style={{
                  background: couleurActivite(a.color) ?? "var(--contour)",
                }}
              />
              <span className="min-w-0 flex-1 truncate text-base font-extrabold">
                {a.name}
              </span>
              <Checkbox
                checked={cochees.has(a.id)}
                onCheckedChange={(sert) => onBascule(a.id, sert === true)}
              />
            </label>
          </li>
        ))}
      </ul>
      <p className="px-1.5 text-[13px] leading-[19px] text-secondaire">
        {MOTS.activites.note}
      </p>
    </>
  );
}
