import { Capture } from "@/components/parcours/capture";
import { DessinALaMain } from "@/components/parcours/dessins/dessin";
import { WHATSAPP_RELIE } from "@/components/parcours/dessins/whatsapp";
import {
  EcranDeParcours,
  type GesteDeParcours,
} from "@/components/parcours/ecran";
import { PointsDeParcours } from "@/components/parcours/points";
import { Cotillons } from "@/components/shared/cotillons";
import {
  ChatTrait,
  FolderTrait,
  InfoTrait,
  ShieldCheckTrait,
} from "@/components/shared/picto";
import type { Parcours } from "@/lib/parcours";
import { Button } from "@/components/ui/button";
import {
  CAPTURE_DU_CODE,
  CAPTURES_DE_WHATSAPP,
  MOTS_DE_WHATSAPP as MOTS,
  MOTS_PAR_CODE,
} from "@/lib/parcours-whatsapp";
import { cn } from "@/lib/utils";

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
  capture: autre,
  ...cadre
}: {
  ecran: keyof typeof CAPTURES_DE_WHATSAPP;
  /** La même capture, dite autrement — le parcours par code (M51.11). */
  capture?: (typeof CAPTURES_DE_WHATSAPP)[keyof typeof CAPTURES_DE_WHATSAPP];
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
  const capture = autre ?? CAPTURES_DE_WHATSAPP[ecran];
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

/**
 * LA FÊTE DU DERNIER ÉCRAN : le dessin de WhatsApp relié, et ses cotillons —
 * une fois, à l'arrivée. Les cotillons débordent du dessin, jamais de l'écran.
 */
export function WhatsAppEstRelie() {
  return (
    <div className="relative w-full max-w-[236px]">
      <DessinALaMain dessin={WHATSAPP_RELIE} />
      <Cotillons />
    </div>
  );
}

/**
 * OÙ SAISIR LE CODE (M51.11) — sous le code, une fois qu'il est là : trois
 * gestes dans WhatsApp, et la capture de l'écran où l'on se trompe, celui du
 * QR code. Petite : on la reconnaît, on ne la lit pas.
 */
export function OuSaisirLeCode() {
  const ou = MOTS_PAR_CODE.saisie.ou;
  return (
    <section className="verre flex flex-col gap-3 rounded-(--rayon-bloc) px-4 py-3.5">
      <h2 className="text-[15px] leading-5 font-extrabold text-encre">
        {ou.titre}
      </h2>
      <div className="flex items-start gap-3.5">
        <ol className="flex min-w-0 flex-1 flex-col gap-2.5">
          {ou.gestes.map((geste, i) => (
            <li key={geste} className="flex items-start gap-2.5">
              <span className="chiffre mt-px flex size-5 flex-none items-center justify-center rounded-full bg-relvo text-[11.5px] font-extrabold text-white">
                {i + 1}
              </span>
              <span className="min-w-0 text-[13.5px] leading-[19px] text-encre">
                {geste}
              </span>
            </li>
          ))}
        </ol>
        <Capture capture={CAPTURE_DU_CODE} petite />
      </div>
    </section>
  );
}

/**
 * LE CODE À SAISIR DANS WHATSAPP (M51.11, planche `B-WhatsApp-2`) : en grand,
 * avec de quoi le copier, et ce que Relvo attend. Il ne vit que sur cet écran.
 */
export function LeCodeASaisir({
  code,
  copie,
  onCopier,
  expire,
  children,
}: {
  code: string;
  /** Il vient d'être copié : le bouton le dit. */
  copie: boolean;
  onCopier: () => void;
  /** Il n'est plus valable : il s'éteint, et le bouton s'en va. */
  expire: boolean;
  /** Sous le code : ce que Relvo attend, ou ce qui s'est passé. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 pt-2">
      <div
        className={cn(
          "verre w-full rounded-(--rayon-bloc) px-4 py-6 text-center",
          expire && "opacity-45",
        )}
      >
        <p
          // Lu caractère par caractère : c'est un code, pas un mot.
          aria-label={code.replace(/-/g, " ").split("").join(" ")}
          className="chiffre text-[34px] leading-[40px] font-extrabold tracking-[0.12em] text-encre select-all"
        >
          {code}
        </p>
      </div>
      {expire ? null : (
        <Button variant="outline" size="sm" onClick={onCopier}>
          {copie ? MOTS_PAR_CODE.saisie.copie : MOTS_PAR_CODE.saisie.copier}
        </Button>
      )}
      {children}
    </div>
  );
}

/** Une précision de Relvo sous un écran du parcours : comment il fait, ce qu'il garde. */
export function MotDeRelvo({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-(--rayon-ligne) bg-white/70 px-3.5 py-3">
      <InfoTrait className="mt-0.5 size-5 flex-none text-relvo" />
      <p className="min-w-0 text-[13.5px] leading-[19px] text-secondaire">
        {children}
      </p>
    </div>
  );
}
