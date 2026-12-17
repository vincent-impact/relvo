"use client";

import { CalendarBlank, Clock, ListChecks } from "@/components/shared/picto";
import { CASES_DE_TACHES, type CaseDeTaches } from "@/lib/accueil";
import { cn } from "@/lib/utils";

// LES TROIS CASES DE L'ACCUEIL (M38.5, planche `V-Jour`) — Aujourd'hui · À
// faire · En retard. Chacune porte son compteur ET ouvre sa liste : une seule
// à la fois. La case ouverte est pleine, violette ; les deux autres sont en
// verre. Le retard se voit toujours : son chiffre est rouge dès qu'il y en a.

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
