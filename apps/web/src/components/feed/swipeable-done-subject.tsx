"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { Trash } from "@/components/shared/picto";
import { toast } from "sonner";
import { ECRAN_POUSSE } from "@/components/layout/ecran-transition";
import { SwipeRow } from "@/components/shared/swipe-row";
import { FeuilleDeConfirmation } from "@/components/shared/feuille-de-confirmation";
import {
  closeSubjectAction,
  deleteSubjectAction,
  reopenSubjectAction,
  validateSubjectAction,
} from "@/server/actions/subjects";

// UN SUJET TERMINÉ, OU À LA CORBEILLE, SE BALAIE (M39.7, planches
// `S-Termines-Remettre`, `S-Termines-Supprimer`) — pendant de
// `SwipeableSubject`, qui ne sert qu'aux sujets en cours :
//   - vers la DROITE, le REMETTRE en cours — fond violet ; le bandeau annule ;
//   - vers la GAUCHE, le SUPPRIMER pour de bon — fond rouge. C'est la seule
//     destruction que porte la page, et le SEUL geste qui demande TOUJOURS une
//     confirmation : il ne s'annule pas, la feuille le dit.
//
// C'est aussi le seul chemin par lequel un sujet terminé se remet en cours : la
// fiche n'en porte aucun (`04 §9`).
//
// ⚠️ Vocabulaire (invariant n° 39) : « Remettre », jamais « Réouvrir ». La
// corbeille est une suppression DOUCE ; « Supprimer » est la seule destruction,
// et n'existe que sur un sujet déjà terminé ou jeté.
//
// Pas de retrait optimiste : la ligne change de LISTE, pas d'état binaire.
// `router.refresh()` rejoue le rendu serveur, qui la reclasse.

export function SwipeableDoneSubject({
  subjectId,
  titre,
  corbeille = false,
  gele,
  children,
}: {
  subjectId: string;
  /** L'intitulé du sujet : le bandeau et la confirmation le nomment. */
  titre: string;
  /** Le sujet est à la corbeille : « Annuler » l'y remet, pas dans les terminés. */
  corbeille?: boolean;
  /** Le geste est gelé (un glisser-déposer tient la ligne) : ni balayage, ni tap. */
  gele?: () => boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);

  function remettre() {
    startTransition(async () => {
      const res = await reopenSubjectAction(subjectId);
      if (res.ok) {
        toast("Sujet remis en cours", {
          description: titre,
          action: {
            label: "Annuler",
            // Il retourne d'où il vient : terminé, ou à la corbeille.
            onClick: () => {
              void (
                corbeille
                  ? closeSubjectAction(subjectId)
                  : validateSubjectAction(subjectId)
              ).then((r) => {
                if (!r.ok) return void toast.error(r.message);
                router.refresh();
              });
            },
          },
        });
        router.refresh();
      } else {
        toast.error(res.message);
      }
    });
  }

  function del() {
    startTransition(async () => {
      const res = await deleteSubjectAction(subjectId);
      if (res.ok) {
        setConfirmDelete(false);
        toast("Sujet supprimé", { description: titre });
        router.refresh();
      } else {
        toast.error(res.message);
        setConfirmDelete(false);
      }
    });
  }

  return (
    <>
      <SwipeRow
        onTap={() =>
          router.push(`/sujets/${subjectId}`, {
            transitionTypes: [ECRAN_POUSSE],
          })
        }
        gele={gele}
        verre
        // Tant que la confirmation est là, la ligne reste ouverte sur son geste.
        retenue={confirmDelete ? "left" : null}
        left={{
          // `keepOnAct` : la ligne revient en place, la confirmation prend le
          // relais — on ne fait jamais disparaître ce qu'on n'a pas encore détruit.
          onAct: () => setConfirmDelete(true),
          label: "Supprimer",
          icon: Trash,
          tone: "danger",
          keepOnAct: true,
        }}
        right={{
          onAct: remettre,
          label: "Remettre",
          icon: RotateCcw,
          tone: "brand",
        }}
      >
        {children}
      </SwipeRow>

      <FeuilleDeConfirmation
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        question={`Supprimer « ${titre} » ?`}
        phrase="Le sujet sera effacé pour de bon. Ce geste ne s'annule pas."
        confirmer="Supprimer le sujet"
        garder="Garder le sujet"
        ton="efface"
        enCours={pending}
        onConfirmer={del}
      />
    </>
  );
}
