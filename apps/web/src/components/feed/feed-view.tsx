"use client";

import { useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CasesDeSujets,
  PastillesDeSujets,
} from "@/components/feed/cases-de-sujets";
import { PastillesDActivite } from "@/components/feed/pastilles-d-activite";
import { SwipeableSubject } from "@/components/feed/swipeable-subject";
import { SwipeableDoneSubject } from "@/components/feed/swipeable-done-subject";
import { HAUT_DES_PASTILLES } from "@/components/shared/cases";
import {
  LigneAjouterContenu,
  ligneAjouterClasses,
} from "@/components/shared/ligne-ajouter";
import {
  RELVO_LINK,
  RelvoBlock,
  RelvoSentence,
} from "@/components/shared/relvo-block";
import {
  ListeDeSujets,
  SubjectRow,
  type SubjectRowData,
} from "@/components/shared/subject-row";
import { usePasseLeHaut, zoneDe } from "@/hooks/use-passe-le-haut";
import {
  type ActiviteDeSujets,
  type CaseDeSujets,
  type ListesDeSujets,
  activiteRegardee,
  adresseDesSujets,
  caseDemandee,
  compteursDesSujets,
  deLActivite,
  pastillesVisibles,
} from "@/lib/sujets";
import { cn } from "@/lib/utils";

// LA PAGE SUJETS, L'ESPACE DE TRAVAIL (M39.1, M39.3 ; planches `S-Liste`,
// `S-Liste-Defile`) — une seule vue, la liste, que trois cases chiffrées
// choisissent : En cours · Terminés · Corbeille. Un sujet se termine ou part à
// la corbeille d'un balayage. Tout est instantané côté client sur les lignes
// déjà chargées — toutes : rien n'est coupé, et chaque case compte ce que sa
// liste montre (`lib/sujets.ts`).
//
// En tête, les PASTILLES D'ACTIVITÉ (M39.2) : la liste et les trois compteurs
// suivent celle qu'on choisit. Ce qu'on regarde — l'activité, la case — vit
// dans l'adresse : revenir d'une fiche ramène au même endroit.
//
// Les cases sortent par le haut quand la page défile, et se réduisent en
// pastilles collées — le même geste que sur l'accueil.

// L'état vide GUIDE : c'est dans une liste vide qu'on apprend le geste. Les
// sujets en cours, eux, sont dans la voix de Relvo (ci-dessous) : c'est lui
// qui les ouvre, et c'est lui qui dit par où commencer quand rien n'est arrivé.
const VIDE: Record<Exclude<CaseDeSujets, "encours">, string> = {
  termines:
    "Aucun sujet terminé. Glissez un sujet vers la droite pour le terminer.",
  corbeille:
    "La corbeille est vide. Glissez un sujet vers la gauche pour l'y mettre.",
};

