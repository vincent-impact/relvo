import type { TenantDb, Tx } from "../tenant";
import {
  lireInstantane,
  type InstantaneOrganisation,
} from "./migration-instantane";
import {
  rangerLeCompte,
  releveDuRangement,
  type Ajustements,
  type PlanDeRangement,
  type ReleveDuRangement,
} from "./migration-regle";

// LA SIMULATION DU PASSAGE D'UN COMPTE AUX ACTIVITÉS (M37.3) — elle lit le
// compte, calcule le plan de son rangement et rend le relevé. Elle n'écrit
// rien : c'est sur elle que le dirigeant décide des ajustements du compte.

/** Un compte est À PASSER tant qu'il a un dossier de l'arbre — « Général » en tête. */
export async function compteEstAPasser(db: TenantDb | Tx): Promise<boolean> {
  return (await db.folder.count({ where: { activityId: null } })) > 0;
}

/**
 * SIMULE le rangement d'un compte : lit son organisation, calcule le plan,
 * rend le relevé. N'écrit rien — un accès en lecture suffit.
 */
export async function simulerLeRangement(
  db: TenantDb | Tx,
  ajustements: Ajustements = {},
): Promise<{
  instantane: InstantaneOrganisation;
  plan: PlanDeRangement;
  releve: ReleveDuRangement;
}> {
  const instantane = await lireInstantane(db);
  const plan = rangerLeCompte(instantane, ajustements);
  return { instantane, plan, releve: releveDuRangement(instantane, plan) };
}
