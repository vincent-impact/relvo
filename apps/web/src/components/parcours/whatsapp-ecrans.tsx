import { Capture } from "@/components/parcours/capture";
import {
  EcranDeParcours,
  type GesteDeParcours,
} from "@/components/parcours/ecran";
import { PointsDeParcours } from "@/components/parcours/points";
import {
  ChatTrait,
  FolderTrait,
  InfoTrait,
  ShieldCheckTrait,
} from "@/components/shared/picto";
import type { Parcours } from "@/lib/parcours";
import {
  CAPTURES_DE_WHATSAPP,
  MOTS_DE_WHATSAPP as MOTS,
} from "@/lib/parcours-whatsapp";

// LES ÉCRANS DE « RELIER WHATSAPP » (M46.7) — ce que chacun montre sous son
// titre, à la manière de « Relier une boîte e-mail » : ses trois étapes,
// dessinées, puis de vraies captures. Aucun ne sait où en est le parcours :
// `relier-whatsapp.tsx` les enchaîne et part chez l'agrégateur.

/**
 * LES TROIS ÉTAPES du parcours, sur son premier écran : une vignette à main
 * levée chacune, son rang, et la phrase — puis ce qu'il faut savoir avant de
 * relier : comment Relvo se relie, et le risque. Les vignettes arrivent du
 * serveur, déjà rendues.
 */
export function LesEtapesDeWhatsApp({
  vignettes,
}: {
  /** Une par étape, dans l'ordre (`dessins/whatsapp.ts`). */
  vignettes: readonly React.ReactNode[];
}) {
  return (
    <>
      <ol className="flex flex-none flex-col gap-2 px-1 pt-1">
        {MOTS.presentation.etapes.map((phrase, i) => (
          <li key={phrase} className="flex items-center gap-3.5">
            <span aria-hidden className="w-[108px] flex-none">
              {vignettes[i]}
            </span>
            <p className="min-w-0 flex-1 text-base leading-[23px] font-bold">
              <span className="chiffre mr-1.5 font-extrabold text-relvo-texte">
                {i + 1}.
              </span>
              {phrase}
            </p>
          </li>
        ))}
      </ol>
      <div className="flex items-start gap-2.5 rounded-(--rayon-ligne) bg-white/70 px-3.5 py-3">
        <InfoTrait className="mt-0.5 size-5 flex-none text-relvo" />
        <p className="min-w-0 text-[13.5px] leading-[19px] text-secondaire">
          {MOTS.presentation.avertissement}
        </p>
      </div>
    </>
  );
}

/**
 * UN ÉCRAN D'EN FACE, montré avant d'y aller : sa capture, son titre, le geste
 * à y faire — la page du code, ou WhatsApp.
 */
export function EcranDeCaptureWhatsApp({
  ecran,
  ...cadre
}: {
  ecran: keyof typeof CAPTURES_DE_WHATSAPP;
  parcours: Pick<Parcours, "nom" | "ecrans">;
  courant: number;
  onRetour?: () => void;
  /** L'écran d'après ; absent sur la capture d'où l'on part. */
  onSuivant?: () => void;
  onQuitter?: () => void;
  /** Partir chercher le code : le seul bouton des captures. */
  action?: GesteDeParcours;
  second?: GesteDeParcours;
  children?: React.ReactNode;
}) {
  const capture = CAPTURES_DE_WHATSAPP[ecran];
  return (
    <EcranDeParcours
      {...cadre}
      dessin={<Capture capture={capture} premiere={ecran === "numero"} />}
      titre={capture.titre}
      texte={capture.texte}
    />
  );
}

const POINTS = [ChatTrait, FolderTrait, ShieldCheckTrait] as const;

/** WhatsApp relié : ce que Relvo en fait, trois phrases. */
export function CeQueRelvoFaitDeWhatsApp() {
  return (
    <PointsDeParcours
      points={MOTS.relie.points.map((phrase, i) => ({
        Picto: POINTS[i]!,
        phrase,
      }))}
    />
  );
}