export function FeedView({
  ouverts,
  valides,
  fermes,
  activites,
  hasChannels = true,
}: {
  ouverts: SubjectRowData[];
  valides: SubjectRowData[];
  fermes: SubjectRowData[];
  /** Les activités du compte, dans leur ordre. */
  activites: ActiviteDeSujets[];
  /** Aucune boîte reliée : l'état vide mène à Canaux. */
  hasChannels?: boolean;
}) {
  // Ce qu'on regarde se lit de l'adresse, et s'y écrit sans recharger la
  // page : tout est déjà là.
  const params = useSearchParams();
  const ouverte = caseDemandee(params.get("statut"));
  const activite = activiteRegardee(params.get("activite"), activites);
  const regarder = (
    regard: Partial<{ ouverte: CaseDeSujets; activite: string | null }>,
  ) =>
    window.history.replaceState(
      null,
      "",
      adresseDesSujets({ ouverte, activite, ...regard }),
    );

  const listes: ListesDeSujets<SubjectRowData> = {
    encours: deLActivite(ouverts, activite),
    termines: deLActivite(valides, activite),
    corbeille: deLActivite(fermes, activite),
  };
  const compteurs = compteursDesSujets(listes);
  const liste = listes[ouverte];

  // Les cases sortent par le haut : elles se réduisent en pastilles collées.
  const repere = useRef<HTMLDivElement | null>(null);
  const reduit = usePasseLeHaut(repere);

  /** Ouvrir une liste ; depuis les pastilles, elle commence juste sous elles. */
  function ouvrir(c: CaseDeSujets) {
    const zone = zoneDe(repere.current);
    if (reduit && zone && repere.current) {
      zone.scrollTop +=
        repere.current.getBoundingClientRect().top -
        zone.getBoundingClientRect().top +
        1;
    }
    regarder({ ouverte: c });
  }

  function ligne(row: SubjectRowData) {
    if (ouverte === "encours") {
      return (
        <SwipeableSubject
          key={row.id}
          subjectId={row.id}
          canClose
          openTasks={Math.max(row.taskTotal - row.taskDone, 0)}
        >
          <SubjectRow data={row} linkable={false} />
        </SwipeableSubject>
      );
    }
    // Terminé ou à la corbeille : ← Supprimer · → Remettre. C'est le SEUL
    // chemin pour remettre un sujet en cours — la fiche n'en porte aucun.
    return (
      <SwipeableDoneSubject key={row.id} subjectId={row.id}>
        <SubjectRow data={row} tone="done" linkable={false} />
      </SwipeableDoneSubject>
    );
  }

  return (
    <>
      {/* Sans hauteur : collé en haut dès que la page défile, il porte la
          bande des pastilles par-dessus la liste, sans rien déplacer. */}
      <div className="sticky top-0 z-20 h-0">
        {reduit ? (
          <div className="absolute inset-x-0 top-0">
            <PastillesDeSujets
              ouverte={ouverte}
              onOuvrir={ouvrir}
              compteurs={compteurs}
            />
          </div>
        ) : null}
      </div>

      <div
        className="relative flex flex-col gap-3.5 px-5 pt-3.5"
        inert={reduit}
      >
        {pastillesVisibles(activites) ? (
          <PastillesDActivite
            activites={activites}
            choisie={activite}
            onChoisir={(a) => regarder({ activite: a })}
          />
        ) : null}
        <CasesDeSujets
          ouverte={ouverte}
          onOuvrir={ouvrir}
          compteurs={compteurs}
        />
        {/* Le repère : il sort par le haut quand le bas des cases arrive
            sous la bande des pastilles. */}
        <div
          ref={repere}
          aria-hidden
          className="absolute inset-x-0"
          style={{ bottom: HAUT_DES_PASTILLES }}
        />
      </div>

      <div className="flex flex-col px-4 pt-3">
        {/* On n'ouvre un sujet que là où il arrivera : dans « En cours ». */}
        {ouverte === "encours" ? (
          <Link
            href="/sujets/nouveau"
            className={cn(ligneAjouterClasses, "mb-1.5")}
          >
            <LigneAjouterContenu>Ajouter un sujet</LigneAjouterContenu>
          </Link>
        ) : null}

        {liste.length === 0 && ouverte === "encours" ? (
          // Rien en cours : Relvo dit ce qu'il fera, et par où commencer.
          <RelvoBlock className="mt-1.5">
            <RelvoSentence>
              {hasChannels
                ? "Je n’ai pas encore ouvert de sujet. Dès que je lis votre courrier, chaque sujet — un devis, une relance, un litige — apparaît ici."
                : "Je n’ai encore rien à lire. Reliez la boîte où arrivent vos fournisseurs et vos clients : je lis le courrier des dernières semaines et j’ouvre ici vos premiers sujets."}
            </RelvoSentence>
            {!hasChannels ? (
              <Link href="/canaux" className={RELVO_LINK}>
                → Relier ma boîte e-mail
              </Link>
            ) : null}
          </RelvoBlock>
        ) : null}

        {liste.length === 0 && ouverte !== "encours" ? (
          <p className="px-2 py-10 text-center text-[14px] text-secondaire">
            {VIDE[ouverte]}
          </p>
        ) : null}
      </div>

      {liste.length > 0 ? (
        <ListeDeSujets className="mx-4">{liste.map(ligne)}</ListeDeSujets>
      ) : null}
    </>
  );
}
