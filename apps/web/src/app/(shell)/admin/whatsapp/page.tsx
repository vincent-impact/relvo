import type { Metadata } from "next";
import {
  BACKOFFICE as FENETRES,
  FIN_DE_L_AGREGATEUR,
  messageriesDuFournisseur,
  passageHorsDeLAgregateur,
  receptionParHeure,
  receptionParJour,
  reponsesDuServeur,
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
import {
  Barres,
  Jauge,
  Pastilles,
  Semainier,
} from "@/components/admin/graphiques";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { JOUR_DE_LA_FIN_DE_L_AGREGATEUR } from "@/lib/agregateur";
import {
  BACKOFFICE,
  NOMS_DES_CRONS,
  etatDeWhatsApp,
  jourCourt,
  type Ton,
} from "@/lib/backoffice";
import { compte as compter, nombre } from "@/lib/stockage";
import { requireAdmin } from "@/server/admin";
import { matiere, passages, veille } from "@/server/backoffice";

export const metadata: Metadata = { title: "WhatsApp — Backoffice Relvo" };
export const dynamic = "force-dynamic";

// LE SERVEUR WHATSAPP (M52.8, planche `WhatsApp` ; la veille est celle de
// M51.13) — répond-il, où en sont les messageries qu'il sert, ce qu'il reçoit,
// et où en est le passage hors de l'agrégateur. Une LECTURE : ce qui se répare
// se répare sur la machine (`infra/whatsapp/README.md`), ou par les crons.

const TON: Record<string, Ton> = {
  reliee: "fait",
  "a-reconnecter": "attente",
  bloquee: "attente",
};

export default async function WhatsAppPage() {
  await requireAdmin();
  const [v, m, notes] = await Promise.all([veille(), matiere(), passages()]);
  const reponses = reponsesDuServeur(notes.lus, m.aujourdhui, 7);
  const aDitQuelqueChose = reponses.some((r) =>
    r.jours.some((j) => j.etat !== "inconnu"),
  );
  const jours = FENETRES.joursDUsage;
  const reception = await receptionParHeure({
    now: m.now,
    heures: jours * 24,
    fournisseur: "waha",
  });
  const parJour = receptionParJour(reception, m.aujourdhui, jours);
  const messageries = messageriesDuFournisseur(m, "waha");
  const de = (etat: string) => messageries.filter((x) => x.etat === etat);
  const passage = passageHorsDeLAgregateur(m);
  const restants = passage.whatsapp.restants + passage.boitesRestantes;
  const joursRestants = Math.ceil(
    (FIN_DE_L_AGREGATEUR.getTime() - m.now.getTime()) / 86_400_000,
  );
  const total = passage.whatsapp.passes + passage.whatsapp.restants;

  return (
    <Screen bottomInset={12} entree>
      <EnteteDEcran
        retour={BACKOFFICE}
        titre="WhatsApp"
        etat="Le serveur de l'organisation"
        grand
      />
      <div className="flex flex-col gap-2.5 px-4">
        {v.regle ? (
          <Carte>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[21px] leading-[27px] font-extrabold tracking-[-0.01em] text-encre">
                {v.repond ? "Il répond." : "Il ne répond pas."}
              </p>
              {v.repond ? (
                v.version ? (
                  <Puce mot={`Version ${v.version}`} ton="neutre" />
                ) : null
              ) : (
                <Puce
                  {...etatDeWhatsApp({
                    repond: false,
                    aReconnecter: 0,
                    bloquees: 0,
                  })}
                />
              )}
            </div>
            {messageries.length ? (
              <div className="mt-3.5">
                <Pastilles
                  taille={22}
                  tons={messageries.map((x) => TON[x.etat])}
                  label={`${messageries.length} messageries : ${de("reliee").length} reliées, ${de("a-reconnecter").length} à reconnecter, ${de("bloquee").length} bloquées`}
                />
              </div>
            ) : null}
            <div className="mt-2.5">
              <LigneInfo nom="Reliées">{de("reliee").length}</LigneInfo>
              <LigneInfo
                nom="À reconnecter"
                ton={de("a-reconnecter").length ? "attente" : undefined}
              >
                {de("a-reconnecter").length
                  ? de("a-reconnecter")
                      .map((x) => x.compte)
                      .join(" · ")
                  : "aucune"}
              </LigneInfo>
              <LigneInfo
                nom="Bloquées par WhatsApp"
                ton={de("bloquee").length ? "attente" : undefined}
              >
                {de("bloquee").length
                  ? de("bloquee")
                      .map((x) => x.compte)
                      .join(" · ")
                  : "aucune"}
              </LigneInfo>
              {v.repond && v.sansMessagerie ? (
                <LigneInfo nom="Sessions sans messagerie" ton="urgent">
                  {v.sansMessagerie}
                </LigneInfo>
              ) : null}
            </div>
            {!v.repond ? (
              <Petit className="mt-1.5">
                Les messageries ne passent pas « à reconnecter » pour autant :
                les dirigeants n&apos;y peuvent rien.
              </Petit>
            ) : null}
          </Carte>
        ) : (
          <Carte>
            <Tete nom="Aucun serveur n'est réglé" />
            <Petit className="mt-2">
              Sans adresse de serveur, Relvo ne relie aucun WhatsApp par
              lui-même.
            </Petit>
          </Carte>
        )}

        {v.regle ? (
          <Carte>
            <Tete nom="Ce qu'il reçoit" sous="messages par jour" />
            <div className="mt-2.5">
              <Barres
                valeurs={parJour.map((j) => j.n)}
                hauteur={76}
                moyenne
                label={`Messages WhatsApp reçus chaque jour sur quatorze jours : ${parJour.map((j) => j.n).join(", ")}`}
              />
            </div>
            <Bornes debut={jourCourt(parJour[0].jour)} fin="aujourd'hui" />
          </Carte>
        ) : null}

        {v.regle ? (
          <Carte>
            <Tete nom="A-t-il répondu ?" sous="sept jours" />
            {aDitQuelqueChose ? (
              <Semainier
                lignes={reponses.map((r) => ({
                  nom: NOMS_DES_CRONS[r.cron],
                  jours: r.jours,
                  label: `Le serveur, interrogé ${NOMS_DES_CRONS[r.cron].toLowerCase()}, sur sept jours : ${r.jours.map((j) => j.etat).join(", ")}`,
                }))}
              />
            ) : null}
            <Petit className="mt-2">
              Il est interrogé aux deux crons. Quand il se tait, les
              administrateurs reçoivent un e-mail.
              {aDitQuelqueChose
                ? ""
                : " Rien n'est encore noté : la première réponse le sera au prochain passage."}
            </Petit>
          </Carte>
        ) : null}

        {restants > 0 ? (
          <Carte>
            <Tete
              nom="Le passage"
              sous={`l'agrégateur s'arrête le ${JOUR_DE_LA_FIN_DE_L_AGREGATEUR}`}
            />
            <p className="mt-2.5 flex items-baseline gap-2">
              <Chiffre unite={`sur ${total}`}>
                {passage.whatsapp.passes}
              </Chiffre>
              <span className="text-[13px] leading-[18px] text-secondaire">
                WhatsApp passés au serveur
              </span>
            </p>
            <div className="mt-2">
              <Jauge part={total > 0 ? passage.whatsapp.passes / total : 0} />
            </div>
            <div className="mt-2.5">
              <LigneInfo nom="Encore chez l'agrégateur" ton="attente">
                {[
                  passage.whatsapp.restants
                    ? `${nombre(passage.whatsapp.restants)} WhatsApp`
                    : null,
                  passage.boitesRestantes
                    ? compter(
                        passage.boitesRestantes,
                        "boîte e-mail",
                        "boîtes e-mail",
                      )
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </LigneInfo>
              <LigneInfo
                nom="Il reste"
                ton={joursRestants <= 0 ? "urgent" : undefined}
              >
                {joursRestants > 0
                  ? compter(joursRestants, "jour", "jours")
                  : "il est arrêté"}
              </LigneInfo>
            </div>
          </Carte>
        ) : null}
      </div>
    </Screen>
  );
}
