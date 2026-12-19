"use client";

import { EcranDeParcours, ParcoursSuivant } from "@/components/parcours/ecran";
import { useParcours } from "@/hooks/use-parcours";
import { adresseDuParcours, type Parcours } from "@/lib/parcours";
import {
  ECRANS_DE_DECOUVRIR,
  MOTS_DE_DECOUVRIR,
} from "@/lib/parcours-decouvrir";

// « DÉCOUVRIR RELVO » (M46.3) — six écrans dessinés, à la première connexion.
// Le premier se remet à plus tard : on y reviendra. Le dernier propose le
// parcours suivant ; qu'on le suive ou non, celui-ci est joué.
//
// Les dessins arrivent du serveur, déjà rendus (`dessins`) : leurs tracés ne
// pèsent pas dans ce que le téléphone exécute.

export function Decouvrir({
  parcours,
  prenom,
  dessins,
  depart,
  retour,
  suivant,
}: {
  parcours: Parcours;
  prenom: string;
  /** Un dessin par écran, dans l'ordre. */
  dessins: React.ReactNode[];
  depart: number;
  retour: string;
  /** Le parcours que le dernier écran propose, ou null. */
  suivant: Parcours | null;
}) {
  const p = useParcours({ parcours, depart, brouillon: null, retour });
  const ecran = ECRANS_DE_DECOUVRIR[p.ecran];
  const dernier = p.ecran === ECRANS_DE_DECOUVRIR.length - 1;
  const plusTard = { mot: MOTS_DE_DECOUVRIR.plusTard, enCours: p.enCours };

  return (
    <EcranDeParcours
      parcours={parcours}
      courant={p.ecran}
      onRetour={p.precedent}
      onQuitter={p.quitter}
      dessin={dessins[p.ecran]}
      titre={ecran.titre(prenom)}
      texte={ecran.texte}
      suite={
        dernier && suivant ? <ParcoursSuivant parcours={suivant} /> : undefined
      }
      action={{
        mot: MOTS_DE_DECOUVRIR.continuer,
        enCours: p.enCours,
        onClick: dernier
          ? () =>
              p.terminer(
                suivant ? adresseDuParcours(suivant.cle, retour) : undefined,
              )
          : () => p.suivant(),
      }}
      second={
        p.ecran === 0
          ? { ...plusTard, onClick: p.quitter }
          : dernier && suivant
            ? { ...plusTard, onClick: () => p.terminer() }
            : undefined
      }
    />
  );
}
