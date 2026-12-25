import { PointsDeParcours } from "@/components/parcours/points";
import {
  ChatTrait,
  FolderTrait,
  InfoTrait,
  ShieldCheckTrait,
} from "@/components/shared/picto";
import { MOTS_DE_WHATSAPP as MOTS } from "@/lib/parcours-whatsapp";

// LES ÉCRANS DE « RELIER WHATSAPP » (M46.7, planches `B-WhatsApp-*`) — ce que
// chacun montre sous son titre. Aucun ne sait où en est le parcours :
// `relier-whatsapp.tsx` les enchaîne et part chez l'agrégateur.

/** Ce qu'il faut savoir avant de relier : comment Relvo se relie, et le risque. */
export function AvantDeRelier() {
  return (
    <div className="flex items-start gap-2.5 rounded-(--rayon-ligne) bg-white/70 px-3.5 py-3">
      <InfoTrait className="mt-0.5 size-5 flex-none text-relvo" />
      <p className="min-w-0 text-[13.5px] leading-[19px] text-secondaire">
        {MOTS.presentation.avertissement}
      </p>
    </div>
  );
}

/**
 * Où le code se saisit : trois gestes dans WhatsApp, numérotés — puis ce
 * qu'on fait ensuite : revenir, quoi que dise la page du code.
 */
export function GestesDansWhatsApp({ aRelier }: { aRelier: boolean }) {
  if (!aRelier) return <ListeDesGestes />;
  return (
    <div className="flex flex-col gap-3">
      <ListeDesGestes />
      <div className="flex items-start gap-2.5 rounded-(--rayon-ligne) bg-white/70 px-3.5 py-3">
        <InfoTrait className="mt-0.5 size-5 flex-none text-relvo" />
        <p className="min-w-0 text-[13.5px] leading-[19px] text-secondaire">
          {MOTS.code.retour}
        </p>
      </div>
    </div>
  );
}

function ListeDesGestes() {
  return (
    <ol className="flex flex-col gap-1.5">
      {MOTS.code.gestes.map((g, i) => (
        <li
          key={g.quoi + i}
          className="verre flex min-h-[62px] items-center gap-3 rounded-(--rayon-ligne) px-3 py-2.5"
        >
          <span
            aria-hidden
            className="grid size-9 flex-none place-items-center rounded-full bg-relvo-voile text-[15px] font-extrabold text-relvo-texte"
          >
            {i + 1}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[12.5px] leading-[17px] text-secondaire">
              {g.ou}
            </span>
            <span className="block text-base leading-[22px] font-extrabold">
              {g.quoi}
            </span>
          </span>
        </li>
      ))}
    </ol>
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
