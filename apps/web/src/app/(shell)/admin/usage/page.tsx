import type { Metadata } from "next";
import Link from "next/link";
import {
  aRegarder,
  comptesEtLeurCharge,
  nomDuCompte,
  plusChargeDesComptes,
  trierLesComptes,
  usageGeneral,
} from "@relvo/db";
import { ActivateButton } from "@/components/admin/activate-button";
import {
  Bornes,
  Carte,
  Chiffre,
  POINT,
  Petit,
  Tete,
} from "@/components/admin/cadre";
import { dateCourte } from "@/components/admin/format";
import { Barres, Courbes, Legende } from "@/components/admin/graphiques";
import { LigneDeCompte } from "@/components/admin/ligne-de-compte";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import {
  BACKOFFICE,
  MOTS_DES_ALERTES,
  PAGES_DU_BACKOFFICE,
  TRIS,
  jourCourt,
  lireLeTri,
} from "@/lib/backoffice";
import { compte as compter, nombre } from "@/lib/stockage";
import { cn } from "@/lib/utils";
import { matiere } from "@/server/backoffice";

export const metadata: Metadata = { title: "Usage — Backoffice Relvo" };
export const dynamic = "force-dynamic";

// L'USAGE (M52.3, planche `Usage`) — l'activité de tous, ce qu'il faut
// regarder, les demandes à ouvrir, puis les comptes et leur charge. Tout sort
// d'UNE matière (`matiereDuBackoffice`) et des règles du domaine : la page ne
// compte rien. Les comptes test sont à part, et hors des totaux.

const TITRE =
  "mt-2.5 px-1 text-[17px] leading-[22px] font-extrabold text-encre";

