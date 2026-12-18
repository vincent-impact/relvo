import Link from "next/link";
import { ListeDEchanges } from "@/components/relvo-chat/ligne-d-echange";
import type { EchangeDeLHistorique } from "@/lib/relvo-portail";

// L'ÉCHANGE VIDE (M43.1, planches `R-Nouveau`, `R-Calme`) — sous ce que Relvo
// demande : « Que puis-je faire pour vous ? », quelques phrases qu'on lui
// dirait, en pilules de verre — une phrase touchée se pose dans le champ, on
// l'envoie ou on la corrige (invariant 28 : jamais de fausses bulles) —, puis
// les derniers échanges, qu'un appui rouvre, et « Tout voir » pour les autres.

export function PortailAccueil({
  suggestions,
  derniers,
  onSuggestion,
}: {
  suggestions: string[];
  /** Les derniers échanges — à soi, ou de Relvo et terminés. */
  derniers: EchangeDeLHistorique[];
  onSuggestion: (texte: string) => void;
}) {
  return (
    <>
      <h2 className="px-1 text-[24px] leading-[30px] font-extrabold tracking-[-0.02em] text-encre">
        Que puis-je faire pour vous ?
      </h2>
      <div className="mt-3.5 flex flex-col items-start gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSuggestion(s)}
            className="verre min-h-11 max-w-full rounded-[22px] px-4 py-2.5 text-left text-[14px] leading-5 font-semibold text-encre transition-transform duration-(--dur-presse) active:translate-y-px"
          >
            {s}
          </button>
        ))}
      </div>

      {derniers.length > 0 ? (
        <section aria-labelledby="derniers-echanges" className="mt-7">
          <div className="flex items-center justify-between pr-0.5 pl-1">
            <h2
              id="derniers-echanges"
              className="text-[13px] leading-[18px] font-extrabold text-secondaire"
            >
              Derniers échanges
            </h2>
            <Link
              href="/relvo/historique"
              className="grid h-9 place-items-center px-1 text-[13px] font-extrabold text-relvo-texte"
            >
              Tout voir
            </Link>
          </div>
          <ListeDEchanges echanges={derniers} className="mt-1" />
        </section>
      ) : null}
    </>
  );
}
