import { type Account, etatsDesParcours, type TenantDb } from "@relvo/db";
import { Decouvrir } from "@/components/parcours/decouvrir";
import { DessinALaMain } from "@/components/parcours/dessins/dessin";
import * as DESSINS_DE_DECOUVRIR from "@/components/parcours/dessins/decouvrir";
import { type Parcours, parcoursSuivant } from "@/lib/parcours";
import { ECRANS_DE_DECOUVRIR } from "@/lib/parcours-decouvrir";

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

/** « Découvrir Relvo » (M46.3) : six dessins, et le parcours qui suit. */
const decouvrir: EcransDeParcours = async ({
  parcours,
  account,
  db,
  depart,
  retour,
}) => {
  const etats = await etatsDesParcours(db);
  return (
    <Decouvrir
      parcours={parcours}
      prenom={account.firstName}
      dessins={ECRANS_DE_DECOUVRIR.map((e) => (
        <DessinALaMain key={e.dessin} dessin={DESSINS_DE_DECOUVRIR[e.dessin]} />
      ))}
      depart={depart}
      retour={retour}
      suivant={parcoursSuivant(parcours.cle, etats)}
    />
  );
};

export const ECRANS_DES_PARCOURS: Record<string, EcransDeParcours> = {
  decouvrir,
};
