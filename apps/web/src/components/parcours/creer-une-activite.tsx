"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  type Apercu,
  EcranDeLaCouleur,
  EcranDeLaFin,
  EcranDeLaMessagerie,
  EcranDesDossiers,
  EcranDuMetier,
  EcranDuNom,
} from "@/components/parcours/activite-ecrans";
import { EcranDeParcours, ParcoursSuivant } from "@/components/parcours/ecran";
import { useParcours } from "@/hooks/use-parcours";
import { adresseDuParcours, BOITE, type Parcours } from "@/lib/parcours";
import { adresseDUneAutreBoite, relierLAdresse } from "@/lib/parcours-boite";
import {
  activiteACreer,
  bilanDeLActivite,
  type BrouillonDActivite,
  dossiersALEcran,
  type MessageriesReliees,
  type MetierPropose,
  metierPret,
  MOTS_DE_L_ACTIVITE as MOTS,
  nomPret,
  nomPris,
  noterLAdresse,
  numeroEcrit,
  rangDeLEcran,
  SANS_METIER,
  titreDeLaFin,
  titreDuNom,
} from "@/lib/parcours-activite";
import { fonderLActiviteAction } from "@/server/actions/parcours";

// « CRÉER UNE ACTIVITÉ » (M46.4, planches `B-Activite-*`) — une question par
// écran, et l'activité se crée d'un geste en entrant sur le dernier : elle,
// ses dossiers, sa messagerie notée (`fonderLActivite`, dans le domaine).
//
// Ce qu'on a saisi suit le compte d'écran en écran : quitté, le parcours
// reprend où il en était. Une fois l'activité créée, il ne reste que l'écran
// « elle est prête » — on ne la crée pas deux fois.

