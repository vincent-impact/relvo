import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { METIERS, ouvrirLActivite } from "@relvo/db";
import { FicheDActivite } from "@/components/activites/fiche";
import { Screen } from "@/components/layout/screen";
import { ErreurDeConnexion } from "@/components/shared/erreur-de-connexion";
import { PollRefresh } from "@/components/shared/poll-refresh";
import { ongletDemande } from "@/lib/construction";
import { getTenantDb } from "@/server/auth-context";
import {
  avecLeurEtat,
  messagerieEnRoute,
  veillerSurLesLectures,
} from "@/server/boites";
import { MOTIFS_DE_RETOUR, estUnMotifDeRetour } from "@/server/courrier/retour";

export const metadata: Metadata = { title: "Activité" };

// LA FICHE D'UNE ACTIVITÉ (M45.3, planches `A-Fiche-*`) — poussée depuis
// l'arborescence. Une lecture du domaine (`ouvrirLActivite`) : ses messageries,
// ses dossiers, ses instructions. L'état d'une boîte est celui que son
// fournisseur dit, pas le souvenir qu'on en a (`avecLeurEtat`, PITFALLS #53).
// `?erreur=` : le motif d'une connexion revenue en échec, dit une fois.
// `?connected=1` : le retour de la page du fournisseur — la fiche se
// rafraîchit tant que ce qu'on vient de relier se met en route, puis tant
// que Relvo lit le courrier d'une de ses boîtes.

export default async function ActivitePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    onglet?: string;
    erreur?: string;
    connected?: string;
  }>;
}) {
  const [{ id }, { onglet, erreur, connected }] = await Promise.all([
    params,
    searchParams,
  ]);
  const db = await getTenantDb();
  const fiche = await ouvrirLActivite(db, id);
  if (!fiche) notFound();

  const [boites, whatsapp] = await Promise.all([
    avecLeurEtat(db, fiche.boites),
    fiche.whatsapp
      ? avecLeurEtat(db, [fiche.whatsapp]).then((b) => b[0]!)
      : null,
  ]);

  // Ce que la page des messageries faisait en passant : reprendre une lecture
  // en panne, demander celle qui manque — après la réponse.
  after(() => veillerSurLesLectures(db));
  const seMetEnRoute =
    boites.some((b) => b.enLecture) ||
    (connected === "1" && (await messagerieEnRoute(db)));

  return (
    <Screen>
      <FicheDActivite
        activite={fiche.activite}
        activites={fiche.activites}
        boites={boites}
        whatsapp={whatsapp}
        dossiers={fiche.dossiers}
        instructions={fiche.instructions.map((n) => ({
          id: n.id,
          name: n.name,
          content: n.content,
          active: n.active,
        }))}
        peutRelierUneBoite={fiche.peutRelierUneBoite}
        ongletOuvert={ongletDemande(onglet)}
        maintenant={new Date()}
        contenu={fiche.contenu}
        metiers={METIERS}
      />
      {seMetEnRoute ? <PollRefresh /> : null}
      <Suspense fallback={null}>
        <ErreurDeConnexion
          message={estUnMotifDeRetour(erreur) ? MOTIFS_DE_RETOUR[erreur] : null}
        />
      </Suspense>
    </Screen>
  );
}
