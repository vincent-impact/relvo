"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  CarteDEchec,
  EcranDeCapture,
} from "@/components/parcours/boite-ecrans";
import { EcranDeParcours, ParcoursSuivant } from "@/components/parcours/ecran";
import { PointsDeParcours } from "@/components/parcours/points";
import {
  CheckTrait,
  ClockTrait,
  EnvelopeTrait,
  ShieldCheckTrait,
} from "@/components/shared/picto";
import { useParcours } from "@/hooks/use-parcours";
import {
  type BrouillonDeBoite,
  MOTS_DE_LA_BOITE,
  relierLAdresse,
} from "@/lib/parcours-boite";
import {
  AU_RELAIS,
  ECRANS_DU_RELAIS,
  type EchecDuRelais,
  MOTS_DU_RELAIS as MOTS,
  adresseDuRelais,
  pointsDuRelais,
  rangDeLEcranDuRelais,
  resteARelier,
  sortieDuRelais,
  texteDeLAdresse,
  titreDeLaBoiteAuRelais,
  titreDuRelais,
} from "@/lib/parcours-relais";
import { partirAuRelaisAction } from "@/server/actions/parcours";

// « RELIER UNE BOÎTE E-MAIL », POUR UNE BOÎTE QUE LE COMPTE A DÉJÀ (M45.10,
// planches `B-Email-Google-*`) — le même parcours, plus court : ce qui va se
// passer, les quatre captures de Google, puis « c'est fait ». Il ne demande
// pas quelles activités la boîte sert et ne montre aucune lecture : rien de
// cela ne change, et rien n'est relu.
//
// Le cinquième écran part chez Google, ouvert sur l'adresse de la boîte ; on en
// revient sur le dernier. Revenu avec une autre adresse, ou sans les deux
// autorisations, le parcours le dit à la place du cinquième écran — et la
// boîte continue d'être lue comme avant.

const POINTS = [EnvelopeTrait, ClockTrait, ShieldCheckTrait] as const;

/** La boîte qu'on relie à nouveau, vue du serveur. */
export type BoiteARelier = {
  id: string;
  /** Son adresse entière : celle qu'il faut garder chez Google. */
  adresse: string;
  /** « contact@exemple.fr » */
  nom: string;
  /** Les activités qu'elle sert, nommées ; rien si elle n'en sert aucune. */
  sert: string | null;
};

export function RelierANouveau({
  depart,
  retour,
  boite,
  echec: echecAuRetour,
  suivante,
  restantes,
}: {
  depart: number;
  retour: string;
  boite: BoiteARelier;
  /** Le retour de Google en échec, s'il vient d'avoir lieu. */
  echec: EchecDuRelais | null;
  /** La prochaine boîte à relier de la même façon. */
  suivante: { id: string; adresse: string } | null;
  /** Combien il en reste après celle-ci. */
  restantes: number;
}) {
  // Ce que le compte garde dès qu'on avance : ce passage relie CETTE boîte.
  const garde: BrouillonDeBoite = {
    channelId: boite.id,
    activite: null,
    retour,
    relais: true,
  };
  const p = useParcours<BrouillonDeBoite>({
    parcours: AU_RELAIS,
    depart,
    brouillon: garde,
    retour,
  });
  const [echec, setEchec] = useState(echecAuRetour);
  const [enRoute, partir] = useTransition();

  const ecran = ECRANS_DU_RELAIS[p.ecran] ?? "presentation";
  const commun = {
    parcours: AU_RELAIS,
    courant: p.ecran,
    onRetour: p.precedent,
    onQuitter: p.quitter,
  };

  /** Chez Google. La page s'en va : le bouton attend jusque-là. */
  function chezGoogle() {
    partir(async () => {
      const r = await partirAuRelaisAction({ channelId: boite.id, retour });
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      window.location.assign(r.data.url);
    });
  }

  /** Vers un écran des captures, l'échec oublié. */
  function revoir(vers: number) {
    setEchec(null);
    p.aller(vers, garde);
  }

  if (echec) {
    return (
      <EcranDeParcours
        {...commun}
        courant={rangDeLEcranDuRelais("cases")}
        onRetour={() => revoir(rangDeLEcranDuRelais("continuer"))}
        titre={echec.titre}
        action={{
          mot: MOTS_DE_LA_BOITE.echec.reessayer,
          enCours: enRoute,
          onClick: chezGoogle,
        }}
        second={{
          mot: MOTS_DE_LA_BOITE.echec.revoir,
          onClick: () => revoir(rangDeLEcranDuRelais("adresse")),
        }}
      >
        <CarteDEchec echec={echec} cadre={echec.cadre} />
        <p className="px-1.5 text-[14px] leading-5 text-secondaire">
          {MOTS.enAttendant}
        </p>
      </EcranDeParcours>
    );
  }

  switch (ecran) {
    case "presentation":
      return (
        <EcranDeParcours
          {...commun}
          titre={titreDuRelais(boite.nom)}
          texte={MOTS.presentation.texte}
          action={{
            mot: MOTS.presentation.action,
            onClick: () => p.suivant(garde),
          }}
        >
          <PointsDeParcours
            points={pointsDuRelais(boite).map((phrase, i) => ({
              Picto: POINTS[i]!,
              phrase,
            }))}
          />
        </EcranDeParcours>
      );

    case "adresse":
      return (
        <EcranDeCapture
          {...commun}
          ecran="adresse"
          titre={MOTS.adresse.titre}
          texte={texteDeLAdresse(boite.adresse)}
          action={{ mot: "Continuer", onClick: () => p.suivant() }}
        />
      );

    case "avertissement":
    case "continuer":
      return (
        <EcranDeCapture
          {...commun}
          ecran={ecran}
          action={{ mot: "Continuer", onClick: () => p.suivant() }}
        />
      );

    case "cases":
      return (
        <EcranDeCapture
          {...commun}
          ecran="cases"
          action={{
            mot: MOTS_DE_LA_BOITE.partir,
            enCours: enRoute,
            onClick: chezGoogle,
          }}
        />
      );

    default: {
      const sortie = sortieDuRelais(retour);
      const reste = resteARelier(restantes);
      const sortir = {
        mot: sortie.mot,
        enCours: p.enCours,
        onClick: () => p.terminer(sortie.vers),
      };
      return (
        <EcranDeParcours
          {...commun}
          // Reliée : on ne retourne pas chez Google, la croix termine.
          onRetour={undefined}
          onQuitter={() => p.terminer()}
          titre={titreDeLaBoiteAuRelais(boite.nom)}
          suite={
            suivante ? (
              <>
                {reste ? (
                  <p className="px-1 pb-2.5 text-[13px] leading-[19px] text-secondaire">
                    {reste}
                  </p>
                ) : null}
                <ParcoursSuivant
                  parcours={AU_RELAIS}
                  annonce={MOTS.reliee.annonce}
                  nom={relierLAdresse(suivante.adresse)}
                />
              </>
            ) : undefined
          }
          action={
            suivante
              ? {
                  mot: MOTS.reliee.passer,
                  enCours: p.enCours,
                  onClick: () =>
                    p.terminer(adresseDuRelais(suivante.id, retour)),
                }
              : sortir
          }
          second={suivante ? sortir : undefined}
          cerne={suivante != null}
        >
          <PointsDeParcours
            points={MOTS.reliee.faits.map((phrase) => ({
              Picto: CheckTrait,
              phrase,
            }))}
          />
        </EcranDeParcours>
      );
    }
  }
}