export function CreerUneActivite({
  parcours,
  depart,
  brouillon,
  retour,
  metiers,
  nomsPris,
  couleurProposee,
  relie,
  apercu,
  suivant,
}: {
  parcours: Parcours;
  depart: number;
  brouillon: BrouillonDActivite;
  retour: string;
  metiers: readonly MetierPropose[];
  /** Les noms des activités du compte : deux ne portent pas le même. */
  nomsPris: readonly string[];
  /** La couleur déjà prise en arrivant sur son écran : la première libre. */
  couleurProposee: string;
  relie: MessageriesReliees;
  apercu: Apercu;
  /** Le parcours que le dernier écran propose, ou null. */
  suivant: Parcours | null;
}) {
  const p = useParcours({ parcours, depart, brouillon, retour });
  const b = p.brouillon;
  /** Ce qu'on tape : gardé à l'écran, il partira avec l'écran suivant. */
  const changer = (suite: Partial<BrouillonDActivite>) =>
    p.noter({ ...b, ...suite });
  /** Un choix fait d'un toucher : gardé sur le compte tout de suite. */
  const garder = (suite: Partial<BrouillonDActivite>) =>
    p.aller(p.ecran, { ...b, ...suite });

  // L'adresse en cours de saisie n'est pas encore notée : elle vit à l'écran.
  const [saisie, setSaisie] = useState("");
  const [refus, setRefus] = useState<string | null>(null);
  const [enCreation, creer] = useTransition();

  /** Crée l'activité, puis montre qu'elle est prête. */
  function fonder(avecDossiers: boolean) {
    const input = activiteACreer(b, metiers, relie, avecDossiers);
    if (!input) return p.aller(rangDeLEcran("nom"));
    creer(async () => {
      const r = await fonderLActiviteAction(input);
      if (!r.ok) {
        toast.error(r.message);
        // Un nom pris entre-temps : c'est au premier écran qu'il se corrige.
        if (r.code === "CONFLICT") p.aller(rangDeLEcran("nom"));
        return;
      }
      // L'action a déjà gardé la trace : ici, l'écran suit.
      p.noter(r.data);
      p.aller(rangDeLEcran("prete"), r.data);
    });
  }

  const commun = {
    parcours,
    courant: p.ecran,
    onRetour: p.precedent,
    onQuitter: p.croix,
  };

  switch (p.ecran) {
    case rangDeLEcran("nom"): {
      // On n'avance qu'avec un nom qui tient : d'ici là, l'écran ne se glisse pas.
      const versLaCouleur = nomPret(b.nom, nomsPris)
        ? () =>
            p.suivant({
              ...b,
              nom: b.nom.trim(),
              couleur: b.couleur ?? couleurProposee,
            })
        : undefined;
      return (
        <EcranDeParcours
          {...commun}
          titre={titreDuNom(nomsPris.length > 0)}
          texte={MOTS.nom.texte}
          onSuivant={versLaCouleur}
        >
          <EcranDuNom
            nom={b.nom}
            refus={nomPris(b.nom, nomsPris) ? MOTS.nom.pris : null}
            onNom={(nom) => changer({ nom })}
            onValider={versLaCouleur}
          />
        </EcranDeParcours>
      );
    }

    case rangDeLEcran("couleur"):
      return (
        <EcranDeParcours
          {...commun}
          titre={MOTS.couleur.titre}
          texte={MOTS.couleur.texte}
          onSuivant={() =>
            p.suivant({ ...b, couleur: b.couleur ?? couleurProposee })
          }
        >
          <EcranDeLaCouleur
            couleur={b.couleur ?? couleurProposee}
            apercu={apercu}
            onCouleur={(couleur) => garder({ couleur })}
          />
        </EcranDeParcours>
      );

    case rangDeLEcran("metier"):
      return (
        <EcranDeParcours
          {...commun}
          titre={MOTS.metier.titre}
          texte={MOTS.metier.texte}
          // Un métier choisi, on avance ; sans métier, c'est le lien du bas.
          onSuivant={
            metierPret(b) && b.metier !== SANS_METIER
              ? () => p.suivant(b)
              : undefined
          }
          second={{
            mot: MOTS.metier.sans,
            onClick: () => p.suivant({ ...b, metier: SANS_METIER }),
          }}
        >
          <EcranDuMetier
            metiers={metiers}
            metier={b.metier}
            metierEcrit={b.metierEcrit}
            changer={(suite) =>
              suite.metier === undefined ? changer(suite) : garder(suite)
            }
          />
        </EcranDeParcours>
      );

    case rangDeLEcran("messagerie"): {
      /** Note l'adresse en cours ; rend ce qui est noté, ou rien si elle est refusée. */
      const noter = () => {
        const r = noterLAdresse(b.adresses, saisie);
        if (!r.ok) {
          setRefus(r.erreur);
          return null;
        }
        setSaisie("");
        setRefus(null);
        return r.adresses;
      };
      const versLesDossiers = (suite: Partial<BrouillonDActivite>) => {
        const avec = { ...b, ...suite };
        p.suivant({ ...avec, ...dossiersALEcran(avec, metiers) });
      };
      return (
        <EcranDeParcours
          {...commun}
          titre={MOTS.messagerie.titre}
          texte={MOTS.messagerie.texte}
          // Avancer note ce qui est écrit — ou dit ce qui ne se tient pas.
          onSuivant={() => {
            const adresses = noter();
            if (!adresses) return;
            if (b.numero.trim() && !relie.whatsapp && !numeroEcrit(b.numero)) {
              toast.error(MOTS.messagerie.pasUnNumero);
              return;
            }
            versLesDossiers({ adresses });
          }}
          second={{
            mot: MOTS.messagerie.plusTard,
            // Rien n'est noté : elle se reliera depuis sa fiche.
            onClick: () => {
              setSaisie("");
              setRefus(null);
              versLesDossiers({ adresses: [], numero: "", whatsapp: false });
            },
          }}
        >
          <EcranDeLaMessagerie
            adresses={b.adresses}
            saisie={saisie}
            refus={refus}
            numero={b.numero}
            whatsapp={b.whatsapp}
            relie={relie}
            plusieurs={nomsPris.length > 0}
            onSaisie={(s) => {
              setSaisie(s);
              setRefus(null);
            }}
            onAjouter={() => {
              const adresses = noter();
              if (adresses) garder({ adresses });
            }}
            onReprendre={(adresse) => {
              // L'adresse en cours, si elle se tient, prend sa place dans la liste.
              const r = noterLAdresse(b.adresses, saisie);
              const gardees = (r.ok ? r.adresses : b.adresses).filter(
                (a) => a !== adresse,
              );
              garder({ adresses: gardees });
              setSaisie(adresse);
              setRefus(null);
            }}
            changer={(suite) =>
              suite.whatsapp === undefined ? changer(suite) : garder(suite)
            }
          />
        </EcranDeParcours>
      );
    }

    case rangDeLEcran("dossiers"):
      return (
        <EcranDeParcours
          {...commun}
          titre={MOTS.dossiers.titre}
          texte={
            b.dossiers.length > 0 || b.dossiersDe !== b.metier
              ? MOTS.dossiers.texte
              : MOTS.dossiers.texteSans
          }
          // Ici le parcours FAIT : l'activité se crée, d'un bouton — pas d'un glissé.
          action={{
            mot: MOTS.dossiers.creer,
            enCours: enCreation,
            onClick: () => fonder(true),
          }}
          second={
            b.dossiers.length > 0
              ? {
                  mot: MOTS.dossiers.aucun,
                  enCours: enCreation,
                  onClick: () => fonder(false),
                }
              : undefined
          }
        >
          <EcranDesDossiers
            dossiers={b.dossiers}
            couleur={b.couleur ?? ""}
            changer={garder}
          />
        </EcranDeParcours>
      );

    default: {
      // Elle est créée : plus de retour en arrière, la croix termine.
      const creee = b.creee;
      const fin = (vers?: string) => p.terminer(vers);
      // Une adresse qu'elle a notée et qui n'est pas reliée : c'est la suite,
      // même pour un compte qui a déjà relié d'autres boîtes.
      const aRelier =
        creee?.notees.find((n) => n.type === "email")?.value ?? null;
      const suite = aRelier ? BOITE : suivant;
      const versLaSuite = !suite
        ? undefined
        : suite.cle === BOITE.cle && creee
          ? adresseDUneAutreBoite(adresseDuParcours(BOITE.cle, retour), {
              activite: creee.id,
              adresse: aRelier,
            })
          : adresseDuParcours(suite.cle, retour);
      return (
        <EcranDeParcours
          parcours={parcours}
          courant={rangDeLEcran("prete")}
          onQuitter={p.croixQuiTermine}
          titre={titreDeLaFin(creee?.nom ?? b.nom)}
          suite={
            suite ? (
              <ParcoursSuivant
                parcours={suite}
                annonce="La suite"
                nom={aRelier ? relierLAdresse(aRelier) : undefined}
              />
            ) : undefined
          }
          action={{
            mot: suite ? MOTS.prete.suite : MOTS.prete.terminer,
            enCours: p.enCours,
            onClick: () => fin(versLaSuite),
          }}
          second={{
            mot: MOTS.prete.autre,
            enCours: p.enCours,
            // Joué, il se rejoue aussitôt : un brouillon vide, le premier écran.
            onClick: () => fin(adresseDuParcours(parcours.cle, retour)),
          }}
          cerne
        >
          <EcranDeLaFin lignes={creee ? bilanDeLActivite(creee) : []} />
        </EcranDeParcours>
      );
    }
  }
}
