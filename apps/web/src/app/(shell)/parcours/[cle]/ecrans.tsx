import {
  type Account,
  arbreDesActivites,
  boiteAuRelais,
  COULEURS_ACTIVITE,
  etatsDesParcours,
  listActivities,
  messageriesReliees,
  METIERS,
  passageAttendu,
  type TenantDb,
  messagerieBloquee,
  whatsappAuPassage,
} from "@relvo/db";
import { jourParis } from "@relvo/db/temps";
import { headers } from "next/headers";
import { after } from "next/server";
import { CeQuiChange } from "@/components/parcours/ce-qui-change";
import { CreerUneActivite } from "@/components/parcours/creer-une-activite";
import { Decouvrir } from "@/components/parcours/decouvrir";
import { InstallerRelvo } from "@/components/parcours/installer-relvo";
import { RelierANouveau } from "@/components/parcours/relier-a-nouveau";
import { RelierUneBoite } from "@/components/parcours/relier-une-boite";
import { RelierWhatsApp } from "@/components/parcours/relier-whatsapp";
import { RelierWhatsAppParCode } from "@/components/parcours/relier-whatsapp-par-code";
import { DessinALaMain } from "@/components/parcours/dessins/dessin";
import {
  BOITE_CONNECTER,
  BOITE_LIRE,
  BOITE_PREPARER,
  BOITE_TUTORIEL,
} from "@/components/parcours/dessins/boite";
import * as DESSINS_DE_DECOUVRIR from "@/components/parcours/dessins/decouvrir";
import {
  WHATSAPP_CONNECTER,
  WHATSAPP_RANGER,
  WHATSAPP_SAISIR,
} from "@/components/parcours/dessins/whatsapp";
import { nomsDesActivites } from "@/lib/construction";
import {
  chaineJouee,
  type Parcours,
  parcoursSuivant,
  REPRISE,
  retourSur,
} from "@/lib/parcours";
import {
  couleurProposee,
  ecranDeReprise,
  lireLeBrouillon,
} from "@/lib/parcours-activite";
import {
  BROUILLON_DE_BOITE_VIDE,
  echecDeLaBoite,
  lireLeBrouillonDeBoite,
  repriseDeLaBoite,
} from "@/lib/parcours-boite";
import { lireLeBrouillonDeChange } from "@/lib/parcours-change";
import { ECRANS_DE_DECOUVRIR } from "@/lib/parcours-decouvrir";
import { departDInstaller, plateformeDe } from "@/lib/parcours-installer";
import { aNePasProposer } from "@/lib/parcours-liste";
import {
  BOITE_A_RELIER,
  boiteDuRelais,
  echecDuRelais,
  repriseDuRelais,
} from "@/lib/parcours-relais";
import {
  codesPermis,
  lireLeBrouillonDeWhatsApp,
  numeroLisible,
  PAR_CODE,
  repriseDeWhatsApp,
  repriseParCode,
  WHATSAPP_A_PASSER,
} from "@/lib/parcours-whatsapp";
import {
  fournisseurDeMessagerie,
  fournisseurDesNouvelles,
} from "@/server/messagerie/fournisseur";
import { whatsappDuCompte } from "@/server/messagerie/relier";
import { veillerSurLesLectures } from "@/server/boites";
import { wahaConfigure } from "@/server/waha/client";
import { MOTIFS_DE_RETOUR, estUnMotifDeRetour } from "@/server/courrier/retour";
import { faitsDe } from "@/server/parcours";
import { boiteDuParcours } from "@/server/parcours-boite";
import { clePubliquePush } from "@/server/push/envoyer";

// LES ÉCRANS DE CHAQUE PARCOURS, par clé (M46.10) : un composant serveur qui
// lit ce dont le parcours a besoin et rend ses écrans. Écrire un nouveau
// parcours, c'est une entrée dans `lib/parcours.ts` et une ligne ici.

export type EcransDeParcours = (props: {
  parcours: Parcours;
  account: Account;
  db: TenantDb;
  /** L'écran où le compte s'était arrêté. */
  depart: number;
  /** Ce que le compte avait gardé en route, tel quel. */
  brouillon: unknown;
  /** Où ramène la croix. */
  retour: string;
  /** Ce que l'adresse porte — le retour d'un fournisseur, par exemple. */
  query: Record<string, string | string[] | undefined>;
}) => React.ReactNode | Promise<React.ReactNode>;

