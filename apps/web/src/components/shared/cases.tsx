"use client";

import type { Picto } from "@/components/shared/picto";
import { cn } from "@/lib/utils";

// LES TROIS CASES (M38.5, M39.3 ; planches `V-Jour`, `S-Liste`) — la tête
// d'une page qui montre UNE liste à la fois : chaque case porte son compteur
// ET ouvre sa liste. La case ouverte est pleine, violette ; les autres sont en
// verre. L'accueil et la page Sujets ont les mêmes : une seule forme, un seul
// geste.
//
// Quand la page défile, les cases sortent et se réduisent en trois PASTILLES
// collées en haut, sur une bande de verre (M38.8, planches
// `V-Jour-Charge-Defile`, `S-Liste-Defile`) : le chiffre et le mot sur une
// ligne, la même case ouverte, le même geste.

/** La hauteur de la bande des pastilles, encoche du téléphone comprise. */
export const HAUT_DES_PASTILLES = "calc(env(safe-area-inset-top) + 70px)";

export type Case<K extends string> = {
  cle: K;
  mot: string;
  picto: Picto;
  /** Son chiffre est rouge dès qu'il y en a : ce qui presse se voit toujours. */
  alerte?: boolean;
};

type Props<K extends string> = {
  /** Ce que le groupe est, pour qui ne le voit pas : « Vos tâches ». */
  libelle: string;
  cases: readonly Case<K>[];
  ouverte: K;
  onOuvrir: (c: K) => void;
  compteurs: Record<K, number>;
};

export function Cases<K extends string>({
  libelle,
  cases,
  ouverte,
  onOuvrir,
  compteurs,
}: Props<K>) {
  return (
    <div role="group" aria-label={libelle} className="grid grid-cols-3 gap-2">
      {cases.map(({ cle, mot, picto: Picto, alerte }) => {
        const prise = cle === ouverte;
        return (
          <button
            key={cle}
            type="button"
            aria-pressed={prise}
            onClick={() => onOuvrir(cle)}
            className={cn(
              "flex h-24 flex-col items-start justify-between rounded-(--rayon-carte) p-3 text-left transition-[background-color,color,transform] duration-(--dur-presse) active:translate-y-px",
              prise
                ? "border border-relvo bg-relvo text-white"
                : alerte && compteurs[cle] > 0
                  ? "verre text-urgent-texte"
                  : "verre text-encre",
            )}
          >
            <Picto aria-hidden className="size-[22px]" />
            <span>
              <span className="chiffre block text-[24px] leading-7 font-extrabold">
                {compteurs[cle]}
              </span>
              <span className="block text-[12px] leading-4 font-bold">
                {mot}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function Pastilles<K extends string>({
  libelle,
  cases,
  ouverte,
  onOuvrir,
  compteurs,
}: Props<K>) {
  return (
    <div
      role="group"
      aria-label={libelle}
      className="verre grid grid-cols-[1.15fr_1fr_1fr] gap-1.5 border-x-0 border-t-0 px-4 pb-[11px]"
      style={{ paddingTop: "calc(env(safe-area-inset-top) + 14px)" }}
    >
      {cases.map(({ cle, mot }) => {
        const prise = cle === ouverte;
        return (
          <button
            key={cle}
            type="button"
            aria-pressed={prise}
            onClick={() => onOuvrir(cle)}
            className={cn(
              "flex h-11 items-center justify-center gap-1.5 rounded-full",
              prise ? "bg-relvo text-white" : "verre text-encre",
            )}
          >
            <span className="chiffre text-[15px] font-extrabold">
              {compteurs[cle]}
            </span>
            <span className="text-[12px] font-bold">{mot}</span>
          </button>
        );
      })}
    </div>
  );
}
