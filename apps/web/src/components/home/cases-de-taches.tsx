"use client";

import {
  type Case,
  Cases,
  HAUT_DES_PASTILLES,
  Pastilles,
} from "@/components/shared/cases";
import { CalendarBlank, Clock, ListChecks } from "@/components/shared/picto";
import { CASES_DE_TACHES, type CaseDeTaches } from "@/lib/accueil";

// LES TROIS CASES DE L'ACCUEIL (M38.5, planche `V-Jour`) — Aujourd'hui · À
// faire · En retard, sur la forme commune (`shared/cases.tsx`). Le retard se
// voit toujours : son chiffre est rouge dès qu'il y en a.

export { HAUT_DES_PASTILLES };

/** Le pictogramme de chaque case — celui aussi de sa liste quand elle est vide. */
export const PICTOS_DES_CASES = {
  aujourdhui: CalendarBlank,
  afaire: ListChecks,
  retard: Clock,
} as const;

const CASES: Case<CaseDeTaches>[] = CASES_DE_TACHES.map(({ cle, mot }) => ({
  cle,
  mot,
  picto: PICTOS_DES_CASES[cle],
  alerte: cle === "retard",
}));

type Props = {
  ouverte: CaseDeTaches;
  onOuvrir: (c: CaseDeTaches) => void;
  compteurs: Record<CaseDeTaches, number>;
};

export function CasesDeTaches(props: Props) {
  return <Cases libelle="Vos tâches" cases={CASES} {...props} />;
}

export function PastillesDeTaches(props: Props) {
  return <Pastilles libelle="Vos tâches" cases={CASES} {...props} />;
}
