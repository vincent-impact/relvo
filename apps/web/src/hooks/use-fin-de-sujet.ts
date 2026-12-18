"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ignoreConversationAction } from "@/server/actions/conversations";
import {
  closeSubjectAction,
  reopenSubjectAction,
  validateSubjectAction,
} from "@/server/actions/subjects";
import { SUJET_A_LA_CORBEILLE } from "@/lib/nettoyage";

// FINIR UN SUJET — le terminer, ou le mettre à la corbeille — se fait de deux
// endroits : le balayage de sa ligne (page Sujets) et le menu de sa fiche. Le
// geste et ce qui le suit sont les mêmes des deux côtés, donc écrits ici une
// fois : l'action, puis le BANDEAU, qui nomme le sujet et l'annule.
//
// La corbeille ajoute une PROPOSITION quand le sujet portait une conversation
// encore active : l'ignorer aussi. Jeter un sujet ne fait pas taire sa source,
// et c'est souvent elle qui pollue. Non bloquant : ne rien faire vaut « non ».
//
// Celui qui appelle garde ce qui lui est propre — son animation, sa
// confirmation quand des tâches restent — et reçoit l'échec pour le défaire.

export function useFinDeSujet(subjectId: string, titre: string) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  /** « Annuler », sur le bandeau : le sujet revient en cours. */
  const annuler = {
    label: "Annuler",
    onClick: () => {
      void reopenSubjectAction(subjectId).then((r) => {
        if (!r.ok) return void toast.error(r.message);
        router.refresh();
      });
    },
  };

  function terminer(echec: (message: string) => void = toast.error) {
    startTransition(async () => {
      const res = await validateSubjectAction(subjectId);
      if (!res.ok) return echec(res.message);
      toast("Sujet terminé", { description: titre, action: annuler });
      router.refresh();
    });
  }

  function jeter(echec: (message: string) => void = toast.error) {
    startTransition(async () => {
      const res = await closeSubjectAction(subjectId);
      if (!res.ok) return echec(res.message);
      router.refresh();

      const ignorable = res.data.ignorable;
      if (ignorable.length === 0) {
        toast(SUJET_A_LA_CORBEILLE, { description: titre, action: annuler });
        return;
      }
      const plural = ignorable.length > 1;
      toast.success(SUJET_A_LA_CORBEILLE, {
        description: `Souhaitez-vous aussi ignorer ${plural ? "ces conversations" : "la conversation"} ?`,
        duration: 10000,
        action: {
          label: plural ? "Ignorer les fils" : "Ignorer le fil",
          onClick: () => {
            startTransition(async () => {
              const results = await Promise.all(
                ignorable.map((c) => ignoreConversationAction(c.id)),
              );
              const failed = results.find((r) => !r.ok);
              if (failed && !failed.ok) {
                toast.error(failed.message);
                return;
              }
              toast.success(
                plural ? "Conversations ignorées" : "Conversation ignorée",
              );
              router.refresh();
            });
          },
        },
      });
    });
  }

  return { terminer, jeter, pending };
}
