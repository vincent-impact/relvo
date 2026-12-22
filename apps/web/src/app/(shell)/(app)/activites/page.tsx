import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { arbreDesActivites, passageAttendu } from "@relvo/db";
import { ArbreDesActivites } from "@/components/activites/arbre";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { ErreurDeConnexion } from "@/components/shared/erreur-de-connexion";
import {
  LigneAjouterContenu,
  ligneAjouterClasses,
} from "@/components/shared/ligne-ajouter";
import { ListeVide } from "@/components/shared/liste-vide";
import {
  ACTIVITES_EN_CHEMIN,
  AJOUTER_UNE_ACTIVITE,
  AUCUNE_ACTIVITE,
} from "@/lib/construction";
import { PARAMETRES } from "@/lib/parametres";
import { getTenantDb } from "@/server/auth-context";
import { MOTIFS_DE_RETOUR, estUnMotifDeRetour } from "@/server/courrier/retour";

export const metadata: Metadata = { title: "Activités" };

// ACTIVITÉS — l'espace de construction (M45.1, planche `A-Arbre`), ouvert
// depuis Paramètres : l'arborescence activités › dossiers. Sujets est l'endroit
// où l'on travaille ; ici on construit et on relie. La lecture vient du
// domaine (`arbreDesActivites`), les phrases de `lib/construction.ts`.
// « Ajouter une activité », en première ligne, lance le parcours de création
// (M45.9) : il n'y a pas de feuille pour cela. Un lien vers un parcours ne se
// précharge pas — l'ouvrir le note « proposé ».
// Un compte qui attend son passage aux activités (M37) lit qu'elles arrivent,
// et n'a pas de geste pour en créer.
// `?erreur=` : une connexion de boîte revenue en échec sans qu'on sache de
// quelle fiche elle était partie — le motif se dit ici, une fois.

export default async function ActivitesPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string }>;
}) {
  const { erreur } = await searchParams;
  const db = await getTenantDb();
  const [activites, attend] = await Promise.all([
    arbreDesActivites(db),
    passageAttendu(db),
  ]);
  return (
    <Screen>
      <EnteteDEcran retour={PARAMETRES} titre="Activités" />
      <div className="px-4 pt-4">
        {attend ? (
          // Le compte attend son passage (M37) : ses activités arrivent avec sa
          // carte. Aucun geste ici — en créer une l'empêcherait d'être jouée.
          <ListeVide
            titre={ACTIVITES_EN_CHEMIN.titre}
            detail={ACTIVITES_EN_CHEMIN.detail}
          />
        ) : activites.length === 0 ? (
          <ListeVide
            titre={AUCUNE_ACTIVITE.titre}
            detail={AUCUNE_ACTIVITE.detail}
          >
            <Link
              href={AUCUNE_ACTIVITE.lien.href}
              prefetch={false}
              className="mt-2 inline-flex h-11 items-center text-[14px] font-bold text-relvo-texte"
            >
              {AUCUNE_ACTIVITE.lien.mot}
            </Link>
          </ListeVide>
        ) : (
          <div className="flex flex-col gap-1.5">
            <Link
              href={AJOUTER_UNE_ACTIVITE.href}
              prefetch={false}
              className={ligneAjouterClasses}
            >
              <LigneAjouterContenu>
                {AJOUTER_UNE_ACTIVITE.mot}
              </LigneAjouterContenu>
            </Link>
            <ArbreDesActivites activites={activites} />
          </div>
        )}
      </div>
      <Suspense fallback={null}>
        <ErreurDeConnexion
          message={estUnMotifDeRetour(erreur) ? MOTIFS_DE_RETOUR[erreur] : null}
        />
      </Suspense>
    </Screen>
  );
}
