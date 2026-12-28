import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  echecsParJour,
  inferenceDuMois,
  jourParis,
  messageriesDuFournisseur,
  nomDuCompte,
  receptionParHeure,
  semainierDesCrons,
  usageGeneral,
} from "@relvo/db";
import {
  PAGES_DU_BACKOFFICE,
  cronsManques,
  duree,
  etatDeLInference,
  etatDeWhatsApp,
  etatDuServeur,
  etatDuStockage,
  euros,
  type Ton,
} from "@/lib/backoffice";
import { nombre, octets } from "@/lib/stockage";
import {
  matiere,
  passages,
  plafondDeLInference,
  stockage,
  veille,
} from "@/server/backoffice";
import { poidsStocke } from "@/server/stockage-mesure";
import { Chiffre, Petit, Puce, Widget } from "./cadre";
import { Barres, Jauge, Pastilles } from "./graphiques";

// LES CINQ WIDGETS DE L'ACCUEIL (M52.2, planche `Main`) — l'usage, puis quatre
// services. Chacun dit un état en un mot, un chiffre, un petit graphique, et
// ouvre sa page. Chacun lit ce qu'il lui faut et s'affiche à son rythme : un
// fournisseur lent ne retient pas les autres.

const TON_DE_LA_MESSAGERIE: Record<string, Ton> = {
  reliee: "fait",
  "a-reconnecter": "attente",
  bloquee: "attente",
};

/** Ce qui se décide passe devant : les demandes à ouvrir. */
export async function DemandesAOuvrir() {
  const { enAttente } = usageGeneral(await matiere());
  if (enAttente.length === 0) return null;
  const n = enAttente.length;
  return (
    <Link
      href={PAGES_DU_BACKOFFICE.usage}
      className="verre flex items-center gap-3 rounded-(--rayon-ligne) px-3.5 py-3 text-encre"
    >
      <span
        aria-hidden
        className="grid size-[26px] flex-none place-items-center rounded-full bg-relvo text-[13px] font-extrabold text-white"
      >
        {n}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-5 font-bold text-relvo-texte">
          {n > 1 ? `${n} demandes à ouvrir` : "Une demande à ouvrir"}
        </span>
        <span className="block truncate text-[12.5px] leading-[17px] text-secondaire">
          {enAttente.map(nomDuCompte).join(" · ")}
        </span>
      </span>
      <ChevronRight
        aria-hidden
        className="size-4 flex-none text-contour-doux"
        strokeWidth={2.4}
      />
    </Link>
  );
}

export async function WidgetUsage() {
  const u = usageGeneral(await matiere());
  return (
    <Widget
      href={PAGES_DU_BACKOFFICE.usage}
      nom="Usage"
      label={`Usage : ${u.actifsSemaine} comptes actifs sur ${u.comptes} cette semaine`}
    >
      <div className="mt-1.5 flex items-end justify-between gap-3.5">
        <div className="flex-none">
          <Chiffre taille="grand" unite={`sur ${u.comptes}`}>
            {u.actifsSemaine}
          </Chiffre>
          <Petit>comptes actifs cette semaine</Petit>
        </div>
        <div className="max-w-[150px] flex-1">
          <Barres
            valeurs={u.jours.map((j) => j.actifs)}
            largeur={150}
            hauteur={46}
            label="Comptes actifs chaque jour, sur quatorze jours"
          />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-(--filet) pt-2.5">
        {(
          [
            [u.semaine.messagesLus, "messages lus"],
            [u.semaine.tachesFaites, "tâches faites"],
            [u.semaine.sujetsTermines, "sujets terminés"],
          ] as const
        ).map(([n, mot]) => (
          <div key={mot}>
            <span className="block text-[17px] leading-[22px] font-extrabold tabular-nums">
              {nombre(n)}
            </span>
            <span className="block text-xs leading-4 text-secondaire">
              {mot}
            </span>
          </div>
        ))}
      </div>
    </Widget>
  );
}

export async function WidgetInference() {
  const i = inferenceDuMois(await matiere(), plafondDeLInference());
  return (
    <Widget
      href={PAGES_DU_BACKOFFICE.inference}
      nom="Inférence"
      label={`Inférence : ${euros(i.coutMoisEur)} sur ${euros(i.plafondEur, true)} ce mois`}
    >
      <Puce {...etatDeLInference(i)} className="mt-2 self-start" />
      <div className="mt-2.5">
        <Chiffre unite="€">{nombre(Math.round(i.coutMoisEur))}</Chiffre>
      </div>
      <Petit>sur {euros(i.plafondEur, true)} ce mois</Petit>
      <div className="mt-auto pt-2.5">
        <Barres
          valeurs={i.jours.slice(-14).map((j) => j.coutEur)}
          largeur={145}
          hauteur={34}
          label="Coût de chaque jour, sur quatorze jours"
        />
      </div>
    </Widget>
  );
}

