"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  type ActiviteAServir,
  ActivitesServies,
  CarteDEchec,
  EcranDeCapture,
  LesTroisEtapes,
} from "@/components/parcours/boite-ecrans";
import { LectureDeLaBoite } from "@/components/parcours/boite-lecture";
import { EcranDeParcours, ParcoursSuivant } from "@/components/parcours/ecran";
import { type CarteVivanteData, phraseLecture } from "@/lib/carte-vivante";
import { PollRefresh } from "@/components/shared/poll-refresh";
import type { SubjectRowData } from "@/components/shared/subject-row";
import { useParcours } from "@/hooks/use-parcours";
import {
  adresseDuParcours,
  MOTS_DU_PARCOURS,
  type Parcours,
} from "@/lib/parcours";
import {
  type BrouillonDeBoite,
  type EchecDeLaBoite,
  ECRANS_DE_LA_BOITE,
  MOTS_DE_LA_BOITE as MOTS,
  rangDeLEcranDeBoite,
  resteAFaire,
  titreDeLaBoiteReliee,
  titreDeLaLecture,
} from "@/lib/parcours-boite";
import type { PropositionsDeLaLecture } from "@/lib/propositions-de-lecture";
import { servirLesActivitesAction } from "@/server/actions/activites";
import {
  appliquerLaPropositionAction,
  partirChezGoogleAction,
} from "@/server/actions/parcours";

// « RELIER UNE BOÎTE E-MAIL » (M46.5, planches `B-Email-*`) — ses trois
// étapes, dessinées ; l'annonce qu'il va montrer les pages de Google ; puis
// ces quatre pages, AVANT d'y aller, sur de vraies captures où le geste est
// désigné : c'est là qu'on se perd. La dernière part chez Google ; on en
// revient sur les activités que la boîte sert, puis on la regarde lire —
// jusqu'au bout : l'écran suit la lecture, et dit ce qu'elle a donné.
//
// Revenu sans les deux autorisations, le parcours le dit à la place de
// l'écran d'où l'on est parti : « Il manque une case ».

/** La boîte que ce passage a reliée, vue du serveur. */
export type BoiteReliee = {
  id: string;
  /** « contact@exemple.fr » */
  nom: string;
  /** Les activités cochées au départ. */
  cochees: string[];
  lecture: CarteVivanteData;
  /** Plus rien ne la reprendra : elle a tout lu, ou s'est arrêtée pour de bon. */
  finie: boolean;
  /** Les sujets ouverts depuis qu'elle lit, les plus récents d'abord. */
  sujets: SubjectRowData[];
  /** Ce qu'elle a relevé et qui reste à faire. */
  aFaire: number;
  /** Ce qu'elle propose pour l'activité, une fois finie. */
  propositions: PropositionsDeLaLecture;
};

