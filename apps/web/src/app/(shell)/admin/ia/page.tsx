import type { Metadata } from "next";
import Link from "next/link";
import { echecsParJour, inferenceDuMois } from "@relvo/db";
import {
  Bornes,
  Carte,
  Chiffre,
  Petit,
  Puce,
  Tete,
} from "@/components/admin/cadre";
import { Anneau, Barres, Partage, Rangs } from "@/components/admin/graphiques";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import {
  BACKOFFICE,
  PAGES_DU_BACKOFFICE,
  etatDeLInference,
  euros,
  jourCourt,
  moisDe,
  partsDeLInference,
  premiersEtLeReste,
} from "@/lib/backoffice";
import { nombre } from "@/lib/stockage";
import { matiere, plafondDeLInference } from "@/server/backoffice";

export const metadata: Metadata = { title: "IA — Backoffice Relvo" };
export const dynamic = "force-dynamic";

// L'IA (M52.5, planche `Inference`) — l'inférence, sous le mot que l'écran
// emploie : ce que le modèle coûte : le mois
// contre le plafond de la clé et où il finira, chaque jour, où part l'argent,
// qui coûte, ce qui échoue. Le montant est celui que Relvo compte à chaque
// appel (le journal des sollicitations), pas la facture du fournisseur.

export default async function InferencePage() {
  const m = await matiere();
  const [i, echecs] = [
    inferenceDuMois(m, plafondDeLInference()),
    await echecsParJour({ now: m.now, jours: 7 }),
  ];
  const etat = etatDeLInference(i);
  const moyenne = i.jours.reduce((s, j) => s + j.coutEur, 0) / i.jours.length;
  const plusHaut = i.jours.reduce((a, b) => (b.coutEur > a.coutEur ? b : a));
  const parts = partsDeLInference(i.parSollicitation);
  const comptes = premiersEtLeReste(
    i.parCompte.map((c) => ({ cle: c.id, nom: c.nom, valeur: c.coutEur })),
    5,
    (n, valeur) => ({ cle: "reste", nom: `${n} autres comptes`, valeur }),
  );
  const enEchec = echecs.reduce((s, j) => s + j.lectures + j.echanges, 0);

  return (
    <Screen bottomInset={12} entree>
      <EnteteDEcran
        retour={BACKOFFICE}
        titre="IA"
        etat={`OpenAI · ${moisDe(m.aujourdhui)}`}
        grand
      />
      <div className="flex flex-col gap-2.5 px-4">
        <Carte>
          <div className="flex items-center gap-4">
            <Anneau
              part={i.plafondEur > 0 ? i.coutMoisEur / i.plafondEur : 0}
              ton={etat.ton}
              label={`${euros(i.coutMoisEur)} dépensés sur un plafond de ${euros(i.plafondEur, true)}`}
            >
              <Chiffre unite="€">{nombre(Math.round(i.coutMoisEur))}</Chiffre>
              <span className="text-xs leading-4 text-secondaire">
                sur {euros(i.plafondEur, true)}
              </span>
            </Anneau>
            <div className="min-w-0 flex-1">
              <Puce {...etat} />
              <p className="mt-2 text-[15px] leading-[21px] font-bold text-encre">
                Le mois finira vers {euros(Math.round(i.projectionEur), true)}.
              </p>
              <Petit className="mt-0.5">
                Au rythme des sept derniers jours. Le plafond est celui de la
                clé, chez OpenAI.
              </Petit>
            </div>
          </div>
        </Carte>

        <Carte>
          <Tete nom="Chaque jour" sous={`moyenne ${euros(moyenne)}`} />
          <div className="mt-2.5">
            <Barres
              valeurs={i.jours.map((j) => j.coutEur)}
              hauteur={84}
              moyenne
              label={`Coût de l'IA chaque jour sur trente jours, le plus haut à ${euros(plusHaut.coutEur)} le ${jourCourt(plusHaut.jour)}`}
            />
          </div>
          <Bornes
            debut={jourCourt(i.jours[0].jour)}
            milieu={
              plusHaut.coutEur > 0
                ? `${jourCourt(plusHaut.jour)} · ${euros(plusHaut.coutEur)}`
                : undefined
            }
            fin="aujourd'hui"
          />
        </Carte>

        <Carte>
          <Tete nom="Où part l'argent" sous="ce mois" />
          {parts.length ? (
            <Partage
              label="Coût par ce que Relvo fait"
              parts={parts.map((p) => ({ ...p, dit: euros(p.valeur) }))}
            />
          ) : (
            <Petit className="mt-2.5">Aucun appel au modèle ce mois.</Petit>
          )}
        </Carte>

        <Carte>
          <Tete nom="Par compte" sous="ce mois" />
          {comptes.length ? (
            <Rangs
              lignes={comptes.map((c) => ({ ...c, dit: euros(c.valeur) }))}
            />
          ) : (
            <Petit className="mt-2.5">
              Aucun compte n&apos;a coûté ce mois.
            </Petit>
          )}
          <p className="mt-3 text-center">
            <Link
              href={`${PAGES_DU_BACKOFFICE.usage}?tri=cout`}
              className="inline-flex min-h-11 items-center px-3 text-[13.5px] font-bold text-relvo-texte"
            >
              Voir tous les comptes
            </Link>
          </p>
        </Carte>

        <Carte>
          <Tete nom="Appels en échec" sous="sept jours" />
          <div className="mt-2 flex items-end gap-3.5">
            <div className="flex-none">
              <Chiffre>{nombre(enEchec)}</Chiffre>
              <Petit>sur {nombre(i.appelsSeptJours)} appels</Petit>
            </div>
            <div className="flex-1">
              <Barres
                valeurs={echecs.map((j) => j.lectures + j.echanges)}
                largeur={190}
                hauteur={40}
                ecart={8}
                rouges
                label={`Appels en échec chaque jour sur sept jours : ${echecs.map((j) => j.lectures + j.echanges).join(", ")}`}
              />
            </div>
          </div>
        </Carte>
      </div>
    </Screen>
  );
}
