import {
  type Account,
  boiteCourte,
  etatsDesParcours,
  listActivities,
  messageriesReliees,
  type TenantDb,
} from "@relvo/db";
import {
  type FaitsDuCompte,
  type LigneDeParcours,
  lignesDesParcours,
} from "@/lib/parcours-liste";

// LES PARCOURS D'UN COMPTE, lus une fois pour tous ceux qui les montrent
// (M46.2) : la page Paramètres › Parcours, la ligne de Paramètres, la ligne
// chez Relvo. Les règles sont pures (`lib/parcours-liste.ts`) ; ici, la
// matière — où le compte en est, et ce qu'il a déjà.

type Reliees = Awaited<ReturnType<typeof messageriesReliees>>;

/** Ce que le compte a déjà, dans la forme que les règles lisent. */
export function faitsDe(
  activites: readonly unknown[],
  relie: Reliees,
): FaitsDuCompte {
  return {
    activites: activites.length,
    boites: relie.boites.map((b) =>
      boiteCourte({ type: "email", identifier: b.adresse }),
    ),
    whatsapp: relie.whatsapp != null,
  };
}

/** Les lignes des parcours du compte : faits, à faire, et où chacun s'ouvre. */
export async function parcoursDuCompte(
  db: TenantDb,
  account: Pick<Account, "createdAt">,
  /** Où ramène la croix d'un parcours ouvert d'ici ; par défaut, la page des parcours. */
  retour?: string,
): Promise<LigneDeParcours[]> {
  const [etats, activites, relie] = await Promise.all([
    etatsDesParcours(db),
    listActivities(db),
    messageriesReliees(db),
  ]);
  return lignesDesParcours(
    { creeLe: account.createdAt },
    etats,
    faitsDe(activites, relie),
    undefined,
    retour,
  );
}
