"use server";

import {
  type ActionResult,
  avancerLeParcours,
  type FonderLActiviteInput,
  fonderLActivite,
  terminerLeParcours,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { ACTIVITE, parcoursDe } from "@/lib/parcours";
import {
  type ActiviteACreer,
  BROUILLON_VIDE,
  type BrouillonDActivite,
  rangDeLEcran,
} from "@/lib/parcours-activite";
import { revalidateTenantData } from "@/server/cached";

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

/**
 * CRÉE L'ACTIVITÉ du parcours « Créer une activité » (M46.4) : elle, ses
 * dossiers, sa messagerie notée — d'un geste, par le domaine. Le parcours
 * passe aussitôt à son dernier écran, et ne garde que ce qu'il a à en dire :
 * rouvert, il ne la créera pas une seconde fois.
 */
export async function fonderLActiviteAction(
  input: ActiviteACreer,
): Promise<ActionResult<BrouillonDActivite>> {
  const r = await domainAction(async (db) => {
    // La couleur arrive en texte : c'est le domaine qui dit si elle est de la palette.
    const a = await fonderLActivite(db, input as FonderLActiviteInput);
    const brouillon: BrouillonDActivite = {
      ...BROUILLON_VIDE,
      nom: a.name,
      couleur: a.color,
      creee: {
        id: a.id,
        nom: a.name,
        dossiers: a.dossiers,
        reliees: a.reliees,
        notees: a.notees,
      },
    };
    // L'activité existe : la trace suit. La perdre ne la recréerait pas — son
    // nom est pris, et l'écran la garde de son côté.
    await avancerLeParcours(db, {
      cle: ACTIVITE.cle,
      etape: rangDeLEcran("prete"),
      brouillon,
    }).catch(() => undefined);
    return brouillon;
  });
  if (r.ok) {
    // Chaque page qui liste des activités, des dossiers ou leur couleur se relit.
    revalidatePath("/activites", "layout");
    revalidatePath("/parametres");
    revalidatePath("/fil");
    revalidateTenantData();
  }
  return r;
}
