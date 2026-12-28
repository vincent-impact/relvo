import type { Metadata } from "next";
import {
  BACKOFFICE as FENETRES,
  echecsParJour,
  jourParis,
  poidsDeLaBase,
  receptionParHeure,
  semainierDesCrons,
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
import {
  Barres,
  Empilees,
  Legende,
  Semainier,
} from "@/components/admin/graphiques";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import {
  BACKOFFICE,
  NOMS_DES_CRONS,
  cronsManques,
  dureeDuPassage,
  etatDuServeur,
} from "@/lib/backoffice";
import { nombre, octets } from "@/lib/stockage";
import { requireAdmin } from "@/server/admin";
import { passages } from "@/server/backoffice";

export const metadata: Metadata = { title: "Serveur — Backoffice Relvo" };
export const dynamic = "force-dynamic";

// LE SERVEUR (M52.7, planche `Serveur`) — l'application et la base : ce qui
// arrive encore, heure par heure sur deux jours, ce qui a échoué, le poids de
// la base, la version en service. Un trou en pleine journée dans « ce qui
// arrive », c'est une réception en panne.

/** La version en service, telle que l'hébergeur la nomme ; nulle en local. */
function versionEnService(): string | null {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  return sha ? sha.slice(0, 7) : null;
}

export default async function ServeurPage() {
  await requireAdmin();
  const now = new Date();
  const [reception, echecs, base, notes] = await Promise.all([
    receptionParHeure({ now, heures: FENETRES.heuresDeReception }),
    echecsParJour({ now, jours: FENETRES.joursDUsage }),
    poidsDeLaBase(),
    passages(),
  ]);
  const crons = semainierDesCrons(notes.lus, jourParis(now), 7, notes.premier);
  const duJour = echecs[echecs.length - 1];
  const etat = etatDuServeur({
    dernierMessageAt: reception.dernierMessageAt,
    echecsDuJour: duJour.lectures + duJour.echanges,
    cronsManques: cronsManques(crons),
    now,
  });
  const recus = reception.heures.reduce((s, h) => s + h.email + h.whatsapp, 0);
  const enEchec = echecs.reduce((s, j) => s + j.lectures + j.echanges, 0);
  const lectures = echecs.reduce((s, j) => s + j.lectures, 0);
  const version = versionEnService();

  return (
    <Screen bottomInset={12} entree>
      <EnteteDEcran
        retour={BACKOFFICE}
        titre="Serveur"
        etat="L'application et la base"
        grand
      />
      <div className="flex flex-col gap-2.5 px-4">
        <Carte>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[21px] leading-[27px] font-extrabold tracking-[-0.01em] text-encre">
              {etat.ton === "fait" ? "Tout tourne." : "À regarder."}
            </p>
            <Puce {...etat} />
          </div>
          <Petit className="mt-1.5">
            {reception.dernierMessageAt
              ? `Le dernier message est arrivé ${depuis(reception.dernierMessageAt, now)}.`
              : "Aucun message n'est encore arrivé."}
          </Petit>
        </Carte>

        <Carte>
          <Tete
            nom="Ce qui arrive"
            sous={`${nombre(recus)} messages en deux jours`}
          />
          <div className="mt-2.5">
            <Empilees
              dessous={reception.heures.map((h) => h.email)}
              dessus={reception.heures.map((h) => h.whatsapp)}
              label={`Messages reçus chaque heure sur quarante-huit heures, e-mail et WhatsApp : ${recus} en tout`}
            />
          </div>
          <Bornes debut="il y a 48 h" milieu="il y a 24 h" fin="maintenant" />
          <Legende
            entrees={[
              { mot: "E-mail", couleur: "bg-relvo" },
              { mot: "WhatsApp", couleur: "bg-relvo-filet" },
            ]}
          />
          <Petit className="mt-1.5">
            Un trou en pleine journée, c&apos;est une réception en panne.
          </Petit>
        </Carte>

        <Carte>
          <Tete nom="Les deux crons" sous="sept jours" />
          {notes.premier ? (
            <>
              <Semainier
                lignes={crons.map((c) => ({
                  nom: NOMS_DES_CRONS[c.cron],
                  jours: c.jours,
                  label: `${NOMS_DES_CRONS[c.cron]}, sur sept jours : ${c.jours.map((j) => j.etat).join(", ")}`,
                }))}
              />
              <div className="mt-2">
                {crons.map((c) => (
                  <LigneInfo
                    key={c.cron}
                    nom={`${NOMS_DES_CRONS[c.cron]}, dernier passage`}
                    ton={
                      c.dernier
                        ? c.dernier.interrupted.length
                          ? "attente"
                          : undefined
                        : "attente"
                    }
                  >
                    {c.dernier
                      ? c.dernier.interrupted.length
                        ? `${depuis(c.dernier.startedAt, now)} · interrompu : ${c.dernier.interrupted.join(", ")}`
                        : `${depuis(c.dernier.startedAt, now)} · ${dureeDuPassage(c.dernier.durationMs)}`
                      : "aucun en sept jours"}
                  </LigneInfo>
                ))}
              </div>
              <Petit className="mt-1">
                Vert : passé. Ambre : une étape s&apos;est interrompue. Rouge :
                il n&apos;est pas allé au bout.
              </Petit>
            </>
          ) : (
            <Petit className="mt-2.5">
              Aucun passage n&apos;est encore noté : chaque cron note le sien à
              partir de son prochain passage.
            </Petit>
          )}
        </Carte>

        <Carte>
          <Tete nom="Échecs" sous="quatorze jours" />
          <div className="mt-2 flex items-end gap-3.5">
            <div className="flex-none">
              <Chiffre>{nombre(enEchec)}</Chiffre>
              <Petit>
                {enEchec
                  ? `${nombre(lectures)} à la lecture · ${nombre(enEchec - lectures)} à l'échange`
                  : "lecture ou échange"}
              </Petit>
            </div>
            <div className="flex-1">
              <Barres
                valeurs={echecs.map((j) => j.lectures + j.echanges)}
                largeur={200}
                hauteur={40}
                ecart={5}
                rouges
                label={`Échecs chaque jour sur quatorze jours : ${echecs.map((j) => j.lectures + j.echanges).join(", ")}`}
              />
            </div>
          </div>
        </Carte>

        <Carte>
          <Tete nom="La base et la version" />
          <div className="mt-1.5">
            <LigneInfo nom="Poids de la base">{octets(base)}</LigneInfo>
            <LigneInfo nom="Version en service">
              {version ?? "en local"}
            </LigneInfo>
          </div>
        </Carte>
      </div>
    </Screen>
  );
}
