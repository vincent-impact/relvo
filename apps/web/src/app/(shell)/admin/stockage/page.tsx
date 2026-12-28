import type { Metadata } from "next";
import {
  countPendingFileDeletions,
  nomDuCompte,
  poidsStockeParJour,
} from "@relvo/db";
import {
  Bornes,
  Carte,
  Chiffre,
  LigneInfo,
  Petit,
  Puce,
  Tete,
} from "@/components/admin/cadre";
import { depuis } from "@/components/admin/format";
import { Anneau, Partage, Rangs, Surface } from "@/components/admin/graphiques";
import { RelireBucket } from "@/components/admin/relire-bucket";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { BACKOFFICE, etatDuStockage, jourCourt } from "@/lib/backoffice";
import { partDuQuota, pourcentDuQuota } from "@/lib/medias";
import { NETTOYAGE_ACTIF } from "@/lib/nettoyage";
import {
  FAMILLES,
  LIBELLE_FAMILLE,
  compte as compter,
  octets,
} from "@/lib/stockage";
import { requireAdmin } from "@/server/admin";
import { matiere, passages, stockage } from "@/server/backoffice";
import { poidsStocke } from "@/server/stockage-mesure";
import { passerLeNettoyage } from "@/server/nettoyage";

export const metadata: Metadata = { title: "Stockage — Backoffice Relvo" };
export const dynamic = "force-dynamic";

// LE STOCKAGE (M52.6, planche `Stockage` ; les lectures sont celles de M25.1)
// — le poids contre le repère, ce qui pèse, ce qui restera et ce qui partira,
// chaque compte contre son espace, et le ménage. La page ne nettoie rien :
// elle annonce ce que le passage du matin retirera.

