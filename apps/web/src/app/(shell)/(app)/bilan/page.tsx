import type { Metadata } from "next";
import { lireLeBilan, messageriesReliees } from "@relvo/db";
import {
  CarteEfficacite,
  CarteElan,
  CartePerformance,
} from "@/components/bilan/indicateurs";
import { PanneauxAGlisser } from "@/components/bilan/panneaux";
import { CarteDePression } from "@/components/bilan/pression";
import { CeQueRelvoAFaitPourVous } from "@/components/bilan/relvo-a-fait";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { LienDeParcours } from "@/components/parcours/lien-de-parcours";
import {
  BILAN,
  MOTS_DU_BILAN,
  SOUS_PRESSION,
  matiereDuBilan,
  vientDeLAccueil,
} from "@/lib/bilan";
import { ACCUEIL } from "@/lib/fin-de-lecture";
import { PARAMETRES } from "@/lib/parametres";
import { BOITE, adresseDuParcours } from "@/lib/parcours";
import { getTenantDb } from "@/server/auth-context";

export const metadata: Metadata = { title: "Bilan — Relvo" };

// LE BILAN (M47.7, 04 §15, planches `M-Bilan*`, `V-Bilan`) — un écran poussé
// depuis Paramètres ou depuis « Cette semaine », sur l'accueil (M47.8) : le
// même écran, et sa flèche ramène d'où l'on vient (`?de=`). Avec le dock.
// Deux familles de chiffres, jamais mêlées (invariant n° 37) : où en est le
// dirigeant — l'efficacité, la performance, l'élan, puis la pression et sa
// réponse, tâches et sujets à faire glisser — ; et, à part, ce que Relvo a
// fait pour lui. Aucune liste de sujets, aucun temps gagné.
//
// Tout se lit d'UNE lecture du domaine (`lireLeBilan`) : la page ne compte
// rien. Sans matière, une carte dit ce qui lui manque et ne montre aucun
// chiffre (M47.9, `matiereDuBilan`).

const PANNEAU = "w-[calc(100%-32px)] flex-none snap-center";

export default async function BilanPage({
  searchParams,
}: {
  searchParams: Promise<{ de?: string }>;
}) {
  const [db, { de }] = await Promise.all([getTenantDb(), searchParams]);
  const [bilan, relie] = await Promise.all([
    lireLeBilan(db),
    messageriesReliees(db),
  ]);
  const matiere = matiereDuBilan(
    bilan,
    relie.boites.length > 0 || relie.whatsapp !== null,
  );
  const m = MOTS_DU_BILAN;
  return (
    <Screen>
      <EnteteDEcran
        retour={vientDeLAccueil(de) ? ACCUEIL : PARAMETRES}
        titre={m.titre}
        grand
      />
      <div className="flex flex-col px-4 pb-4">
        <div className="grid grid-cols-2 gap-2">
          <CarteEfficacite efficacite={bilan.efficacite} />
          <CartePerformance performance={bilan.performance} />
        </div>
        <div className="mt-2">
          <CarteElan elan={bilan.elan} />
        </div>

        <h2 className="flex min-h-[38px] items-end px-1 pt-3 text-[13px] leading-[18px] font-extrabold text-secondaire">
          {m.pression.titre}
        </h2>
        {matiere.pression ? (
          <PanneauxAGlisser
            libelle={m.pression.glisser}
            noms={[SOUS_PRESSION.taches.nom, SOUS_PRESSION.sujets.nom]}
          >
            <CarteDePression
              quoi="taches"
              pression={bilan.pression.taches}
              className={PANNEAU}
            />
            <CarteDePression
              quoi="sujets"
              pression={bilan.pression.sujets}
              className={PANNEAU}
            />
          </PanneauxAGlisser>
        ) : (
          <section className="verre mt-1.5 rounded-(--rayon-ligne) px-3.5 py-3">
            <p className="text-[13px] leading-[19px] text-secondaire">
              {m.pression.manque}
            </p>
            <div className="mt-3">
              <LienDeParcours
                parcours={BOITE}
                href={adresseDuParcours(BOITE.cle, BILAN)}
              />
            </div>
          </section>
        )}

        <CeQueRelvoAFaitPourVous fait={bilan.relvo} matiere={matiere.relvo} />
      </div>
    </Screen>
  );
}
