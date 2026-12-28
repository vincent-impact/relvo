import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  arbreDesActivites,
  coutDepuis,
  coutParJourDuCompte,
  debutDuMoisParis,
  derniersMessagesDuCompte,
  jourParis,
  joursDePresence,
  lireLeBilan,
  mesureDuCompte,
  nomDuCompte,
  tenantDb,
} from "@relvo/db";
import { ActivateButton } from "@/components/admin/activate-button";
import { Carte, Chiffre, Petit, Puce, Tete } from "@/components/admin/cadre";
import {
  dateCourte,
  depuis,
  libelleFournisseur,
} from "@/components/admin/format";
import { Barres, Jauge } from "@/components/admin/graphiques";
import { MenuDuCompte } from "@/components/admin/menu-du-compte";
import {
  CarteEfficacite,
  CartePerformance,
} from "@/components/bilan/indicateurs";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { couleurActivite } from "@/lib/activites";
import {
  PAGES_DU_BACKOFFICE,
  etatDeLaMessagerie,
  euros,
  niveauxDePresence,
} from "@/lib/backoffice";
import { pourcentDuQuota } from "@/lib/medias";
import { nombre } from "@/lib/stockage";
import { cn } from "@/lib/utils";
import { requireAdmin } from "@/server/admin";
import { espaceDuCompte } from "@/server/depot";

export const metadata: Metadata = { title: "Compte — Backoffice Relvo" };
export const dynamic = "force-dynamic";

// LA FICHE D'UN COMPTE (M52.4, planche `Compte`) — comment ce dirigeant se sert
// de Relvo, en un écran : sa présence, son efficacité et sa performance (les
// cartes de SON Bilan, lues de `lireLeBilan`), ce que Relvo a fait pour lui,
// ses messageries, sa charge. Ni journal, ni questions, ni rattrapages : le
// détail de l'inférence se lit par `ia:journal`. Les gestes sont dans le menu.

const NIVEAUX = ["bg-relvo/14", "bg-relvo/55", "bg-relvo"] as const;