export async function WidgetStockage() {
  const mesure = await stockage();
  const stocke = poidsStocke(mesure);
  const etat = etatDuStockage(stocke, mesure.repereOctets);
  const [valeur, unite] = octets(stocke).split(" ");
  return (
    <Widget
      href={PAGES_DU_BACKOFFICE.stockage}
      nom="Stockage"
      label={`Stockage : ${octets(stocke)} sur ${octets(mesure.repereOctets)}`}
    >
      <Puce {...etat} className="mt-2 self-start" />
      <div className="mt-2.5">
        <Chiffre unite={unite}>{valeur}</Chiffre>
      </div>
      <Petit>sur {octets(mesure.repereOctets)}</Petit>
      <div className="mt-auto pt-6">
        <Jauge
          part={mesure.repereOctets > 0 ? stocke / mesure.repereOctets : 0}
          ton={etat.ton}
        />
      </div>
    </Widget>
  );
}

export async function WidgetServeur() {
  const now = new Date();
  const [reception, echecs, notes] = await Promise.all([
    receptionParHeure({ now, heures: 24 }),
    echecsParJour({ now, jours: 1 }),
    passages(),
  ]);
  const echecsDuJour = echecs.reduce((s, j) => s + j.lectures + j.echanges, 0);
  const etat = etatDuServeur({
    dernierMessageAt: reception.dernierMessageAt,
    echecsDuJour,
    cronsManques: cronsManques(
      semainierDesCrons(notes.lus, jourParis(now), 3, notes.premier),
    ),
    now,
  });
  const depuis = duree(reception.dernierMessageAt, now);
  return (
    <Widget
      href={PAGES_DU_BACKOFFICE.serveur}
      nom="Serveur"
      label={`Serveur : ${etat.mot}`}
    >
      <Puce {...etat} className="mt-2 self-start" />
      <div className="mt-2.5">
        {depuis ? (
          <Chiffre unite={depuis[1]}>{depuis[0]}</Chiffre>
        ) : (
          <Chiffre>—</Chiffre>
        )}
      </div>
      <Petit>depuis le dernier message</Petit>
      <div className="mt-auto pt-2.5">
        <Barres
          valeurs={reception.heures.map((h) => h.email + h.whatsapp)}
          largeur={145}
          hauteur={34}
          ecart={2}
          dernierPlein={false}
          label="Messages reçus chaque heure, sur vingt-quatre heures"
        />
      </div>
    </Widget>
  );
}

export async function WidgetWhatsApp() {
  const [v, m] = await Promise.all([veille(), matiere()]);
  const messageries = messageriesDuFournisseur(m, "waha");
  if (!v.regle) {
    return (
      <Widget
        href={PAGES_DU_BACKOFFICE.whatsapp}
        nom="WhatsApp"
        label="Serveur WhatsApp : aucun serveur n'est réglé"
      >
        <Puce mot="Non réglé" ton="neutre" className="mt-2 self-start" />
        <Petit className="mt-2.5">Aucun serveur n&apos;est réglé.</Petit>
      </Widget>
    );
  }
  const combien = (etat: string) =>
    messageries.filter((x) => x.etat === etat).length;
  const etat = etatDeWhatsApp({
    repond: v.repond,
    aReconnecter: combien("a-reconnecter"),
    bloquees: combien("bloquee"),
  });
  return (
    <Widget
      href={PAGES_DU_BACKOFFICE.whatsapp}
      nom="WhatsApp"
      label={`Serveur WhatsApp : ${etat.mot}, ${combien("reliee")} messageries reliées sur ${messageries.length}`}
    >
      <Puce {...etat} className="mt-2 self-start" />
      <div className="mt-2.5">
        <Chiffre unite={`sur ${messageries.length}`}>
          {combien("reliee")}
        </Chiffre>
      </div>
      <Petit>
        {combien("reliee") > 1 ? "messageries reliées" : "messagerie reliée"}
      </Petit>
      <div className="mt-auto pt-4">
        <Pastilles
          tons={messageries.map((x) => TON_DE_LA_MESSAGERIE[x.etat])}
          label={`${messageries.length} messageries, une pastille chacune`}
        />
      </div>
    </Widget>
  );
}