export default async function UsagePage({
  searchParams,
}: {
  searchParams: Promise<{ tri?: string }>;
}) {
  const [m, { tri: brut }] = await Promise.all([matiere(), searchParams]);
  const tri = lireLeTri(brut);
  const usage = usageGeneral(m);
  const tous = comptesEtLeurCharge(m);
  const reels = trierLesComptes(
    tous.filter((c) => !c.compte.isTest),
    tri,
  );
  const tests = trierLesComptes(
    tous.filter((c) => c.compte.isTest),
    tri,
  );
  const plusCharge = plusChargeDesComptes(tous);
  const alertes = aRegarder(reels);
  const arrivees = usage.jours.reduce((s, j) => s + j.tachesArrivees, 0);
  const faites = usage.jours.reduce((s, j) => s + j.tachesFaites, 0);
  const debut = jourCourt(usage.jours[0].jour);

  return (
    <Screen bottomInset={12} entree>
      <EnteteDEcran
        retour={BACKOFFICE}
        titre="Usage"
        etat={`${compter(usage.comptes, "compte", "comptes")} · cette semaine`}
        grand
      />
      <div className="flex flex-col gap-2.5 px-4">
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              [usage.actifsSemaine, "comptes actifs"],
              [usage.semaine.messagesLus, "messages lus"],
              [usage.semaine.tachesFaites, "tâches faites"],
            ] as const
          ).map(([n, mot]) => (
            <div
              key={mot}
              className="verre rounded-(--rayon-ligne) px-2.5 py-3"
            >
              <Chiffre taille="petit">{nombre(n)}</Chiffre>
              <p className="text-xs leading-4 text-secondaire">{mot}</p>
            </div>
          ))}
        </div>

        <Carte>
          <Tete nom="Comptes actifs" sous="chaque jour" />
          <div className="mt-2.5">
            <Barres
              valeurs={usage.jours.map((j) => j.actifs)}
              hauteur={70}
              moyenne
              label={`Comptes actifs chaque jour sur quatorze jours : ${usage.jours.map((j) => j.actifs).join(", ")}`}
            />
          </div>
          <Bornes debut={debut} fin="aujourd'hui" />
        </Carte>

        <Carte>
          <Tete nom="Arrivé et fait" sous="tâches, tous comptes" />
          {arrivees + faites > 0 ? (
            <>
              <div className="mt-2.5">
                <Courbes
                  arrive={usage.jours.map((j) => j.tachesArrivees)}
                  fait={usage.jours.map((j) => j.tachesFaites)}
                  label={`Tâches arrivées et tâches faites chaque jour sur quatorze jours : ${arrivees} arrivées, ${faites} faites`}
                />
              </div>
              <Legende
                entrees={[
                  {
                    mot: `Arrivées · ${nombre(arrivees)}`,
                    couleur: "bg-(--bilan-pression)",
                  },
                  { mot: `Faites · ${nombre(faites)}`, couleur: "bg-relvo" },
                ]}
              />
            </>
          ) : (
            <Petit className="mt-2.5">
              Aucune tâche n&apos;est arrivée depuis le {debut}.
            </Petit>
          )}
        </Carte>

        {alertes.length ? (
          <Carte>
            <Tete
              nom="À regarder"
              sous={String(alertes.reduce((s, a) => s + a.comptes.length, 0))}
            />
            <div className="mt-1.5">
              {alertes.map(({ alerte, comptes }) => {
                const mots = MOTS_DES_ALERTES[alerte];
                return (
                  <p
                    key={alerte}
                    className="flex gap-2.5 border-t border-(--filet) py-[9px]"
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "mt-1.5 size-2 flex-none rounded-full",
                        POINT[mots.ton],
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] leading-[19px] font-bold text-encre">
                        {comptes.length > 1
                          ? mots.plusieurs(comptes.length)
                          : mots.un}
                      </span>
                      <span className="block text-[12.5px] leading-[17px] text-secondaire">
                        {comptes.map((c) => c.nom).join(" · ")}
                      </span>
                    </span>
                  </p>
                );
              })}
            </div>
          </Carte>
        ) : null}

        {usage.enAttente.length ? (
          <>
            <h2 className={TITRE}>À ouvrir</h2>
            {usage.enAttente.map((c) => (
              <div
                key={c.id}
                className="verre flex items-center gap-3 rounded-(--rayon-ligne) px-3.5 py-[11px]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] leading-5 font-bold text-encre">
                    {nomDuCompte(c)}
                  </span>
                  <span className="block truncate text-[12.5px] leading-[17px] text-secondaire">
                    demande du {dateCourte(c.createdAt)}
                  </span>
                </span>
                <ActivateButton
                  accountId={c.id}
                  email={c.email}
                  className="h-11 flex-none rounded-full bg-relvo px-4 text-sm font-bold text-white hover:bg-relvo/90"
                />
              </div>
            ))}
          </>
        ) : null}

        <h2 className={cn(TITRE, "flex items-baseline justify-between")}>
          Comptes
          <span className="text-[12.5px] leading-[17px] font-normal text-secondaire">
            {compter(reels.length, "ouvert", "ouverts")}
          </span>
        </h2>
        <nav aria-label="Trier les comptes" className="flex gap-1.5 px-0.5">
          {TRIS.map((t) => (
            <Link
              key={t.cle}
              href={`${PAGES_DU_BACKOFFICE.usage}?tri=${t.cle}`}
              aria-current={t.cle === tri ? "true" : undefined}
              replace
              scroll={false}
              className={cn(
                "flex h-9 items-center rounded-full px-3.5 text-[13px] font-bold",
                t.cle === tri
                  ? "bg-relvo text-white"
                  : "verre text-relvo-texte",
              )}
            >
              {t.mot}
            </Link>
          ))}
        </nav>
        {reels.length ? (
          reels.map((c) => (
            <LigneDeCompte
              key={c.compte.id}
              compte={c}
              plusCharge={plusCharge}
              now={m.now}
            />
          ))
        ) : (
          <Petit className="px-1">Aucun compte ouvert.</Petit>
        )}

        {tests.length ? (
          <>
            <h2 className={cn(TITRE, "flex items-baseline justify-between")}>
              Comptes test
              <span className="text-[12.5px] leading-[17px] font-normal text-secondaire">
                hors des totaux
              </span>
            </h2>
            {tests.map((c) => (
              <LigneDeCompte
                key={c.compte.id}
                compte={c}
                plusCharge={plusCharge}
                now={m.now}
              />
            ))}
          </>
        ) : null}
      </div>
    </Screen>
  );
}