/** « Découvrir Relvo » (M46.3) : six dessins, et le parcours qui suit. */
const decouvrir: EcransDeParcours = async ({
  parcours,
  account,
  db,
  depart,
  retour,
}) => {
  const [etats, activites, relie, attend] = await Promise.all([
    etatsDesParcours(db),
    listActivities(db),
    messageriesReliees(db),
    passageAttendu(db),
  ]);
  return (
    <Decouvrir
      parcours={parcours}
      prenom={account.firstName}
      dessins={ECRANS_DE_DECOUVRIR.map((e) => (
        <DessinALaMain key={e.dessin} dessin={DESSINS_DE_DECOUVRIR[e.dessin]} />
      ))}
      depart={depart}
      retour={retour}
      // Un compte qui a déjà une activité n'a pas à en créer une pour
      // commencer ; ni à relier ce qui l'est déjà.
      suivant={parcoursSuivant(
        parcours.cle,
        etats,
        undefined,
        aNePasProposer(faitsDe(activites, relie, attend, etats)),
      )}
    />
  );
};

/** Ce que l'aperçu de la couleur montre : un sujet d'exemple, ouvert depuis peu. */
const APERCU = {
  tache: "Valider le devis de l’enseigne",
  jour: "ven.",
  sujet: "Ouverture Nîmes",
  joursOuvert: 17,
};

/**
 * « Créer une activité » (M46.4) : les métiers et la palette du domaine, ce que
 * le compte a déjà — ses activités, ses messageries reliées —, et le brouillon
 * qu'il avait laissé.
 */
const activite: EcransDeParcours = async ({
  parcours,
  db,
  depart,
  brouillon,
  retour,
}) => {
  const [etats, activites, relie, attend] = await Promise.all([
    etatsDesParcours(db),
    listActivities(db),
    messageriesReliees(db),
    passageAttendu(db),
  ]);
  const lu = lireLeBrouillon(brouillon);
  return (
    <CreerUneActivite
      parcours={parcours}
      depart={ecranDeReprise(depart, lu)}
      brouillon={lu}
      retour={retour}
      metiers={METIERS}
      nomsPris={activites.map((a) => a.name)}
      couleurProposee={couleurProposee(
        COULEURS_ACTIVITE,
        activites.map((a) => a.color),
      )}
      couleursPrises={activites.map((a) => a.color)}
      relie={{
        adresses: relie.boites.map((b) => b.adresse),
        whatsapp: relie.whatsapp?.numero ?? null,
      }}
      apercu={{
        tache: APERCU.tache,
        jour: APERCU.jour,
        sujet: APERCU.sujet,
        depuis: new Date(
          Date.now() - APERCU.joursOuvert * 86_400_000,
        ).toISOString(),
      }}
      // Un compte qui a déjà une boîte n'a pas à en relier une pour continuer.
      suivant={parcoursSuivant(
        parcours.cle,
        etats,
        undefined,
        aNePasProposer(faitsDe(activites, relie, attend, etats)),
      )}
    />
  );
};

const dit = (v: string | string[] | undefined) =>
  typeof v === "string" && v ? v : null;

/**
 * « Relier une boîte e-mail » (M46.5). L'adresse dit d'où l'on vient — de
 * Google (`?connected=1`, `?erreur=<motif>`), de la fiche d'une activité
 * (`?activite=`), d'une adresse notée (`?adresse=`), pour une boîte à relier à
 * nouveau (`?relais=`, M45.10) — ; le compte garde le reste : la boîte que ce
 * passage reliait, et où ramène sa croix.
 */
