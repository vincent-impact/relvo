import Link from "next/link";

// L'ÉCHANGE VIDE (M43.1, planches `R-Nouveau`, `R-Calme`) — sous ce que Relvo
// demande : « Que puis-je faire pour vous ? », quelques phrases qu'on lui
// dirait, en pilules de verre — une phrase touchée se pose dans le champ, on
// l'envoie ou on la corrige (invariant 28 : jamais de fausses bulles) —, puis
// les derniers échanges, qu'un appui rouvre, et « Tout voir » pour les autres.

export type DernierEchange = {
  id: string;
  titre: string;
  /** Ce qui en est sorti, en une ligne. */
  resume: string;
  /** Quand, au plus court : « 9:40 », « hier ». */
  quand: string;
};

export function PortailAccueil({
  suggestions,
  derniers,
  onSuggestion,
}: {
  suggestions: string[];
  derniers: DernierEchange[];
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
          <div className="mt-1 flex flex-col gap-1.5">
            {derniers.map((e) => (
              <Link
                key={e.id}
                href={`/relvo?reprendre=${e.id}`}
                className="verre flex min-h-[58px] items-center gap-3 rounded-(--rayon-ligne) py-[9px] pr-3 pl-3.5 transition-transform duration-(--dur-presse) active:translate-y-px"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] leading-5 font-bold text-encre">
                    {e.titre}
                  </span>
                  <span className="block truncate text-[12px] leading-[17px] text-secondaire">
                    {e.resume}
                  </span>
                </span>
                <span className="flex-none text-[12px] leading-4 text-secondaire">
                  {e.quand}
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
