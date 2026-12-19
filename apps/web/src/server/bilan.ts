import "server-only";
import { jugerLesSemaines, listComptesANettoyer, tenantDb } from "@relvo/db";

// LE BILAN, côté serveur (M47). Le relevé quotidien est tenu par le domaine
// (`domain/releve.ts`) ; il ne reste ici que ce qui passe compte par compte.

export type PassageDesSemaines = {
  comptes: number;
  /** Les semaines finies jugées par ce passage — zéro la plupart des matins. */
  jugees: number;
  echecs: number;
};

/**
 * Le cron du matin juge LES SEMAINES FINIES de chaque compte (04 §15) — ce qui
 * était encore en retard le dimanche soir, d'où l'étoile d'une semaine. AVANT
 * le nettoyage : le jugement se lit de ce qui existe encore. Se rejoue sans
 * effet ; un compte en erreur ne prive pas les autres.
 */
export async function jugerLesSemainesFinies(
  now: Date = new Date(),
): Promise<PassageDesSemaines> {
  const comptes = await listComptesANettoyer();
  const passage: PassageDesSemaines = {
    comptes: comptes.length,
    jugees: 0,
    echecs: 0,
  };
  for (const accountId of comptes) {
    try {
      passage.jugees += await jugerLesSemaines(tenantDb(accountId), now);
    } catch (e) {
      passage.echecs += 1;
      console.error("[bilan] semaines non jugées", { accountId }, e);
    }
  }
  return passage;
}