const boite: EcransDeParcours = async ({
  parcours,
  db,
  depart,
  brouillon,
  retour,
  query,
}) => {
  const [etats, activites, relie, attend] = await Promise.all([
    etatsDesParcours(db),
    listActivities(db),
    messageriesReliees(db),
    passageAttendu(db),
  ]);
  const erreur = dit(query.erreur);
  const voulue = dit(query.activite);
  const pourUneAutre =
    voulue != null || dit(query.adresse) != null || dit(query.nouvelle) != null;
  const lu = lireLeBrouillonDeBoite(brouillon);

  // UNE BOÎTE QU'ON RELIE À NOUVEAU (M45.10) : le même parcours, plus court.
  const visee = boiteDuRelais({
    demandee: dit(query[BOITE_A_RELIER]),
    brouillon: lu,
    pourUneAutre,
  });
  const auRelais = visee ? await boiteAuRelais(db, visee) : null;
  const ecranDuRelais = auRelais
    ? repriseDuRelais({
        etape: depart,
        etat: auRelais.etat,
        duPassage: lu.relais && lu.channelId === auRelais.id,
      })
    : null;
  if (auRelais && ecranDuRelais != null) {
    const laBoite = { nom: auRelais.nom, adresse: auRelais.adresse };
    const echec =
      erreur && estUnMotifDeRetour(erreur) && auRelais.etat === "a-relier"
        ? echecDuRelais(erreur, MOTIFS_DE_RETOUR[erreur], laBoite)
        : null;
    return (
      <RelierANouveau
        // Une autre boîte, un autre retour de Google : l'écran repart de ce
        // que le serveur en dit.
        key={`${auRelais.id}:${auRelais.etat}:${erreur ?? ""}`}
        depart={ecranDuRelais}
        // L'adresse du retour de Google ne dit plus d'où l'on était parti.
        retour={dit(query.retour) ? retour : retourSur(lu.retour)}
        boite={{
          id: auRelais.id,
          ...laBoite,
          sert:
            auRelais.activites.length > 0
              ? nomsDesActivites(
                  auRelais.activites.map((name) => ({ id: name, name })),
                )
              : null,
        }}
        echec={echec}
        suivante={auRelais.restantes[0] ?? null}
        restantes={auRelais.restantes.length}
      />
    );
  }

  // Le brouillon d'un passage au relais ne dit rien d'une boîte neuve.
  const garde = lu.relais ? BROUILLON_DE_BOITE_VIDE : lu;
  const reliee = await boiteDuParcours(db, {
    channelId: garde.channelId,
    voulue: garde.activite,
    activites,
  });
  const reprise = repriseDeLaBoite({
    etape: depart,
    brouillon: garde,
    reliee: reliee != null,
    aDesActivites: activites.length > 0,
    deGoogle: dit(query.connected) != null || erreur != null,
    pourUneAutre,
  });
  // Un passage neuf oublie la boîte du précédent.
  const laBoite = reprise.brouillon.channelId ? reliee : null;
  // L'ÉCRAN DE LA LECTURE VEILLE SUR ELLE : tant qu'elle tourne, une tranche
  // morte se relance d'ici — après la réponse —, comme depuis la fiche d'une
  // activité. Sans cela, on regarderait une lecture que plus rien ne mène.
  if (laBoite && !laBoite.finie) after(() => veillerSurLesLectures(db));
  return (
    <RelierUneBoite
      // Une autre boîte, un autre retour de Google : l'écran repart de ce que
      // le serveur en dit. La même boîte qui lit garde l'écran qu'on regarde.
      key={`${laBoite?.id ?? ""}:${erreur ?? ""}`}
      parcours={parcours}
      depart={reprise.ecran}
      brouillon={reprise.brouillon}
      // L'adresse du retour de Google ne dit plus d'où l'on était parti.
      retour={dit(query.retour) ? retour : retourSur(reprise.brouillon.retour)}
      activite={
        activites.some((a) => a.id === voulue)
          ? voulue
          : reprise.brouillon.activite
      }
      echec={
        erreur && estUnMotifDeRetour(erreur) && !laBoite
          ? echecDeLaBoite(erreur, MOTIFS_DE_RETOUR[erreur])
          : null
      }
      boite={laBoite}
      activites={activites.map((a) => ({
        id: a.id,
        name: a.name,
        color: a.color,
      }))}
      dessins={{
        etapes: [BOITE_CONNECTER, BOITE_LIRE, BOITE_PREPARER].map((d) => (
          <DessinALaMain key={d.dire} dessin={d} />
        )),
        tutoriel: <DessinALaMain dessin={BOITE_TUTORIEL} />,
      }}
      // WhatsApp déjà relié ne se propose pas « pendant que je lis ».
      suivant={parcoursSuivant(
        parcours.cle,
        etats,
        undefined,
        aNePasProposer(faitsDe(activites, relie, attend, etats)),
      )}
    />
  );
};

