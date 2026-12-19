"use server";

import { type ActionResult } from "@relvo/db";
import { connectEmailChannelAction } from "@/server/actions/email";
import { retourVersLActivite } from "@/server/courrier/retour";

// Server Actions de l'ESPACE DE CONSTRUCTION (M45) — ce qu'on fait depuis la
// page Activités et la fiche d'une activité. Les règles sont dans le domaine ;
// ici, on valide ce qui arrive et on dit aux pages de se relire.

/**
 * RELIE UNE BOÎTE E-MAIL depuis la fiche d'une activité (M45.3) : le
 * consentement Google s'ouvre, et la boîte SERT CETTE ACTIVITÉ — c'est de là
 * qu'on l'a reliée. Le retour ramène à la fiche.
 */
export async function relierUneBoiteAction(
  activityId: string,
): Promise<ActionResult<{ url: string }>> {
  return connectEmailChannelAction(retourVersLActivite(activityId));
}
