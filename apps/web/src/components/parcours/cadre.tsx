"use client";

import { createContext, useContext } from "react";

// CE PARCOURS A-T-IL DÉJÀ ÉTÉ JOUÉ par le compte ? La page le lit une fois
// (`dejaJoue`, `server/parcours.ts`) et le dit à tous ses écrans : un parcours
// se parcourt à son premier affichage — sa croix n'apparaît qu'ensuite.

const Joue = createContext(false);

export function CadreDeParcours({
  joue,
  children,
}: {
  joue: boolean;
  children: React.ReactNode;
}) {
  return <Joue.Provider value={joue}>{children}</Joue.Provider>;
}

/** Vrai quand le compte a déjà joué ce parcours : sa croix se montre. */
export const useDejaJoue = () => useContext(Joue);