export default async function StockagePage() {
  await requireAdmin();
  const now = new Date();
  const [mesure, m, enFile, nettoyage, notes] = await Promise.all([
    stockage(),
    matiere(),
    countPendingFileDeletions(),
    // Toujours une SIMULATION ici.
    passerLeNettoyage({ budgetMs: 20_000, reel: false, now }),
    passages(),
  ]);
  const courbe = poidsStockeParJour(notes.lus);
  const { bucket, pieces } = mesure;
  const stocke = poidsStocke(mesure);
  const etat = etatDuStockage(stocke, mesure.repereOctets);
  const [valeur, unite] = octets(stocke).split(" ");
  const fichiers =
    bucket?.total.objets ?? pieces.total.pieces + mesure.connaissances.fichiers;

  const familles = FAMILLES.map((f) => ({
    nom: LIBELLE_FAMILLE[f],
    valeur: pieces.parFamille[f].octets,
  }))
    .filter((f) => f.valeur > 0)
    .sort((a, b) => b.valeur - a.valeur);
  const partira = pieces.libres.octets + pieces.ignorees.octets;
  const comptes = m.comptes
    .map((c) => ({
      cle: c.id,
      nom: nomDuCompte(c),
      valeur: pourcentDuQuota(
        partDuQuota(pieces.parCompte[c.id]?.octets ?? 0, mesure.quotaOctets),
      ),
    }))
    .filter((c) => c.valeur > 0)
    .sort((a, b) => b.valeur - a.valeur)
    .slice(0, 6);

  return (
    <Screen bottomInset={12} entree>
      <EnteteDEcran
        retour={BACKOFFICE}
        titre="Stockage"
        etat="Cloudflare R2"
        grand
      />
      <div className="flex flex-col gap-2.5 px-4">
        <Carte>
          <div className="flex items-center gap-4">
            <Anneau
              part={mesure.repereOctets > 0 ? stocke / mesure.repereOctets : 0}
              ton={etat.ton}
              label={`${octets(stocke)} stockés sur un repère de ${octets(mesure.repereOctets)}`}
            >
              <Chiffre unite={unite}>{valeur}</Chiffre>
              <span className="text-xs leading-4 text-secondaire">
                sur {octets(mesure.repereOctets)}
              </span>
            </Anneau>
            <div className="min-w-0 flex-1">
              <Puce {...etat} />
              <p className="mt-2 text-[15px] leading-[21px] font-bold text-encre">
                {compter(fichiers, "fichier", "fichiers")}.
              </p>
              <Petit className="mt-0.5">
                {bucket
                  ? `Lu chez le fournisseur ${depuis(new Date(bucket.luLe), now)}.`
                  : "Le fournisseur n'a pas répondu : c'est ce que la base connaît."}
              </Petit>
            </div>
          </div>
        </Carte>

        <Carte>
          <Tete
            nom="Depuis un mois"
            sous={
              courbe.length > 1
                ? `${courbe[courbe.length - 1].octets >= courbe[0].octets ? "+" : "−"}\u00a0${octets(Math.abs(courbe[courbe.length - 1].octets - courbe[0].octets)) || "0"}`
                : null
            }
          />
          {courbe.length > 1 ? (
            <>
              <div className="mt-2.5">
                <Surface
                  valeurs={courbe.map((c) => c.octets)}
                  label={`Poids stocké, mesuré chaque matin, de ${octets(courbe[0].octets)} le ${jourCourt(courbe[0].jour)} à ${octets(courbe[courbe.length - 1].octets)}`}
                />
              </div>
              <Bornes debut={jourCourt(courbe[0].jour)} fin="ce matin" />
              <Petit className="mt-1.5">
                Mesuré chaque matin, après le nettoyage.
              </Petit>
            </>
          ) : (
            <Petit className="mt-2.5">
              La courbe se trace à partir de deux matins : le poids se note
              chaque matin, après le nettoyage.
            </Petit>
          )}
        </Carte>

        <Carte>
          <Tete nom="Ce qui pèse" />
          {familles.length ? (
            <Partage
              label="Poids par type de fichier"
              parts={familles.map((f) => ({ ...f, dit: octets(f.valeur) }))}
            />
          ) : (
            <Petit className="mt-2.5">Rien n&apos;est stocké.</Petit>
          )}
        </Carte>

        {pieces.tenues.octets + partira > 0 ? (
          <Carte>
            <Tete nom="Ce qui reste, ce qui partira" />
            <Partage
              label="Poids selon ce qui le tient"
              parts={[
                {
                  nom: "Porté par un sujet : reste",
                  valeur: pieces.tenues.octets,
                  dit: octets(pieces.tenues.octets),
                },
                {
                  nom: "Sans sujet : part à trente jours",
                  valeur: partira,
                  dit: octets(partira),
                },
              ].filter((p) => p.valeur > 0)}
            />
          </Carte>
        ) : null}

        <Carte>
          <Tete nom="Par compte" sous="de son espace" />
          {comptes.length ? (
            <Rangs
              max={100}
              lignes={comptes.map((c) => ({
                ...c,
                dit: `${c.valeur} %`,
                ton: c.valeur >= 80 ? ("attente" as const) : undefined,
              }))}
            />
          ) : (
            <Petit className="mt-2.5">Aucun compte ne stocke rien.</Petit>
          )}
          <Petit className="mt-2.5">
            Au bout de son espace ({octets(mesure.quotaOctets)}), plus rien ne
            se stocke de lui-même pour ce compte.
          </Petit>
        </Carte>

        <Carte>
          <Tete
            nom="Le ménage"
            sous={NETTOYAGE_ACTIF ? "chaque matin" : "à l'arrêt"}
          />
          <div className="mt-1.5">
            <LigneInfo
              nom={
                NETTOYAGE_ACTIF
                  ? "Demain matin, le nettoyage retire"
                  : "Le nettoyage retirerait"
              }
            >
              {nettoyage.bilan.octets > 0
                ? octets(nettoyage.bilan.octets)
                : "rien"}
            </LigneInfo>
            <LigneInfo
              nom="En attente d'effacement"
              ton={enFile ? "attente" : undefined}
            >
              {enFile
                ? compter(enFile, "fichier", "fichiers")
                : "aucun fichier"}
            </LigneInfo>
            {bucket ? (
              <LigneInfo
                nom="Fichiers sans propriétaire"
                ton={bucket.sansProprietaire.objets ? "urgent" : undefined}
              >
                {bucket.sansProprietaire.objets
                  ? `${compter(bucket.sansProprietaire.objets, "fichier", "fichiers")} · ${octets(bucket.sansProprietaire.octets)}`
                  : "aucun"}
              </LigneInfo>
            ) : null}
            {bucket?.manquants ? (
              <LigneInfo nom="Pièces absentes du stockage" ton="urgent">
                {compter(bucket.manquants, "pièce", "pièces")}
              </LigneInfo>
            ) : null}
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <Petit>
              « Sans propriétaire » : stocké, mais ni en base ni en file — ce
              qu&apos;un effacement a laissé.
            </Petit>
            <RelireBucket />
          </div>
        </Carte>
      </div>
    </Screen>
  );
}
