import type { Metadata } from "next";
import Link from "next/link";
import { arbreDesActivites } from "@relvo/db";
import { ArbreDesActivites } from "@/components/activites/arbre";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { ListeVide } from "@/components/shared/liste-vide";
import { AUCUNE_ACTIVITE } from "@/lib/construction";
import { PARAMETRES } from "@/lib/parametres";
import { getTenantDb } from "@/server/auth-context";

export const metadata: Metadata = { title: "Activités" };

// ACTIVITÉS — l'espace de construction (M45.1, planche `A-Arbre`), ouvert
// depuis Paramètres : l'arborescence activités › dossiers. Sujets est l'endroit
// où l'on travaille ; ici on construit et on relie. La lecture vient du
// domaine (`arbreDesActivites`), les phrases de `lib/construction.ts`.

export default async function ActivitesPage() {
  const db = await getTenantDb();
  const activites = await arbreDesActivites(db);
  return (
    <Screen>
      <EnteteDEcran retour={PARAMETRES} titre="Activités" />
      <div className="px-4 pt-4">
        {activites.length === 0 ? (
          <ListeVide
            titre={AUCUNE_ACTIVITE.titre}
            detail={AUCUNE_ACTIVITE.detail}
          >
            <Link
              href={AUCUNE_ACTIVITE.lien.href}
              className="mt-2 inline-flex h-11 items-center text-[14px] font-bold text-relvo-texte"
            >
              {AUCUNE_ACTIVITE.lien.mot}
            </Link>
          </ListeVide>
        ) : (
          <ArbreDesActivites activites={activites} />
        )}
      </div>
    </Screen>
  );
}