/**
 * « Relier WhatsApp » (M46.7). L'adresse dit d'où l'on vient — de
 * l'agrégateur (`?connected=1`, `?erreur=<motif>`), de la fiche d'une activité
 * (`?activite=`) — ; le compte garde l'activité et la page où ramène la croix.
 */
const whatsapp: EcransDeParcours = async ({
  parcours,
  db,
  depart,
  brouillon,
  retour,
  query,
}) => {
  const [etats, activites, relie] = await Promise.all([
    etatsDesParcours(db),
    listActivities(db),
    messageriesReliees(db),
  ]);
  const garde = lireLeBrouillonDeWhatsApp(brouillon);
  const voulue = dit(query.activite);
  const dessins = {
    etapes: [WHATSAPP_CONNECTER, WHATSAPP_SAISIR, WHATSAPP_RANGER].map((d) => (
      <DessinALaMain key={d.dire} dessin={d} />
    )),
    // Le même dessin que la boîte : des écrans montrés avant d'y aller, là aussi.
    tutoriel: <DessinALaMain dessin={BOITE_TUTORIEL} />,
  };

  // LE PASSAGE AU SERVEUR DE L'ORGANISATION (M51.15, `?passage=<canal>`) : un
  // WhatsApp que l'agrégateur lit encore, que Relvo a proposé de relier à
  // nouveau. Le parcours par code, pour le numéro que le canal porte déjà.
  // Sans serveur réglé, rien ne s'ouvre ici : le parcours ordinaire suit.
  // L'agrégateur ne relie plus rien : un WhatsApp qu'il sert encore ouvre ce
  // passage, que l'adresse le désigne ou non — « Rejouer », « Reconnecter ».
  const existant = await whatsappDuCompte(db);
  const vise =
    dit(query[WHATSAPP_A_PASSER]) ??
    (existant?.relie && existant.provider === "unipile"
      ? existant.channelId
      : undefined);
  const auPassage =
    vise && wahaConfigure() ? await whatsappAuPassage(db, vise) : null;
  if (auPassage) {
    const passe = auPassage.etat === "relie";
    const serveur = await fournisseurDeMessagerie("waha");
    const liaison = passe
      ? null
      : ((await serveur.etatDeLaLiaison?.(auPassage.id)) ?? null);
    // Revenu sur un passage en route : on reprend où il en était ; sinon,
    // du début — ce que le compte garde vient du parcours ordinaire.
    const enRoute = garde.passage === auPassage.id;
    return (
      <RelierWhatsAppParCode
        key={`passage:${auPassage.id}:${auPassage.etat}`}
        parcours={PAR_CODE}
        depart={repriseParCode({
          etape: enRoute ? depart : 0,
          relie: passe,
        })}
        brouillon={garde}
        retour={dit(query.retour) ? retour : retourSur(garde.retour)}
        activite={null}
        relie={passe}
        liaison={liaison}
        bloque={false}
        codesPermis={codesPermis(garde.codes, new Date()).permis}
        suivant={null}
        passage={{
          canal: auPassage.id,
          numero: numeroLisible(auPassage.numero),
          enBascule: liaison === "reliee",
        }}
      />
    );
  }

  // PAR UN CODE, DANS RELVO (M51.11) : le fournisseur qui sert ce WhatsApp —
  // ou qui servira un WhatsApp neuf — n'a pas de page à lui.
  const fournisseur = await fournisseurDeMessagerie(fournisseurDesNouvelles());
  if (fournisseur.demanderLeCode) {
    // Relié ET lisant : un WhatsApp à reconnecter rejoue le parcours.
    const lit = Boolean(existant?.relie && existant.status === "connected");
    const bloque = Boolean(existant?.relie && messagerieBloquee(existant));
    const liaison =
      !lit && existant
        ? ((await fournisseur.etatDeLaLiaison?.(existant.channelId)) ?? null)
        : null;
    return (
      <RelierWhatsAppParCode
        parcours={PAR_CODE}
        depart={repriseParCode({ etape: depart, relie: lit })}
        brouillon={garde}
        retour={dit(query.retour) ? retour : retourSur(garde.retour)}
        activite={
          activites.some((a) => a.id === voulue) ? voulue : garde.activite
        }
        relie={lit}
        liaison={liaison}
        bloque={bloque}
        codesPermis={codesPermis(garde.codes, new Date()).permis}
        suivant={parcoursSuivant(parcours.cle, etats)}
      />
    );
  }

  const connecte = dit(query.connected) != null;
  const estRelie = relie.whatsapp != null;
  return (
    <RelierWhatsApp
      // Un autre retour de l'agrégateur : l'écran repart de ce qu'il en dit.
      key={`${connecte}:${dit(query.erreur) ?? ""}`}
      parcours={parcours}
      depart={repriseDeWhatsApp({ etape: depart, relie: estRelie, connecte })}
      brouillon={garde}
      // L'adresse du retour de l'agrégateur ne dit plus d'où l'on était parti.
      retour={dit(query.retour) ? retour : retourSur(garde.retour)}
      activite={
        activites.some((a) => a.id === voulue) ? voulue : garde.activite
      }
      echec={dit(query.erreur) != null && !connecte && !estRelie}
      relie={estRelie}
      dessins={dessins}
      suivant={parcoursSuivant(parcours.cle, etats)}
    />
  );
};

