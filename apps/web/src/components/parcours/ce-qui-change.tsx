"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ActivitesServies } from "@/components/parcours/boite-ecrans";
import {
  ActivitesReprises,
  ArbreDUneActivite,
  Corrections,
  MiniatureDeLAccueil,
  MiniatureDuBilan,
  ReperesQuiOntBouge,
} from "@/components/parcours/change-ecrans";
import { EcranDeParcours, ParcoursSuivant } from "@/components/parcours/ecran";
import { useParcours } from "@/hooks/use-parcours";
import { ACTIVITES, aChangeDActivites } from "@/lib/construction";
import { adresseDuParcours, DECOUVRIR, type Parcours } from "@/lib/parcours";
import {
  type ActiviteDuCompte,
  activitesReprises,
  apresLaVerification,
  boiteAVerifier,
  type BoitePartagee,
  boitesPartagees,
  type BrouillonDeChange,
  direDeLaBoiteAVerifier,
  ECRANS_DE_CE_QUI_CHANGE,
  MOTS_DE_CE_QUI_CHANGE as MOTS,
  motDeLaVerification,
} from "@/lib/parcours-change";
import { servirLesActivitesAction } from "@/server/actions/activites";

// « CE QUI CHANGE » (M46.9, planches `B-Change-1` à `-8`) — le parcours qui
// suit le passage d'un compte aux activités. Huit écrans : six sont écrits,
// deux montrent le compte — ses activités, puis chaque boîte partagée, qui se
// vérifie sur un écran à elle, sans avancer la barre.
//
// Vérifier une boîte, c'est le geste de sa feuille (`servirLesActivitesAction`)
// : le jeu de ses activités part en entier, ce qui est déjà rangé ne bouge
// pas. Les boîtes vérifiées se gardent sur le compte : on ne les redemande pas.
//
// Les deux dessins repris de « Découvrir Relvo » arrivent du serveur, déjà
// rendus : leurs tracés ne pèsent pas dans ce que le téléphone exécute.

