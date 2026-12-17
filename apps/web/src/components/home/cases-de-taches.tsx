"use client";

import { CalendarBlank, Clock, ListChecks } from "@/components/shared/picto";
import { CASES_DE_TACHES, type CaseDeTaches } from "@/lib/accueil";
import { cn } from "@/lib/utils";

// LES TROIS CASES DE L'ACCUEIL (M38.5, planche `V-Jour`) — Aujourd'hui · À
// faire · En retard. Chacune porte son compteur ET ouvre sa liste : une seule
// à la fois. La case ouverte est pleine, violette ; les deux autres sont en
// verre. Le retard se voit toujours : son chiffre est rouge dès qu'il y en a.
//
// Quand la page défile, les cases sortent et se réduisent en trois PASTILLES
// collées en haut, sur une bande de verre (M38.8, planches
// `V-Jour-Charge-Defile`, `V-AFaire-Beaucoup`) : le chiffre et le mot sur une
// ligne, la même case ouverte, le même geste.

/** La hauteur de la bande des pastilles, encoche du téléphone comprise. */
export const HAUT_DES_PASTILLES = "calc(env(safe-area-inset-top) + 70px)";

const PICTOS = {
  aujourdhui: CalendarBlank,
  afaire: ListChecks,
  retard: Clock,
} as const;

export function CasesDeTaches({
  ouverte,
  onOuvrir,
  compteurs,
}: {
  ouverte: CaseDeTaches;
  onOuvrir: (c: CaseDeTaches) => void;
  compteurs: Record<CaseDeTaches, number>;
}) {
  return (
    <div
      role="group"
      aria-label="Vos tâches"
      className="grid grid-cols-3 gap-2"
    >
      {CASES_DE_TACHES.map(({ cle, mot }) => {
        const Picto = PICTOS[cle];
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
                : cle === "retard" && compteurs.retard > 0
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

export function PastillesDeTaches({
  ouverte,
  onOuvrir,
  compteurs,
}: {
  ouverte: CaseDeTaches;
  onOuvrir: (c: CaseDeTaches) => void;
  compteurs: Record<CaseDeTaches, number>;
}) {
  return (
    <div
      role="group"
      aria-label="Vos tâches"
      className="verre grid grid-cols-[1.15fr_1fr_1fr] gap-1.5 border-x-0 border-t-0 px-4 pb-[11px]"
      style={{ paddingTop: "calc(env(safe-area-inset-top) + 14px)" }}
    >
      {CASES_DE_TACHES.map(({ cle, mot }) => {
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
