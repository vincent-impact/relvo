import Link from "next/link";
import { Check } from "lucide-react";
import { PILULE } from "@/components/relvo-chat/tour";

// « CE QUI EN EST SORTI » (M43.4, planches `R-Relu`, `R-Relu-Lecture`) — un
// échange relu montre D'ABORD ses résultats : une carte de verre en tête, une
// ligne par chose faite — la coche, ce qui a changé, et « Voir » quand il y a
// où aller. Le fil vient ensuite, pour qui veut relire comment on y est arrivé.
// Un échange dont il n'est rien sorti n'a pas de carte.

export function CeQuiEnEstSorti({
  resultats,
}: {
  resultats: readonly { texte: string; href: string | null }[];
}) {
  if (resultats.length === 0) return null;
  return (
    <section
      aria-labelledby="ce-qui-en-est-sorti"
      className="verre rounded-(--rayon-ligne) px-3.5 pt-3 pb-1"
    >
      <h2
        id="ce-qui-en-est-sorti"
        className="text-[13px] leading-[18px] font-extrabold text-secondaire"
      >
        Ce qui en est sorti
      </h2>
      <ul className="mt-0.5 divide-y divide-contour-clair">
        {resultats.map((r, i) => (
          <li key={i} className="flex min-h-12 items-center gap-2.5 py-1.5">
            <Check
              className="size-4 flex-none text-relvo"
              strokeWidth={3}
              aria-hidden
            />
            <span className="min-w-0 flex-1 text-[14px] leading-5 font-bold text-encre">
              {r.texte}
            </span>
            {r.href ? (
              <Link
                href={r.href}
                aria-label={`Voir : ${r.texte}`}
                className={PILULE}
              >
                Voir
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
