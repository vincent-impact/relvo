"use client";

import { Check } from "lucide-react";
import { useSyncExternalStore, useTransition } from "react";
import { EcranDeParcours } from "@/components/parcours/ecran";
import {
  BarreDeSafari,
  FeuilleDePartage,
  IconeSurLEcranDAccueil,
} from "@/components/parcours/installer-ecrans";
import { Prevenir } from "@/components/parcours/installer-prevenir";
import { useParcours } from "@/hooks/use-parcours";
import {
  estInstallee,
  installer,
  offreDInstaller,
  sAbonnerALInstallation,
  sAbonnerALOffre,
} from "@/lib/installation";
import type { Parcours } from "@/lib/parcours";
import {
  type EcranDInstaller,
  ecranDAvant,
  ecranDInstaller,
  ecransDe,
  MOTS_D_INSTALLER as MOTS,
  type Plateforme,
  rangDeLEcranDInstaller,
  tousLesParcours,
} from "@/lib/parcours-installer";

// « INSTALLER RELVO » (M46.8, planches `B-Installer-*`). Sur iPhone, trois
// gestes dans Safari, montrés un par un ; ailleurs, le téléphone installe d'un
// geste. Le dernier écran demande les notifications — et sur iPhone il ne se
// joue que dans l'application installée : tant qu'on est dans Safari, il dit
// d'ouvrir Relvo depuis son icône, et le parcours reste à finir.

const jamais = () => false;

export function InstallerRelvo({
  parcours,
  depart,
  retour,
  plateforme,
  clePublique,
  chaineJouee,
}: {
  parcours: Parcours;
  /** Le rang où le compte s'était arrêté. */
  depart: number;
  retour: string;
  /** Lue par le serveur dans ce que le navigateur dit de lui. */
  plateforme: Plateforme;
  /** La clé publique des notifications, ou null quand elles ne sont pas réglées. */
  clePublique: string | null;
  /** Ce parcours joué, la chaîne l'est : combien elle en compte. Sinon null. */
  chaineJouee: number | null;
}) {
  const p = useParcours({ parcours, depart, brouillon: null, retour });
  // Ce que seul le navigateur sait : au premier rendu, on n'en présume rien.
  const installee = useSyncExternalStore(
    sAbonnerALInstallation,
    estInstallee,
    jamais,
  );
  const offre = useSyncExternalStore(sAbonnerALOffre, offreDInstaller, jamais);
  const [enCours, demander] = useTransition();

  const ecran = ecranDInstaller({ etape: p.ecran, plateforme, installee });
  const ecrans = ecransDe(plateforme);
  const avant = installee ? null : ecranDAvant(ecran, plateforme);
  const aller = (vers: EcranDInstaller) =>
    p.aller(rangDeLEcranDInstaller(vers));

  const commun = {
    // La barre compte les écrans que CET appareil montre.
    parcours: { nom: parcours.nom, ecrans: ecrans.length },
    courant: ecrans.indexOf(ecran),
    onRetour: avant ? () => aller(avant) : undefined,
    onQuitter: p.quitter,
  };

  function installerIci() {
    demander(async () => {
      // Le téléphone a installé : l'offre est consommée, on est au bout.
      if (await installer()) aller("installe");
    });
  }

  switch (ecran) {
    case "presentation":
      return (
        <EcranDeParcours
          {...commun}
          dessin={<IconeSurLEcranDAccueil />}
          titre={MOTS.presentation.titre}
          texte={
            plateforme === "iphone"
              ? MOTS.presentation.iphone
              : offre
                ? MOTS.presentation.autre
                : MOTS.presentation.sansInvite
          }
          action={
            plateforme === "iphone"
              ? {
                  mot: MOTS.presentation.voir,
                  onClick: () => aller("partager"),
                }
              : offre
                ? {
                    mot: MOTS.presentation.installer,
                    enCours,
                    onClick: installerIci,
                  }
                : {
                    mot: MOTS.presentation.fait,
                    onClick: () => aller("installe"),
                  }
          }
          second={{ mot: MOTS.presentation.plusTard, onClick: p.quitter }}
        />
      );

    case "partager":
      return (
        <EcranDeParcours
          {...commun}
          dessin={<BarreDeSafari />}
          titre={MOTS.partager.titre}
          texte={MOTS.partager.texte}
          action={{
            mot: MOTS.partager.action,
            onClick: () => aller("ecran-d-accueil"),
          }}
        />
      );

    case "ecran-d-accueil":
      return (
        <EcranDeParcours
          {...commun}
          dessin={<FeuilleDePartage />}
          titre={MOTS.ecranDAccueil.titre}
          texte={MOTS.ecranDAccueil.texte}
          action={{
            mot: MOTS.ecranDAccueil.action,
            onClick: () => aller("installe"),
          }}
        />
      );

    default:
      // Sur iPhone, Safari ne peut ni savoir que c'est installé ni prévenir :
      // la fin se joue dans l'application, qui rouvre le parcours ici.
      if (plateforme === "iphone" && !installee) {
        return (
          <EcranDeParcours
            {...commun}
            dessin={<IconeSurLEcranDAccueil />}
            titre={MOTS.aOuvrir.titre}
            texte={MOTS.aOuvrir.texte}
            action={{ mot: MOTS.aOuvrir.action, onClick: p.quitter }}
          />
        );
      }
      return (
        <EcranDeParcours
          {...commun}
          // Installé : on ne revient pas aux gestes, la croix termine.
          onRetour={undefined}
          onQuitter={() => p.terminer()}
          titre={MOTS.installe.titre}
          action={{
            mot: MOTS.installe.action,
            enCours: p.enCours,
            onClick: () => p.terminer("/"),
          }}
        >
          <Prevenir clePublique={clePublique} />
          {chaineJouee != null ? (
            <p className="flex items-start gap-2.5 px-1.5 text-[15px] leading-[21px] font-bold">
              <Check
                aria-hidden
                className="mt-0.5 size-[18px] flex-none text-relvo"
                strokeWidth={3}
              />
              {tousLesParcours(chaineJouee)}
            </p>
          ) : null}
        </EcranDeParcours>
      );
  }
}
