"use client";

import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import { useDejaJoue } from "@/components/parcours/cadre";
import type { Parcours } from "@/lib/parcours";
import {
  avancerLeParcoursAction,
  terminerLeParcoursAction,
} from "@/server/actions/parcours";

// OÙ L'ON EN EST DANS UN PARCOURS (M46.1) — l'état d'un parcours à l'écran,
// écrit une fois pour tous. Avancer change d'écran tout de suite et garde la
// trace sur le compte, sans faire attendre : un parcours quitté reprend où il
// en était, sur cet appareil ou un autre.
//
// LA CROIX n'existe que pour un parcours déjà joué (`useDejaJoue`) : à son
// premier affichage, un parcours se parcourt. Les écrans la reçoivent d'ici
// (`croix`, `croixQuiTermine`) et n'en décident pas.
//
// Sortir — quitter, finir — est une NAVIGATION COMPLÈTE (`PITFALLS.md` #60) :
// l'état d'un parcours décide d'une redirection du layout, et le cache du
// routeur a pu garder la page d'arrivée comme une redirection vers ici.

export type EtatALEcran<B> = {
  /** L'écran qu'on regarde, compté de zéro. */
  ecran: number;
  /** Ce qui a été saisi en route. */
  brouillon: B;
  /** Garde une saisie sans changer d'écran. */
  noter: (brouillon: B) => void;
  /** Va à un écran ; ce qui est saisi part avec. */
  aller: (ecran: number, brouillon?: B) => void;
  suivant: (brouillon?: B) => void;
  /** L'écran d'avant, ou rien sur le premier. */
  precedent: (() => void) | undefined;
  /** Sort sans finir — « Plus tard » : on y reviendra où on en est. */
  quitter: () => void;
  /** La croix, qui quitte ; absente tant que le parcours n'a jamais été joué. */
  croix: (() => void) | undefined;
  /** La croix du dernier écran, où quitter c'est avoir fini. */
  croixQuiTermine: (() => void) | undefined;
  /** Le parcours est joué ; `vers` dit où l'on va ensuite. */
  terminer: (vers?: string) => void;
  /** Une sortie est en route. */
  enCours: boolean;
};

export function useParcours<B = null>({
  parcours,
  depart,
  brouillon: initial,
  retour,
}: {
  parcours: Pick<Parcours, "cle" | "ecrans">;
  /** L'écran où l'on reprend (`ecranDeDepart`). */
  depart: number;
  /** Ce que le compte avait gardé, déjà lu par le parcours. */
  brouillon: B;
  /** Où ramène la croix (`retourSur`). */
  retour: string;
}): EtatALEcran<B> {
  const joue = useDejaJoue();
  const [ecran, setEcran] = useState(depart);
  const [brouillon, setBrouillon] = useState<B>(initial);
  const [enCours, sortir] = useTransition();

  const aller = useCallback(
    (vers: number, saisi?: B) => {
      const n = Math.min(Math.max(vers, 0), parcours.ecrans - 1);
      setEcran(n);
      if (saisi !== undefined) setBrouillon(saisi);
      // La trace suit, sans faire attendre l'écran : la perdre, c'est
      // reprendre un écran plus tôt, jamais perdre ce qui est fait.
      void avancerLeParcoursAction({
        cle: parcours.cle,
        etape: n,
        ...(saisi !== undefined ? { brouillon: saisi } : {}),
      }).catch(() => undefined);
    },
    [parcours.cle, parcours.ecrans],
  );

  const quitter = useCallback(() => {
    window.location.assign(retour);
  }, [retour]);

  const terminer = useCallback(
    (vers?: string) => {
      sortir(async () => {
        const r = await terminerLeParcoursAction(parcours.cle);
        if (!r.ok) {
          toast.error(r.message);
          return;
        }
        window.location.assign(vers ?? retour);
      });
    },
    [parcours.cle, retour],
  );

  return {
    ecran,
    brouillon,
    noter: setBrouillon,
    aller,
    suivant: (saisi) => aller(ecran + 1, saisi),
    precedent: ecran > 0 ? () => aller(ecran - 1) : undefined,
    quitter,
    croix: joue ? quitter : undefined,
    croixQuiTermine: joue ? () => terminer() : undefined,
    terminer,
    enCours,
  };
}
