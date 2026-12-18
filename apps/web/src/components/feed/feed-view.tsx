"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CasesDeSujets,
  PastillesDeSujets,
} from "@/components/feed/cases-de-sujets";
import { FiltresDeSujetsSheet } from "@/components/feed/filtres-de-sujets";
import { NouveauSujet } from "@/components/feed/nouveau-sujet";
import { PastillesDActivite } from "@/components/feed/pastilles-d-activite";
import { SuggestionsDeSujets } from "@/components/feed/suggestions-de-sujets";
import { SwipeableSubject } from "@/components/feed/swipeable-subject";
import { SwipeableDoneSubject } from "@/components/feed/swipeable-done-subject";
import { HAUT_DES_PASTILLES } from "@/components/shared/cases";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import {
  BarreRecherche,
  BoutonFiltres,
  PastilleFiltre,
} from "@/components/shared/recherche";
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
import { PROMESSE_DE_LA_CORBEILLE } from "@/lib/nettoyage";
import { MOT_ETAT_DE_SUJET } from "@/lib/sujet-ligne";
import {
  type ActiviteDeSujets,
  type CaseDeSujets,
  type FiltresDeSujets,
  type ListesDeSujets,
  type Suggestion,
  SANS_DOSSIER,
  activiteDesDossiers,
  activiteRegardee,
  adresseDesSujets,
  caseDemandee,
  compteDeSujets,
  compteursDesSujets,
  contactsDesSujets,
  deLActivite,
  filtrer,
  filtresDemandes,
  filtresPoses,
  listeRestreinte,
  pastillesVisibles,
  suggestions,
} from "@/lib/sujets";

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
// Sous les cases, LA RECHERCHE ET LES FILTRES (M39.5, planches `W-*`) : on
// cherche un contact, un sujet ou un dossier ; on filtre par contact, par
// dossier — dans une activité seulement —, par état. Un filtre posé se lit
// sous la recherche et se retire d'un toucher. Les compteurs des cases, eux,
// ne suivent que l'activité : c'est la ligne « 2 sujets » qui dit ce que les
// filtres laissent.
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
  const router = useRouter();
  const params = useSearchParams();
  const ouverte = caseDemandee(params.get("statut"));
  const activite = activiteRegardee(params.get("activite"), activites);
  const filtres = filtresDemandes(
    {
      contact: params.get("contact"),
      dossier: params.get("dossier"),
      etat: params.get("etat"),
      q: params.get("q"),
    },
    activite,
    activites,
  );
  const regarder = (
    regard: Partial<{
      ouverte: CaseDeSujets;
      activite: string | null;
      filtres: FiltresDeSujets;
    }>,
  ) =>
    window.history.replaceState(
      null,
      "",
      adresseDesSujets({ ouverte, activite, filtres, ...regard }),
    );
  const filtrerPar = (f: Partial<FiltresDeSujets>) =>
    regarder({ filtres: { ...filtres, ...f } });
  const [feuille, setFeuille] = useState(false);
  // « Nouveau sujet » : la feuille est montée à la demande, vierge à chaque fois.
  const [creation, setCreation] = useState(false);

  // Les cases comptent les sujets de l'activité ; la liste, ce que les
  // filtres et la recherche en laissent.
  const listes: ListesDeSujets<SubjectRowData> = {
    encours: deLActivite(ouverts, activite),
    termines: deLActivite(valides, activite),
    corbeille: deLActivite(fermes, activite),
  };
  const compteurs = compteursDesSujets(listes);
  const restreinte = listeRestreinte(filtres);
  const liste = filtrer(listes[ouverte], filtres);

  // Ce qu'on peut chercher et filtrer : les contacts des sujets de l'activité,
  // les dossiers de toutes — un dossier se trouve depuis n'importe où.
  const tous = [...listes.encours, ...listes.termines, ...listes.corbeille];
  const contacts = contactsDesSujets(tous);
  const hote = activiteDesDossiers(activite, activites);
  const propositions = suggestions(filtres.q, {
    activites,
    contacts,
    sujets: tous,
  });

  function choisir(s: Suggestion) {
    if (s.genre === "sujet") {
      router.push(`/sujets/${s.id}`, { transitionTypes: [ECRAN_POUSSE] });
      return;
    }
    if (s.genre === "contact") {
      filtrerPar({ contact: s.id, q: "" });
      return;
    }
    // Un dossier vient avec son activité : le choisir pose les deux.
    regarder({
      activite: pastillesVisibles(activites) ? s.activite.id : null,
      filtres: { ...filtres, dossier: s.id, q: "" },
    });
  }

  // Les filtres posés, tels qu'ils se lisent sous la recherche.
  const poses: { cle: keyof FiltresDeSujets; mot: string }[] = [];
  if (filtres.contact) {
    const nom = contacts.find((c) => c.id === filtres.contact)?.name;
    poses.push({ cle: "contact", mot: `Contact : ${nom ?? "inconnu"}` });
  }
  if (filtres.dossier) {
    const nom =
      filtres.dossier === SANS_DOSSIER
        ? "aucun"
        : hote?.dossiers.find((d) => d.id === filtres.dossier)?.name;
    poses.push({ cle: "dossier", mot: `Dossier : ${nom ?? "inconnu"}` });
  }
  if (filtres.etat) {
    poses.push({
      cle: "etat",
      mot: `État : ${MOT_ETAT_DE_SUJET[filtres.etat]}`,
    });
  }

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
          titre={row.title}
          canClose
          openTasks={Math.max(row.taskTotal - row.taskDone, 0)}
        >
          <SubjectRow data={row} linkable={false} />
        </SwipeableSubject>
      );
    }
    // Terminé ou à la corbeille : → Remettre en cours · ← Supprimer pour de
    // bon. C'est le SEUL chemin pour remettre un sujet en cours — la fiche
    // n'en porte aucun.
    return (
      <SwipeableDoneSubject
        key={row.id}
        subjectId={row.id}
        titre={row.title}
        corbeille={ouverte === "corbeille"}
      >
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
            // Un dossier ne tient que dans son activité : en changer le retire.
            onChoisir={(a) =>
              regarder({ activite: a, filtres: { ...filtres, dossier: null } })
            }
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

      <div className="flex flex-col px-5 pt-3.5">
        <div className="flex items-center gap-2">
          <BarreRecherche
            value={filtres.q}
            onValueChange={(q) => filtrerPar({ q })}
            placeholder="Contact, sujet ou dossier"
            label="Rechercher un sujet par contact, intitulé ou dossier"
          />
          <BoutonFiltres
            poses={filtresPoses(filtres)}
            onClick={() => setFeuille(true)}
          />
        </div>
        {poses.length > 0 ? (
          <div
            role="group"
            aria-label="Filtres posés"
            className="mt-2.5 flex flex-wrap gap-2"
          >
            {poses.map((f) => (
              <PastilleFiltre
                key={f.cle}
                onRetirer={() => filtrerPar({ [f.cle]: null })}
              >
                {f.mot}
              </PastilleFiltre>
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex flex-col px-4 pt-3">
        <SuggestionsDeSujets suggestions={propositions} onChoisir={choisir} />

        {restreinte ? (
          <p className="px-1 pb-2.5 text-[12px] leading-[18px] text-secondaire">
            {compteDeSujets(liste.length)}
          </p>
        ) : null}

        {/* La corbeille dit son délai là où elle se lit (M39.8) — seulement
            si le nettoyage passe vraiment. */}
        {ouverte === "corbeille" &&
        liste.length > 0 &&
        PROMESSE_DE_LA_CORBEILLE ? (
          <p className="px-1 pb-2.5 text-[12px] leading-[18px] text-secondaire">
            {PROMESSE_DE_LA_CORBEILLE}
          </p>
        ) : null}

        {/* On n'ouvre un sujet que là où il arrivera : dans « En cours » — et
            pas au milieu d'une recherche. */}
        {ouverte === "encours" && !restreinte ? (
          <LigneAjouter className="mb-1.5" onClick={() => setCreation(true)}>
            Ajouter un sujet
          </LigneAjouter>
        ) : null}

        {liste.length === 0 && ouverte === "encours" && !restreinte ? (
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

        {liste.length === 0 && ouverte !== "encours" && !restreinte ? (
          <p className="px-2 py-10 text-center text-[14px] text-secondaire">
            {VIDE[ouverte]}
          </p>
        ) : null}
      </div>

      {liste.length > 0 ? (
        <ListeDeSujets className="mx-4">{liste.map(ligne)}</ListeDeSujets>
      ) : null}

      <FiltresDeSujetsSheet
        open={feuille}
        onOpenChange={setFeuille}
        filtres={filtres}
        onFiltrer={filtrerPar}
        contacts={contacts}
        hote={hote}
        restants={liste.length}
      />

      {creation ? (
        <NouveauSujet
          open
          onOpenChange={setCreation}
          activites={activites}
          regardee={activite}
        />
      ) : null}
    </>
  );
}
