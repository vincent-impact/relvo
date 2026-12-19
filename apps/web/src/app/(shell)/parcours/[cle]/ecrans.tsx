import {
  type Account,
  COULEURS_ACTIVITE,
  etatsDesParcours,
  listActivities,
  messageriesReliees,
  METIERS,
  type TenantDb,
} from "@relvo/db";
import { CreerUneActivite } from "@/components/parcours/creer-une-activite";
import { Decouvrir } from "@/components/parcours/decouvrir";
import { DessinALaMain } from "@/components/parcours/dessins/dessin";
import * as DESSINS_DE_DECOUVRIR from "@/components/parcours/dessins/decouvrir";
import { ACTIVITE, type Parcours, parcoursSuivant } from "@/lib/parcours";
import {
  couleurProposee,
  ecranDeReprise,
  lireLeBrouillon,
} from "@/lib/parcours-activite";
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
  const [etats, activites] = await Promise.all([
    etatsDesParcours(db),
    listActivities(db),
  ]);
  return (
    <Decouvrir
      parcours={parcours}
      prenom={account.firstName}
      dessins={ECRANS_DE_DECOUVRIR.map((e) => (
        <DessinALaMain key={e.dessin} dessin={DESSINS_DE_DECOUVRIR[e.dessin]} />
      ))}
      depart={depart}
      retour={retour}
      // Un compte qui a déjà une activité n'a pas à en créer une pour commencer.
      suivant={parcoursSuivant(
        parcours.cle,
        etats,
        undefined,
        activites.length > 0 ? [ACTIVITE.cle] : [],
      )}
    />
  );
};

/** Ce que l'aperçu de la couleur montre : un sujet d'exemple, ouvert depuis peu. */
const APERCU = {
  tache: "Valider le devis de l’enseigne",
  jour: "ven.",
  sujet: "Ouverture Nîmes",
  joursOuvert: 17,
};

/**
 * « Créer une activité » (M46.4) : les métiers et la palette du domaine, ce que
 * le compte a déjà — ses activités, ses messageries reliées —, et le brouillon
 * qu'il avait laissé.
 */
const activite: EcransDeParcours = async ({
  parcours,
  db,
  depart,
  brouillon,
  retour,
}) => {
  const [etats, activites, relie] = await Promise.all([
    etatsDesParcours(db),
    listActivities(db),
    messageriesReliees(db),
  ]);
  const lu = lireLeBrouillon(brouillon);
  return (
    <CreerUneActivite
      parcours={parcours}
      depart={ecranDeReprise(depart, lu)}
      brouillon={lu}
      retour={retour}
      metiers={METIERS}
      nomsPris={activites.map((a) => a.name)}
      couleurProposee={couleurProposee(
        COULEURS_ACTIVITE,
        activites.map((a) => a.color),
      )}
      relie={{
        adresses: relie.boites.map((b) => b.adresse),
        whatsapp: relie.whatsapp?.numero ?? null,
      }}
      apercu={{
        tache: APERCU.tache,
        jour: APERCU.jour,
        sujet: APERCU.sujet,
        depuis: new Date(
          Date.now() - APERCU.joursOuvert * 86_400_000,
        ).toISOString(),
      }}
      suivant={parcoursSuivant(parcours.cle, etats)}
    />
  );
};

export const ECRANS_DES_PARCOURS: Record<string, EcransDeParcours> = {
  decouvrir,
  activite,
};
