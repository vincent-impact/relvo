import type { Metadata } from "next";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import {
  BilanDesParcoursEnTete,
  LigneDeLaListe,
} from "@/components/parcours/liste";
import { PARAMETRES } from "@/lib/parametres";
import { bilanDesParcours } from "@/lib/parcours-liste";
import { getTenantDb, requireAccount } from "@/server/auth-context";
import { parcoursDuCompte } from "@/server/parcours";

export const metadata: Metadata = { title: "Parcours — Relvo" };

// Parcours — un écran poussé depuis Paramètres (M46.2, planche
// `B-Retrouver-Plus`) : tous les parcours du compte, ceux qui sont faits et
// ceux qui restent. Les règles sont dans `lib/parcours-liste.ts`, la matière
// dans `server/parcours.ts`. Un parcours, lui, vit à `/parcours/<clé>`, hors
// de l'application.

export default async function ParcoursListePage() {
  const [account, db] = await Promise.all([requireAccount(), getTenantDb()]);
  const lignes = await parcoursDuCompte(db, account);
  return (
    <Screen>
      <EnteteDEcran retour={PARAMETRES} titre="Parcours" />
      <div className="flex flex-col gap-3.5 px-4 pt-4">
        <BilanDesParcoursEnTete bilan={bilanDesParcours(lignes)} />
        <nav aria-label="Parcours" className="flex flex-col gap-1.5">
          {lignes.map((ligne) => (
            <LigneDeLaListe key={ligne.parcours.cle} ligne={ligne} />
          ))}
        </nav>
      </div>
    </Screen>
  );
}
