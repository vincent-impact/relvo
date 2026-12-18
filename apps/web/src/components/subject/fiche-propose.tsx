"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  dismissResolutionAction,
  reopenSubjectAction,
  validateSubjectAction,
} from "@/server/actions/subjects";

// CE QUE RELVO PROPOSE SUR LA FICHE D'UN SUJET (M40.4, planches `F-A-Terminer`,
// `F-Proche`) — toujours la même forme : une phrase, puis DEUX gestes sur une
// ligne, celui qu'il propose en bouton plein, l'autre en lien. Relvo propose,
// il ne fait rien seul : terminer un sujet reste un geste du dirigeant.

/** Les deux gestes d'une proposition : le bouton plein, puis le lien. */
export function GestesProposes({
  oui,
  non,
  pending,
}: {
  oui: { mot: string; faire: () => void };
  non: { mot: string; faire: () => void };
  pending: boolean;
}) {
  return (
    <div className="mt-2.5 flex items-center gap-1">
      <Button
        type="button"
        size="sm"
        disabled={pending}
        onClick={oui.faire}
        // 40 px de haut, 44 px de zone de toucher.
        className="h-10 text-[14px] after:absolute after:inset-x-0 after:-inset-y-0.5"
      >
        {oui.mot}
      </Button>
      <Button
        type="button"
        variant="link"
        size="sm"
        disabled={pending}
        onClick={non.faire}
        className="h-10 px-3 text-[14px] after:absolute after:inset-x-0 after:-inset-y-0.5"
      >
        {non.mot}
      </Button>
    </div>
  );
}

/** La phrase par laquelle Relvo propose de terminer. */
export const PHRASE_POUR_TERMINER =
  "Tout est fait : vous pouvez terminer ce sujet.";

/**
 * « Terminer le sujet » · « Pas encore ». Terminer se défait par le bandeau,
 * comme le balayage de la liste ; « Pas encore » retire la proposition — elle
 * ne revient que si Relvo la refait.
 */
export function ProposeDeTerminer({
  subjectId,
  titre,
}: {
  subjectId: string;
  titre: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function terminer() {
    startTransition(async () => {
      const res = await validateSubjectAction(subjectId);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      router.refresh();
      toast("Sujet terminé", {
        description: titre,
        action: {
          label: "Annuler",
          onClick: () => {
            void reopenSubjectAction(subjectId).then((r) => {
              if (r.ok) router.refresh();
              else toast.error(r.message);
            });
          },
        },
      });
    });
  }

  function pasEncore() {
    startTransition(async () => {
      const res = await dismissResolutionAction(subjectId);
      if (res.ok) router.refresh();
      else toast.error(res.message);
    });
  }

  return (
    <GestesProposes
      pending={pending}
      oui={{ mot: "Terminer le sujet", faire: terminer }}
      non={{ mot: "Pas encore", faire: pasEncore }}
    />
  );
}