export default async function CompteAdminPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin();
  const { id } = await params;
  const now = new Date();
  const compte = await mesureDuCompte(id, { now });
  if (!compte) notFound();
  const db = tenantDb(compte.id);
  const [bilan, espace, derniers, activites] = await Promise.all([
    lireLeBilan(db, now),
    espaceDuCompte(compte.id),
    derniersMessagesDuCompte(compte.id),
    arbreDesActivites(db),
  ]);
  const nom = nomDuCompte(compte);
  const enAttente = compte.activatedAt === null;
  const coutMois = coutDepuis(compte, debutDuMoisParis(now));
  const presence = joursDePresence(compte);
  const fait = bilan.relvo.mois;

  return (
    <Screen bottomInset={12} entree>
      <EnteteDEcran
        retour={PAGES_DU_BACKOFFICE.usage}
        titre={nom}
        etat={compte.email}
        grand
        action={
          <MenuDuCompte
            nom={nom}
            soiMeme={compte.id === admin.id}
            // Projection explicite (PITFALLS #41) : jamais la ligne entière.
            compte={{
              id: compte.id,
              email: compte.email,
              assistantEnabled: compte.assistantEnabled,
              isTest: compte.isTest,
              enAttente,
            }}
          />
        }
      />
      <div className="flex flex-col gap-2.5 px-4">
        <div className="flex flex-wrap gap-1.5 px-1 pb-0.5">
          {enAttente ? (
            <Puce mot="Demande en attente" ton="attente" />
          ) : (
            <Puce
              mot={
                compte.lastActivityAt
                  ? `Dernier geste ${depuis(compte.lastActivityAt, now)}`
                  : "Jamais venu"
              }
              ton={compte.lastActivityAt ? "fait" : "neutre"}
            />
          )}
          <Puce
            mot={`Inscrit le ${dateCourte(compte.createdAt)}`}
            ton="neutre"
          />
          {compte.isTest ? <Puce mot="Compte test" ton="neutre" /> : null}
          {!compte.assistantEnabled ? (
            <Puce mot="Assistant coupé" ton="attente" />
          ) : null}
          {activites.map((a) => (
            <span
              key={a.id}
              className="inline-flex items-center gap-1.5 rounded-(--rayon-pilule) bg-fond-puce py-[3px] pr-2.5 pl-2 text-xs leading-4 font-bold text-secondaire"
            >
              <span
                aria-hidden
                className="size-[7px] rounded-full"
                style={{
                  background: couleurActivite(a.color) ?? "var(--contour)",
                }}
              />
              {a.name}
            </span>
          ))}
        </div>

        {enAttente ? (
          <div className="verre flex items-center gap-3 rounded-(--rayon-ligne) px-3.5 py-3">
            <p className="min-w-0 flex-1 text-[13.5px] leading-[19px] text-secondaire">
              Ouvrir l&apos;accès lui envoie un e-mail.
            </p>
            <ActivateButton
              accountId={compte.id}
              email={compte.email}
              className="h-11 flex-none rounded-full bg-relvo px-4 text-sm font-bold text-white hover:bg-relvo/90"
            />
          </div>
        ) : null}

        <Carte>
          <Tete nom="Sa présence" sous="trente jours" />
          <div className="mt-2.5 flex items-center gap-3.5">
            <div className="flex-none">
              <Chiffre unite={presence > 1 ? "jours" : "jour"}>
                {presence}
              </Chiffre>
              <Petit>sur 30</Petit>
            </div>
            <span
              role="img"
              aria-label={`Il a utilisé Relvo ${presence} jours sur les trente derniers`}
              className="grid flex-1 grid-cols-10 gap-1"
            >
              {niveauxDePresence(compte.gestes).map((n, i) => (
                <span
                  key={i}
                  className={cn("aspect-square rounded-[5px]", NIVEAUX[n])}
                />
              ))}
            </span>
          </div>
          <Petit className="mt-2">
            Un carré par jour : plus il est plein, plus il a agi dans Relvo.
          </Petit>
        </Carte>

        <div className="grid grid-cols-2 gap-2.5">
          <CarteEfficacite efficacite={bilan.efficacite} />
          <CartePerformance performance={bilan.performance} />
        </div>

        <Carte>
          <Tete nom="Ce que Relvo a fait pour lui" sous="ce mois" />
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {(
              [
                [fait.lus, "messages lus"],
                [fait.sansTache, "ne demandaient rien"],
                [fait.preparees, "réponses préparées"],
              ] as const
            ).map(([n, mot]) => (
              <div key={mot}>
                <Chiffre taille="petit">{nombre(n)}</Chiffre>
                <p className="text-xs leading-4 text-secondaire">{mot}</p>
              </div>
            ))}
          </div>
        </Carte>

        <Carte>
          <Tete
            nom="Ses messageries"
            sous={
              compte.messageries.length
                ? String(compte.messageries.length)
                : null
            }
          />
          {compte.messageries.length ? (
            <div className="mt-1.5">
              {compte.messageries.map((ms) => {
                const dernier = derniers.get(ms.id) ?? null;
                return (
                  <p
                    key={ms.id}
                    className="flex items-center justify-between gap-2.5 border-t border-(--filet) py-[9px]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] leading-[18px] font-bold text-encre">
                        {ms.type === "whatsapp" ? "WhatsApp" : ms.identifier}
                      </span>
                      <span className="block truncate text-[12.5px] leading-[17px] text-secondaire">
                        {[
                          ms.provider ? libelleFournisseur(ms.provider) : null,
                          dernier ? depuis(dernier, now) : "aucun message",
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <Puce {...etatDeLaMessagerie(ms)} className="flex-none" />
                  </p>
                );
              })}
            </div>
          ) : (
            <Petit className="mt-2.5">
              Aucune messagerie n&apos;est reliée.
            </Petit>
          )}
        </Carte>

        <Carte>
          <Tete nom="Sa charge" sous="ce mois" />
          <div className="mt-2.5 grid grid-cols-3 gap-3">
            <div>
              <Chiffre taille="petit">{nombre(compte.sujetsEnCours)}</Chiffre>
              <Petit>
                {compte.sujetsEnCours > 1
                  ? "sujets en cours"
                  : "sujet en cours"}
              </Petit>
            </div>
            <div>
              <Chiffre taille="petit" unite="€">
                {coutMois.toFixed(2).replace(".", ",")}
              </Chiffre>
              <Petit>d&apos;inférence</Petit>
            </div>
            <div>
              <Chiffre taille="petit" unite="%">
                {pourcentDuQuota(espace.part)}
              </Chiffre>
              <Petit>de son espace</Petit>
              <div className="mt-2">
                <Jauge
                  part={espace.part}
                  ton={espace.part >= 0.8 ? "attente" : "fait"}
                />
              </div>
            </div>
          </div>
          {coutMois > 0 ? (
            <>
              <div className="mt-3">
                <Barres
                  valeurs={coutParJourDuCompte(compte, jourParis(now))}
                  hauteur={40}
                  dernierPlein={false}
                  label={`Son inférence chaque jour sur trente jours, ${euros(coutMois)} ce mois`}
                />
              </div>
              <Petit className="mt-1">
                Son inférence, jour après jour, sur trente jours.
              </Petit>
            </>
          ) : null}
        </Carte>
      </div>
    </Screen>
  );
}
