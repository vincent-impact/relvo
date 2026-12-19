"use server";

import {
  type ActionResult,
  avancerLeParcours,
  terminerLeParcours,
} from "@relvo/db";
import { domainAction } from "@/lib/action-result";
import { parcoursDe } from "@/lib/parcours";

// Server Actions des PARCOURS (M46.1) : où l'on en est, et qu'il est joué. La
// trace vit dans le domaine, jamais dans le navigateur. Seul un parcours que
// l'application connaît se garde.
//
// ⚠️ Aucune `redirect()` ici (`PITFALLS.md` #60) : l'état d'un parcours décide
// d'une redirection du layout ; c'est l'écran qui navigue, d'une navigation
// complète, une fois l'action rendue.

/** On est arrivé sur cet écran, avec ce qui a été saisi jusque-là. */
export async function avancerLeParcoursAction(input: {
  cle: string;
  etape: number;
  brouillon?: unknown;
}): Promise<ActionResult<null>> {
  if (!parcoursDe(input.cle)) {
    return { ok: false, code: "NOT_FOUND", message: "Parcours inconnu." };
  }
  return domainAction(async (db) => {
    await avancerLeParcours(db, input);
    return null;
  });
}

/** Le parcours est joué jusqu'au bout. */
export async function terminerLeParcoursAction(
  cle: string,
): Promise<ActionResult<null>> {
  if (!parcoursDe(cle)) {
    return { ok: false, code: "NOT_FOUND", message: "Parcours inconnu." };
  }
  return domainAction(async (db) => {
    await terminerLeParcours(db, cle);
    return null;
  });
}
