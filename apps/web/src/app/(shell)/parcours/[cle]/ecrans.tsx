import type { Account, TenantDb } from "@relvo/db";
import type { Parcours } from "@/lib/parcours";

// LES ÉCRANS DE CHAQUE PARCOURS, par clé (M46.10) : un composant serveur qui
// lit ce dont le parcours a besoin et rend ses écrans. Écrire un nouveau
// parcours, c'est une entrée dans `lib/parcours.ts` et une ligne ici.

export type EcransDeParcours = (props: {
  parcours: Parcours;
  account: Account;
  db: TenantDb;
  /** L'écran où le compte s'était arrêté. */
  depart: number;
  /** Ce que le compte avait gardé en route, tel quel. */
  brouillon: unknown;
  /** Où ramène la croix. */
  retour: string;
  /** Ce que l'adresse porte — le retour d'un fournisseur, par exemple. */
  query: Record<string, string | string[] | undefined>;
}) => React.ReactNode | Promise<React.ReactNode>;

export const ECRANS_DES_PARCOURS: Record<string, EcransDeParcours> = {};