export function CeQuiChange({
  parcours,
  depart,
  brouillon,
  retour,
  prenom,
  aujourdhui,
  dessins,
  activites: initiales,
}: {
  parcours: Parcours;
  depart: number;
  brouillon: BrouillonDeChange;
  retour: string;
  prenom: string;
  /** « AAAA-MM-JJ », le jour de Paris : la semaine des miniatures. */
  aujourdhui: string;
  dessins: { principe: React.ReactNode; connectee: React.ReactNode };
  /** Les activités du compte, avec leurs boîtes et leurs dossiers. */
  activites: readonly ActiviteDuCompte[];
}) {
  const p = useParcours<BrouillonDeChange>({
    parcours,
    depart,
    brouillon,
    retour,
  });
  const [activites, setActivites] = useState(initiales);
  // La boîte partagée qu'on vérifie, et ce qui y est coché.
  const [boite, setBoite] = useState<BoitePartagee | null>(null);
  const [cochees, setCochees] = useState<ReadonlySet<string>>(new Set());
  const [enregistre, enregistrer] = useTransition();

  const cadre = {
    parcours,
    courant: p.ecran,
    onRetour: p.precedent,
    onQuitter: p.croix,
  };
  /** L'écran d'après, au doigt : aucun bouton n'y mène. */
  const suivant = () => p.suivant();
  const ecran = ECRANS_DE_CE_QUI_CHANGE[p.ecran];

  const ouvrir = (b: BoitePartagee) => {
    setBoite(b);
    setCochees(new Set(b.activites));
  };

  /** La boîte est vue : ce qui a changé part, puis la suivante, ou la suite. */
  const valider = (b: BoitePartagee) =>
    enregistrer(async () => {
      let apres = activites;
      if (aChangeDActivites(b.activites, cochees)) {
        const r = await servirLesActivitesAction(b.id, [...cochees]);
        if (!r.ok) {
          toast.error(r.message);
          return;
        }
        apres = apresLaVerification(activites, b, cochees);
        setActivites(apres);
      }
      const garde = { verifiees: [...p.brouillon.verifiees, b.id] };
      const reste = boiteAVerifier(boitesPartagees(apres), garde);
      if (reste) {
        p.aller(p.ecran, garde);
        ouvrir(reste);
      } else {
        setBoite(null);
        p.suivant(garde);
      }
    });

  switch (ecran) {
    case "change":
      return (
        <EcranDeParcours
          {...cadre}
          dessin={
            <MiniatureDeLAccueil prenom={prenom} aujourdhui={aujourdhui} />
          }
          titre={MOTS.change.titre}
          texte={MOTS.change.texte}
          onSuivant={suivant}
        />
      );
    case "principe":
      return (
        <EcranDeParcours
          {...cadre}
          dessin={dessins.principe}
          titre={MOTS.principe.titre}
          texte={MOTS.principe.texte}
          onSuivant={suivant}
        />
      );
    case "activite":
      return (
        <EcranDeParcours
          {...cadre}
          dessin={<ArbreDUneActivite />}
          titre={MOTS.activite.titre}
          texte={MOTS.activite.texte}
          onSuivant={suivant}
        />
      );
    case "connectee":
      return (
        <EcranDeParcours
          {...cadre}
          dessin={dessins.connectee}
          titre={MOTS.connectee.titre}
          texte={MOTS.connectee.texte}
          onSuivant={suivant}
        />
      );
    case "activites": {
      if (boite) {
        const dire = direDeLaBoiteAVerifier(boite.nom, cochees.size);
        return (
          <EcranDeParcours
            {...cadre}
            cle={`boite:${boite.id}`}
            onRetour={() => setBoite(null)}
            titre={dire.titre}
            texte={dire.texte}
            // Ce qu'elle sert s'enregistre : un bouton, pas un glissé.
            action={{
              mot: MOTS.boite.valider,
              onClick: () => valider(boite),
              enCours: enregistre,
              eteint: cochees.size === 0,
            }}
          >
            <ActivitesServies
              activites={activites}
              cochees={cochees}
              note={MOTS.boite.note}
              onBascule={(id, sert) => {
                const jeu = new Set(cochees);
                if (sert) jeu.add(id);
                else jeu.delete(id);
                setCochees(jeu);
              }}
            />
          </EcranDeParcours>
        );
      }
      const partagees = boitesPartagees(activites);
      const aVerifier = boiteAVerifier(partagees, p.brouillon);
      return (
        <EcranDeParcours
          {...cadre}
          titre={MOTS.activites.titre}
          texte={MOTS.activites.texte}
          // Une boîte partagée se vérifie avant d'aller plus loin.
          onSuivant={aVerifier ? undefined : suivant}
          action={
            aVerifier
              ? {
                  mot: motDeLaVerification(aVerifier.nom),
                  onClick: () => ouvrir(aVerifier),
                }
              : undefined
          }
          second={{
            mot: MOTS.activites.corriger,
            // On y reviendra : le parcours reprend ici.
            onClick: () => window.location.assign(ACTIVITES),
          }}
        >
          <ActivitesReprises
            activites={activitesReprises(activites)}
            partagees={partagees}
            verifiees={p.brouillon.verifiees}
          />
        </EcranDeParcours>
      );
    }
    case "bilan":
      return (
        <EcranDeParcours
          {...cadre}
          dessin={<MiniatureDuBilan aujourdhui={aujourdhui} />}
          titre={MOTS.bilan.titre}
          texte={MOTS.bilan.texte}
          onSuivant={suivant}
        />
      );
    case "reperes":
      return (
        <EcranDeParcours
          {...cadre}
          titre={MOTS.reperes.titre}
          onSuivant={suivant}
        >
          <ReperesQuiOntBouge />
        </EcranDeParcours>
      );
    default:
      return (
        <EcranDeParcours
          {...cadre}
          titre={MOTS.corrections.titre}
          suite={
            <ParcoursSuivant
              parcours={DECOUVRIR}
              annonce={MOTS.corrections.plusLoin}
            />
          }
          action={{
            mot: MOTS.corrections.action,
            enCours: p.enCours,
            onClick: () => p.terminer("/"),
          }}
          second={{
            mot: MOTS.corrections.revoir,
            enCours: p.enCours,
            onClick: () => p.terminer(adresseDuParcours(DECOUVRIR.cle, retour)),
          }}
        >
          <Corrections />
        </EcranDeParcours>
      );
  }
}