/**
 * « Installer Relvo » (M46.8). Ce que le navigateur dit de lui choisit les
 * écrans — trois gestes sur iPhone, un ailleurs ; qu'on soit dans
 * l'application installée, seul l'écran le sait. Rejoué, il repart du début ;
 * rouvert par l'application pour être fini (`?reprise=1`), de sa fin.
 */
const installer: EcransDeParcours = async ({
  parcours,
  db,
  depart,
  retour,
  query,
}) => {
  const [etats, activites, relie, entetes, attend] = await Promise.all([
    etatsDesParcours(db),
    listActivities(db),
    messageriesReliees(db),
    headers(),
    passageAttendu(db),
  ]);
  return (
    <InstallerRelvo
      parcours={parcours}
      // L'application installée qui le rouvre va droit à sa fin.
      depart={departDInstaller(depart, dit(query[REPRISE]) != null)}
      retour={retour}
      plateforme={plateformeDe(entetes.get("user-agent"))}
      clePublique={clePubliquePush()}
      chaineJouee={chaineJouee(
        etats,
        aNePasProposer(faitsDe(activites, relie, attend, etats)),
        parcours.cle,
      )}
    />
  );
};

/**
 * « Ce qui change » (M46.9), après le passage du compte aux activités : ses
 * activités telles qu'elles sont, avec leurs boîtes — celles que deux
 * activités partagent s'y vérifient —, et deux dessins de « Découvrir Relvo ».
 */
const ceQuiChange: EcransDeParcours = async ({
  parcours,
  account,
  db,
  depart,
  brouillon,
  retour,
}) => {
  const activites = await arbreDesActivites(db);
  return (
    <CeQuiChange
      parcours={parcours}
      depart={depart}
      brouillon={lireLeBrouillonDeChange(brouillon)}
      retour={retour}
      prenom={account.firstName}
      aujourdhui={jourParis(new Date())}
      dessins={{
        principe: <DessinALaMain dessin={DESSINS_DE_DECOUVRIR.DECOUVRIR_2} />,
        connectee: <DessinALaMain dessin={DESSINS_DE_DECOUVRIR.DECOUVRIR_4} />,
      }}
      activites={activites.map((a) => ({
        id: a.id,
        name: a.name,
        color: a.color,
        boites: a.boites,
        whatsapp: a.whatsapp,
        dossiers: a.dossiers.length,
      }))}
    />
  );
};

export const ECRANS_DES_PARCOURS: Record<string, EcransDeParcours> = {
  decouvrir,
  activite,
  boite,
  whatsapp,
  installer,
  "ce-qui-change": ceQuiChange,
};
