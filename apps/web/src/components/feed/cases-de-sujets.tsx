"use client";

import { type Case, Cases, Pastilles } from "@/components/shared/cases";
import { CheckCircle, Trash, Tray } from "@/components/shared/picto";
import { CASES_DE_SUJETS, type CaseDeSujets } from "@/lib/sujets";

// LES TROIS CASES DE LA PAGE SUJETS (M39.3, planche `S-Liste`) — En cours ·
// Terminés · Corbeille, sur la forme commune (`shared/cases.tsx`). Des
// totaux : ils suivent ce qui restreint la liste, jamais une visite.

/** Le pictogramme de chaque case — et de sa liste quand elle est vide. */
export const PICTO_DE_CASE = {
  encours: Tray,
  termines: CheckCircle,
  corbeille: Trash,
} as const;

const CASES: Case<CaseDeSujets>[] = CASES_DE_SUJETS.map(({ cle, mot }) => ({
  cle,
  mot,
  picto: PICTO_DE_CASE[cle],
}));

type Props = {
  ouverte: CaseDeSujets;
  onOuvrir: (c: CaseDeSujets) => void;
  compteurs: Record<CaseDeSujets, number>;
};

export function CasesDeSujets(props: Props) {
  return <Cases libelle="Vos sujets" cases={CASES} {...props} />;
}

export function PastillesDeSujets(props: Props) {
  return <Pastilles libelle="Vos sujets" cases={CASES} {...props} />;
}
