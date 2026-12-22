import {
  type Account,
  boiteCourte,
  etatsDesParcours,
  listActivities,
  messageriesReliees,
  passageAttendu,
  passageDuCompte,
  type TenantDb,
} from "@relvo/db";
import {
  type CompteAuxParcours,
  type EtatDeParcours,
  INSTALLER,
  passageAAnnoncer,
} from "@/lib/parcours";
import { relvoEstInstalle } from "@/lib/parcours-installer";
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
  /** Le compte attend son passage aux activités (`passageAttendu`). */
  attendSonPassage: boolean,
  /** Où il en est de ses parcours : l'application installée y laisse sa trace. */
  etats: readonly EtatDeParcours[],
): FaitsDuCompte {
  return {
    attendSonPassage,
    installee: relvoEstInstalle(etats.find((e) => e.cle === INSTALLER.cle)),
    activites: activites.length,
    boites: relie.boites.map((b) =>
      boiteCourte({ type: "email", identifier: b.adresse }),
    ),
    whatsapp: relie.whatsapp != null,
  };
}

/**
 * Ce que les parcours ont à savoir du compte : depuis quand il existe, et le
 * passage aux activités qui s'annonce à lui — rien pour un compte qui n'était
 * jamais entré avant (`passageAAnnoncer`). `etats` : où il en est de ses
 * parcours, lu par l'appelant — en cours de lecture, on l'attend ici.
 */
export async function compteAuxParcours(
  db: TenantDb,
  account: Pick<Account, "createdAt">,
  etats: readonly EtatDeParcours[] | Promise<readonly EtatDeParcours[]>,
): Promise<CompteAuxParcours> {
  const [passeLe, lus] = await Promise.all([passageDuCompte(db), etats]);
  return {
    creeLe: account.createdAt,
    passeLe: passageAAnnoncer(passeLe, lus),
  };
}

/** Les lignes des parcours du compte : faits, à faire, et où chacun s'ouvre. */
export async function parcoursDuCompte(
  db: TenantDb,
  account: Pick<Account, "createdAt">,
  /** Où ramène la croix d'un parcours ouvert d'ici ; par défaut, la page des parcours. */
  retour?: string,
): Promise<LigneDeParcours[]> {
  const lecture = etatsDesParcours(db);
  const [qui, etats, activites, relie, attend] = await Promise.all([
    compteAuxParcours(db, account, lecture),
    lecture,
    listActivities(db),
    messageriesReliees(db),
    passageAttendu(db),
  ]);
  return lignesDesParcours(
    qui,
    etats,
    faitsDe(activites, relie, attend, etats),
    undefined,
    retour,
  );
}
