import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { after } from "next/server";
import {
  arbreDesActivites,
  messageriesDuCompte,
  passageAttendu,
  type TenantDb,
} from "@relvo/db";
import { ArbreDesActivites } from "@/components/activites/arbre";
import { MessageriesDuCompte } from "@/components/activites/messageries-du-compte";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { ErreurDeConnexion } from "@/components/shared/erreur-de-connexion";
import {
  LigneAjouterContenu,
  ligneAjouterClasses,
} from "@/components/shared/ligne-ajouter";
import { ListeVide } from "@/components/shared/liste-vide";
import { PollRefresh } from "@/components/shared/poll-refresh";
import {
  ACTIVITES_EN_CHEMIN,
  AJOUTER_UNE_ACTIVITE,
  AUCUNE_ACTIVITE,
} from "@/lib/construction";
import { PARAMETRES } from "@/lib/parametres";
import { getTenantDb } from "@/server/auth-context";
import {
  avecLeurEtat,
  messagerieEnRoute,
  veillerSurLesLectures,
} from "@/server/boites";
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
// et n'a pas de geste pour en créer. Ses MESSAGERIES se montrent ici, faute de
// fiche où les trouver : leur état est celui que le fournisseur dit
// (`avecLeurEtat`, PITFALLS #53), et celle qui se tait se reconnecte — le
// retour du fournisseur ramène ici (`?connected=1`).
// `?erreur=` : une connexion de boîte revenue en échec sans qu'on sache de
// quelle fiche elle était partie — le motif se dit ici, une fois.

/** Les messageries d'un compte sans activité, leur état demandé au fournisseur. */
async function messageriesEnAttente(db: TenantDb) {
  const lues = await messageriesDuCompte(db);
  const [boites, whatsapp] = await Promise.all([
    avecLeurEtat(db, lues.boites),
    lues.whatsapp ? avecLeurEtat(db, [lues.whatsapp]).then((b) => b[0]!) : null,
  ]);
  return { boites, whatsapp };
}

export default async function ActivitesPage({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string; connected?: string }>;
}) {
  const { erreur, connected } = await searchParams;
  const db = await getTenantDb();
  const [activites, attend] = await Promise.all([
    arbreDesActivites(db),
    passageAttendu(db),
  ]);
  const messageries = attend ? await messageriesEnAttente(db) : null;
  // Ce que la fiche d'une activité fait en passant : reprendre une lecture en
  // panne, demander celle qui manque — après la réponse.
  if (messageries) after(() => veillerSurLesLectures(db));
  const seMetEnRoute =
    messageries != null &&
    (messageries.boites.some((b) => b.enLecture) ||
      (connected === "1" && (await messagerieEnRoute(db))));
  return (
    <Screen>
      <EnteteDEcran retour={PARAMETRES} titre="Activités" />
      <div className="px-4 pt-4">
        {attend ? (
          // Le compte attend son passage (M37) : ses activités arrivent avec sa
          // carte. Aucun geste ici — en créer une l'empêcherait d'être jouée.
          <>
            <ListeVide
              titre={ACTIVITES_EN_CHEMIN.titre}
              detail={ACTIVITES_EN_CHEMIN.detail}
            />
            {messageries ? (
              <MessageriesDuCompte
                boites={messageries.boites}
                whatsapp={messageries.whatsapp}
                maintenant={new Date()}
              />
            ) : null}
          </>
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
      {seMetEnRoute ? <PollRefresh /> : null}
      <Suspense fallback={null}>
        <ErreurDeConnexion
          message={estUnMotifDeRetour(erreur) ? MOTIFS_DE_RETOUR[erreur] : null}
        />
      </Suspense>
    </Screen>
  );
}