export function RelierUneBoite({
  parcours,
  depart,
  brouillon,
  retour,
  activite,
  echec: echecAuRetour,
  boite,
  activites,
  dessins,
  suivant,
}: {
  parcours: Parcours;
  depart: number;
  brouillon: BrouillonDeBoite;
  retour: string;
  /** L'activité d'où le parcours est lancé : la boîte la servira. */
  activite: string | null;
  /** Le retour de Google en échec, s'il vient d'avoir lieu. */
  echec: EchecDeLaBoite | null;
  /** La boîte reliée ; null tant qu'on n'est pas revenu de Google. */
  boite: BoiteReliee | null;
  activites: readonly ActiviteAServir[];
  /** Les dessins du parcours, rendus par le serveur (`dessins/boite.ts`). */
  dessins: { etapes: readonly React.ReactNode[]; tutoriel: React.ReactNode };
  suivant: Parcours | null;
}) {
  const p = useParcours<BrouillonDeBoite>({
    parcours,
    depart,
    brouillon,
    retour,
  });
  const [echec, setEchec] = useState(echecAuRetour);
  const [cochees, setCochees] = useState(() => new Set(boite?.cochees ?? []));
  const [enRoute, partir] = useTransition();
  // « Ma boîte n'est pas chez Google » : un écran à côté de la présentation,
  // que le compte ne garde pas — on y revient en le redemandant.
  const [ailleurs, setAilleurs] = useState(false);

  const ecran = ECRANS_DE_LA_BOITE[p.ecran] ?? "presentation";
  const commun = {
    parcours,
    courant: p.ecran,
    onRetour: p.precedent,
    onQuitter: p.croix,
  };
  // Partir chez Google ne s'impose pas : tant que la croix n'est pas là, le
  // départ se remet à plus tard.
  const plusTard = p.croix
    ? undefined
    : { mot: MOTS_DU_PARCOURS.plusTard, onClick: p.quitter };

  /** Chez Google. La page s'en va : le bouton attend jusque-là. */
  function chezGoogle() {
    partir(async () => {
      const r = await partirChezGoogleAction({ activite, retour });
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
    p.aller(vers);
  }

  if (echec) {
    return (
      <EcranDeParcours
        {...commun}
        cle="echec"
        courant={rangDeLEcranDeBoite("cases")}
        onRetour={() => revoir(rangDeLEcranDeBoite("continuer"))}
        titre={echec.titre}
        action={{
          mot: MOTS.echec.reessayer,
          enCours: enRoute,
          onClick: chezGoogle,
        }}
        second={{
          mot: MOTS.echec.revoir,
          onClick: () => revoir(rangDeLEcranDeBoite("adresse")),
        }}
      >
        <CarteDEchec echec={echec} />
      </EcranDeParcours>
    );
  }

  if (ailleurs) {
    return (
      <EcranDeParcours
        {...commun}
        cle="ailleurs"
        onRetour={() => setAilleurs(false)}
        titre={MOTS.ailleurs.titre}
        texte={MOTS.ailleurs.texte}
        // Relvo ne s'arrête pas là : ce qui se relie d'autre se propose. Le
        // parcours de la boîte, lui, reste à faire — on n'y a rien relié.
        suite={
          suivant ? (
            <ParcoursSuivant
              parcours={suivant}
              annonce={MOTS.ailleurs.enAttendant}
            />
          ) : undefined
        }
        action={
          suivant
            ? {
                mot: "Continuer",
                onClick: () =>
                  window.location.assign(
                    adresseDuParcours(suivant.cle, retour),
                  ),
              }
            : { mot: MOTS.ailleurs.fermer, onClick: p.quitter }
        }
        second={{
          mot: MOTS.ailleurs.revenir,
          onClick: () => {
            setAilleurs(false);
            p.suivant();
          },
        }}
      />
    );
  }

  switch (ecran) {
    case "presentation":
      return (
        <EcranDeParcours
          {...commun}
          titre={MOTS.presentation.titre}
          texte={MOTS.presentation.texte}
          onSuivant={() => p.suivant()}
          second={{
            mot: MOTS.ailleurs.lien,
            onClick: () => setAilleurs(true),
          }}
        >
          <LesTroisEtapes vignettes={dessins.etapes} />
        </EcranDeParcours>
      );

    case "tutoriel":
      return (
        <EcranDeParcours
          {...commun}
          dessin={dessins.tutoriel}
          titre={MOTS.tutoriel.titre}
          texte={MOTS.tutoriel.texte}
          onSuivant={() => p.suivant()}
        />
      );

    case "adresse":
    case "avertissement":
    case "continuer":
      return (
        <EcranDeCapture
          {...commun}
          ecran={ecran}
          onSuivant={() => p.suivant()}
        />
      );

    case "cases":
      return (
        <EcranDeCapture
          {...commun}
          ecran="cases"
          action={{ mot: MOTS.partir, enCours: enRoute, onClick: chezGoogle }}
          second={plusTard}
        />
      );

    case "activites": {
      if (!boite) return null;
      const servir = () =>
        partir(async () => {
          const r = await servirLesActivitesAction(boite.id, [...cochees]);
          if (!r.ok) {
            toast.error(r.message);
            return;
          }
          p.suivant();
        });
      return (
        <EcranDeParcours
          {...commun}
          // Reliée : on ne retourne pas chez Google.
          onRetour={undefined}
          titre={titreDeLaBoiteReliee(boite.nom)}
          texte={MOTS.activites.texte}
          // Ce qu'elle sert s'enregistre : un bouton, pas un glissé.
          action={{
            mot: MOTS.activites.valider,
            // Une boîte qui ne sert rien ne range rien d'elle-même.
            eteint: cochees.size === 0,
            enCours: enRoute,
            onClick: servir,
          }}
        >
          <ActivitesServies
            activites={activites}
            cochees={cochees}
            onBascule={(id, sert) =>
              setCochees((avant) => {
                const apres = new Set(avant);
                if (sert) apres.add(id);
                else apres.delete(id);
                return apres;
              })
            }
          />
        </EcranDeParcours>
      );
    }

    default: {
      if (!boite) return null;
      // Tant que rien ne dit qu'elle a fini, on la regarde : en attente, en
      // route, ou interrompue le temps qu'une tranche la reprenne.
      const tourne = !boite.finie;
      const reste = resteAFaire(boite.aFaire);
      const fini = phraseLecture({ ...boite.lecture, channelName: null });
      return (
        <EcranDeParcours
          {...commun}
          // La boîte lit : il n'y a plus rien à reprendre, la croix termine.
          onRetour={undefined}
          onQuitter={p.croixQuiTermine}
          titre={titreDeLaLecture(boite.nom, tourne)}
          texte={tourne ? MOTS.lecture.texte : (reste ?? fini)}
          suite={
            suivant ? (
              <ParcoursSuivant
                parcours={suivant}
                annonce={tourne ? MOTS.lecture.pendant : undefined}
              />
            ) : undefined
          }
          action={
            suivant
              ? {
                  mot: "Continuer",
                  enCours: p.enCours,
                  onClick: () =>
                    p.terminer(adresseDuParcours(suivant.cle, retour)),
                }
              : {
                  mot: MOTS.lecture.accueil,
                  enCours: p.enCours,
                  onClick: () => p.terminer("/"),
                }
          }
          second={
            suivant
              ? {
                  mot: MOTS.lecture.accueil,
                  enCours: p.enCours,
                  onClick: () => p.terminer("/"),
                }
              : undefined
          }
        >
          <LectureDeLaBoite
            lecture={boite.lecture}
            finie={boite.finie}
            sujets={boite.sujets}
            propositions={boite.propositions}
            onPrendre={(p) =>
              appliquerLaPropositionAction({
                genre: p.genre,
                activityId: p.activityId,
                nom: p.nom,
                lectureId: p.lectureId,
              })
            }
          />
          {/* L'ÉCRAN SUIT LA LECTURE jusqu'à sa fin : les chiffres montent,
              les sujets se posent, et c'est lui qui la voit finir. */}
          {tourne ? <PollRefresh intervalMs={4_000} /> : null}
        </EcranDeParcours>
      );
    }
  }
}
