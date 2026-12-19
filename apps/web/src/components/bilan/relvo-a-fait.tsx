"use client";

import { useState } from "react";
import type { CeQueRelvoAFait } from "@relvo/db";
import { RelvoLogo } from "@/components/layout/relvo-logo";
import {
  LIGNES_DE_RELVO,
  MOTS_DU_BILAN,
  type PeriodeDeRelvo,
  enClair,
} from "@/lib/bilan";
import { cn } from "@/lib/utils";

// CE QUE RELVO A FAIT POUR VOUS (M47.7, planche `M-Bilan-Suite`) — la seconde
// famille de chiffres, à part (invariant n° 37) : ce qu'il a lu, ce qui ne
// demandait rien, ce qu'il a préparé. Ce mois-ci, ou depuis toujours : les deux
// sont déjà là, le segment ne fait que choisir lequel on lit. Tant que Relvo
// n'a rien lu ni rien préparé, la zone le dit — sans segment, sans zéro (M47.9).

const PERIODES: { cle: PeriodeDeRelvo; mot: string }[] = [
  { cle: "mois", mot: MOTS_DU_BILAN.relvo.mois },
  { cle: "tout", mot: MOTS_DU_BILAN.relvo.tout },
];

const ICONES: Record<
  (typeof LIGNES_DE_RELVO)[number]["icone"],
  React.ReactNode
> = {
  lus: (
    <>
      <path d="M4 10l8-5.5 8 5.5v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
      <path d="M4.4 10.3l7.6 5 7.6-5" />
    </>
  ),
  sansTache: <path d="M4.5 5.5h15l-5.7 7v5l-3.6 2v-7z" />,
  preparees: (
    <>
      <path d="M5 19l1-4L16.6 4.4a2 2 0 0 1 2.9 2.9L9 18z" />
      <path d="M14.6 6.4l3 3" />
    </>
  ),
};

function Titre() {
  return (
    <h2 className="flex min-w-0 items-center gap-1.5 text-[13px] leading-[18px] font-extrabold whitespace-nowrap text-secondaire">
      <RelvoLogo size={20} title="" className="flex-none text-relvo" />
      <span className="truncate">{MOTS_DU_BILAN.relvo.titre}</span>
    </h2>
  );
}

export function CeQueRelvoAFaitPourVous({
  fait,
  matiere = true,
}: {
  fait: CeQueRelvoAFait;
  /** Relvo a-t-il déjà lu ou préparé quelque chose (`matiereDuBilan`) ? */
  matiere?: boolean;
}) {
  const [periode, setPeriode] = useState<PeriodeDeRelvo>("mois");
  const chiffres = fait[periode];
  if (!matiere) {
    return (
      <section>
        <div className="flex min-h-[38px] items-center px-1 pt-3">
          <Titre />
        </div>
        <p className="verre mt-1.5 rounded-(--rayon-ligne) px-3.5 py-3 text-[13px] leading-[19px] text-secondaire">
          {MOTS_DU_BILAN.relvo.manque}
        </p>
      </section>
    );
  }
  return (
    <section>
      <div className="flex min-h-[38px] items-center justify-between gap-2 px-1 pt-3">
        <Titre />
        <div
          role="group"
          aria-label={MOTS_DU_BILAN.relvo.periode}
          className="verre flex h-[38px] flex-none items-center gap-0.5 rounded-full p-[3px]"
        >
          {PERIODES.map((p) => (
            <button
              key={p.cle}
              type="button"
              aria-pressed={periode === p.cle}
              onClick={() => setPeriode(p.cle)}
              className={cn(
                "pressable h-8 rounded-full px-2.5 text-[12.5px] font-bold",
                periode === p.cle ? "bg-relvo text-white" : "text-encre",
              )}
            >
              {p.mot}
            </button>
          ))}
        </div>
      </div>
      <div className="verre mt-1.5 overflow-hidden rounded-(--rayon-ligne)">
        {LIGNES_DE_RELVO.map((l, i) => (
          <div
            key={l.cle}
            className={cn(
              "flex h-[50px] items-center gap-2.5 pr-3.5 pl-3",
              i > 0 && "border-t border-encre/8",
            )}
          >
            <span
              aria-hidden
              className="grid size-[30px] flex-none place-items-center rounded-[10px] bg-relvo/10 text-relvo"
            >
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {ICONES[l.icone]}
              </svg>
            </span>
            <span className="min-w-0 flex-1 text-[13.5px] text-encre">
              {l.mot}
            </span>
            <span className="flex-none text-[17px] font-extrabold text-encre tabular-nums">
              {enClair(chiffres[l.cle])}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
