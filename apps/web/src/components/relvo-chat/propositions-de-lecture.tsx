"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { IconeDeDossier } from "@/components/activites/saisie-de-dossier";
import { BLOC_VIOLET } from "@/components/relvo-chat/tour";
import { couleurActivite } from "@/lib/activites";
import {
  cleDeLaProposition,
  detailDeLaProposition,
  direLeGeste,
  MOTS_DES_PROPOSITIONS as MOTS,
  type Proposition,
  type PropositionsDeLaLecture,
  propositionsParGenre,
  sujetsDeLaProposition,
} from "@/lib/propositions-de-lecture";
import { cn } from "@/lib/utils";

// CE QU'UNE LECTURE PROPOSE (M46.5, 05 §9.6) — la lecture finie, Relvo dit ce
// qu'il a compris de l'activité, puis propose de l'ajuster : des dossiers à
// ajouter, des dossiers qui ne servent pas, des mots à ajouter ou à retirer à
// son métier. Chaque proposition se prend d'un toucher, et dit qu'elle l'est ;
// aucune ne se fait seule. Écrit une fois, pour le dernier écran de « Relier
// une boîte e-mail » et pour l'annonce de la fin d'une lecture : les deux
// disent la même lecture.

/**
 * Prendre une proposition : le geste vient de l'écran, qui tient l'action — et
 * rend, pour un dossier créé, combien de sujets y sont entrés.
 */
export type PrendreUneProposition = (
  p: Proposition,
) => Promise<
  { ok: true; data?: { ranges?: number } } | { ok: false; message: string }
>;

export function PropositionsDeLecture({
  propositions: donne,
  onPrendre,
}: {
  propositions: PropositionsDeLaLecture;
  onPrendre: PrendreUneProposition;
}) {
  // Une proposition prise n'en est plus une : la page qui se relit ne la rend
  // plus. Elle reste à l'écran, cochée — on voit ce qu'on vient de faire.
  const [prises, setPrises] = useState<readonly Proposition[]>([]);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [, partir] = useTransition();
  const faites = new Set(prises.map(cleDeLaProposition));
  const toutes = [
    ...prises,
    ...donne.propositions.filter((p) => !faites.has(cleDeLaProposition(p))),
  ];
  const teinte = couleurActivite(donne.activite?.couleur) ?? "var(--contour)";

  if (!donne.constat && toutes.length === 0) return null;

  function prendre(p: Proposition) {
    setEnCours(cleDeLaProposition(p));
    partir(async () => {
      const r = await onPrendre(p);
      setEnCours(null);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      // Ce qui est entré dans le dossier, tel que le domaine vient de le faire.
      setPrises((avant) => [
        ...avant,
        { ...p, sujets: r.data?.ranges ?? p.sujets },
      ]);
    });
  }

  return (
    <section aria-label={MOTS.titre} className="flex flex-none flex-col gap-3">
      {donne.constat && donne.activite ? (
        <div className={cn(BLOC_VIOLET, "px-3.5 py-3")}>
          <p className="text-[12px] leading-[17px] font-extrabold text-relvo-texte">
            {MOTS.constat(donne.activite.nom)}
          </p>
          <p className="mt-1 text-[15px] leading-[22px] font-semibold text-encre">
            {donne.constat}
          </p>
        </div>
      ) : null}
      {propositionsParGenre(toutes).map(({ genre, lignes }) => (
        <div key={genre} className="flex flex-col">
          <h2 className="px-1.5 pb-2 text-[13px] leading-[18px] font-extrabold text-secondaire">
            {MOTS.groupes[genre]}
          </h2>
          <ul className="flex flex-col gap-1.5">
            {lignes.map((p) => {
              const cle = cleDeLaProposition(p);
              const faite = faites.has(cle);
              const detail = detailDeLaProposition(p);
              const range = sujetsDeLaProposition(p, faite);
              const dossier = genre.startsWith("dossier");
              const retire = genre.endsWith("retirer");
              return (
                <li
                  key={cle}
                  className="verre flex min-h-[58px] items-center gap-3 rounded-(--rayon-bloc) py-2 pr-2 pl-2.5"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-9 flex-none place-items-center rounded-[10px] text-[13px] font-extrabold",
                      // Ce qu'on retire perd sa couleur : il n'est déjà plus à elle.
                      retire ? "bg-fond-puce text-secondaire" : "text-white",
                    )}
                    style={retire ? undefined : { background: teinte }}
                  >
                    {dossier ? (
                      <IconeDeDossier cle={p.icone} className="size-[18px]" />
                    ) : (
                      "Aa"
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block text-[15px] leading-5 font-bold break-words",
                        faite && retire && "line-through",
                      )}
                    >
                      {p.nom}
                    </span>
                    {detail ? (
                      <span className="block text-[12.5px] leading-[17px] text-secondaire">
                        {detail}
                      </span>
                    ) : null}
                    {range ? (
                      <span className="block text-[12.5px] leading-[17px] font-bold text-relvo-texte">
                        {range}
                      </span>
                    ) : null}
                  </span>
                  {faite ? (
                    <span className="flex h-9 flex-none items-center gap-1 px-2.5 text-[13px] font-extrabold text-fait-texte">
                      <Check aria-hidden className="size-4" strokeWidth={3} />
                      {MOTS.gestes[genre].fait}
                    </span>
                  ) : (
                    <button
                      type="button"
                      aria-label={direLeGeste(p)}
                      disabled={enCours !== null}
                      onClick={() => prendre(p)}
                      className="flex h-9 flex-none items-center rounded-full bg-relvo-pale px-3.5 text-[13px] font-extrabold text-relvo-texte transition-transform duration-(--dur-presse) enabled:active:translate-y-px disabled:opacity-50"
                    >
                      {MOTS.gestes[genre].mot}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </section>
  );
}
