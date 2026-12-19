import type { Pression, SousPression } from "@relvo/db";
import {
  COURBES,
  MOTS_DU_BILAN,
  SOUS_PRESSION,
  VERDICTS,
  type TonDuVerdict,
  avecSigne,
  direDeLaPression,
  fermerVers,
  motDuCompte,
  tracerLaPression,
} from "@/lib/bilan";
import { cn } from "@/lib/utils";

// LA PRESSION, ET LA RÉPONSE (M47.7, planches `M-Bilan-Suite`,
// `M-Bilan-Sujets`, `M-Bilan-Largue-Suite`) — une carte par famille, tâches
// puis sujets : deux courbes sur quatorze jours, ce qui arrive en orangé, ce
// qu'on résout en violet. Entre les deux, la surface dit qui devance : orangée
// quand il arrive plus qu'on ne résout, verte quand on prend de l'avance. Puis
// les trois nombres, et le verdict en étiquette.
//
// Pure : les chiffres et le verdict viennent du domaine, la géométrie de
// `lib/bilan.ts`.

const TONS: Record<TonDuVerdict, string> = {
  avance: "bg-fait-fond text-fait-texte",
  attente: "bg-attente-fond text-attente-texte",
  depasse: "bg-urgent/12 text-urgent-texte",
};

const ICONES: Record<SousPression, React.ReactNode> = {
  taches: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4.5" />
      <path d="M8.2 12.3l2.6 2.6 5-5.4" />
    </>
  ),
  sujets: (
    <path d="M4 13l2.5-7h11L20 13v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 13h4.5a3.5 3.5 0 0 0 7 0H20" />
  ),
};

function Legende({ couleur, mot }: { couleur: string; mot: string }) {
  return (
    <span className="flex items-center gap-[5px]">
      <span
        aria-hidden
        className="h-[3px] w-3.5 rounded-full"
        style={{ background: couleur }}
      />
      {mot}
    </span>
  );
}

function Nombre({ n, mot }: { n: string; mot: string }) {
  return (
    <span>
      <b className="font-extrabold text-encre tabular-nums">{n}</b> {mot}
    </span>
  );
}

export function CarteDePression({
  quoi,
  pression,
  className,
}: {
  quoi: SousPression;
  pression: Pression;
  className?: string;
}) {
  const m = SOUS_PRESSION[quoi];
  const verdict = VERDICTS[pression.verdict];
  const trace = tracerLaPression(pression);
  const surLaReponse = `bilan-sur-reponse-${quoi}`;
  const surLaPression = `bilan-sur-pression-${quoi}`;
  return (
    <section
      aria-label={m.nom}
      className={cn("verre rounded-(--rayon-ligne) px-3.5 py-3", className)}
    >
      <p className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden
            className="grid size-7 flex-none place-items-center rounded-[9px] bg-relvo/10 text-relvo"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {ICONES[quoi]}
            </svg>
          </span>
          <span className="text-[15px] leading-5 font-extrabold text-encre">
            {m.nom}
          </span>
        </span>
        <span
          className={cn(
            "flex h-6 flex-none items-center rounded-full px-2.5 text-xs font-extrabold",
            TONS[verdict.ton],
          )}
        >
          {verdict.mot}
        </span>
      </p>
      <p className="mt-1.5 flex gap-3.5 text-[11.5px] leading-4 text-secondaire">
        <Legende couleur="var(--bilan-pression)" mot={m.pression} />
        <Legende couleur="var(--relvo)" mot={m.reponse} />
      </p>
      <svg
        role="img"
        aria-label={direDeLaPression(quoi, pression)}
        viewBox={`0 0 ${COURBES.largeur} ${COURBES.hauteur}`}
        className="mt-1.5 block w-full"
      >
        <defs>
          <clipPath id={surLaReponse}>
            <path d={fermerVers(trace.resolues, 0)} />
          </clipPath>
          <clipPath id={surLaPression}>
            <path d={fermerVers(trace.arrivees, 0)} />
          </clipPath>
        </defs>
        {/* Il arrive plus qu'on ne résout : la surface entre les deux, orangée. */}
        <path
          d={fermerVers(trace.arrivees, COURBES.hauteur)}
          fill="var(--bilan-pression)"
          opacity="0.26"
          clipPath={`url(#${surLaReponse})`}
        />
        {/* On résout plus qu'il n'arrive : verte. */}
        <path
          d={fermerVers(trace.resolues, COURBES.hauteur)}
          fill="var(--bilan-avance)"
          opacity="0.24"
          clipPath={`url(#${surLaPression})`}
        />
        <path
          d={`M0 ${COURBES.axe}H${COURBES.largeur}`}
          className="stroke-encre/10"
          strokeWidth="1"
        />
        <path
          d={trace.arrivees}
          fill="none"
          stroke="var(--bilan-pression)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={trace.resolues}
          fill="none"
          stroke="var(--relvo)"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx={trace.dernier.arrivees.x}
          cy={trace.dernier.arrivees.y}
          r="4"
          fill="var(--bilan-pression)"
          className="stroke-white"
          strokeWidth="1.8"
        />
        <circle
          cx={trace.dernier.resolues.x}
          cy={trace.dernier.resolues.y}
          r="4"
          fill="var(--relvo)"
          className="stroke-white"
          strokeWidth="1.8"
        />
      </svg>
      <p
        aria-hidden
        className="flex justify-between text-[11px] leading-[14px] text-secondaire"
      >
        <span>{MOTS_DU_BILAN.pression.debut}</span>
        <span>{MOTS_DU_BILAN.pression.fin}</span>
      </p>
      <p className="mt-2 flex justify-between text-[12.5px] leading-[18px] text-secondaire">
        <Nombre
          n={String(pression.arrivees)}
          mot={motDuCompte(quoi, "arrivees", pression.arrivees)}
        />
        <Nombre
          n={String(pression.resolues)}
          mot={motDuCompte(quoi, "resolues", pression.resolues)}
        />
        <Nombre
          n={avecSigne(pression.solde)}
          mot={MOTS_DU_BILAN.pression.attente}
        />
      </p>
    </section>
  );
}
