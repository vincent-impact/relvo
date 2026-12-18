"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  annulerDeliaisonAction,
  delierConversationAction,
} from "@/server/actions/subject-conversations";

// DÉLIER une conversation d'un sujet — le même geste, pris par l'un ou l'autre
// bout : la fiche d'un sujet RETIRE une conversation (M40.8), la page d'une
// conversation se DÉLIE d'un sujet (M42.7). Ses messages sortent du sujet,
// rien n'est effacé, et le bandeau remet tout en place (`domain/affectation`).
// Ce qui en sortait avec une tâche à faire ne reste pas sans sujet : un sujet
// s'ouvre pour lui, et le bandeau le dit.

export function useDeliaison() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function delier(c: {
    subjectId: string;
    conversationId: string;
    /** Ce que le bandeau annonce : « Conversation retirée du sujet ». */
    mot: string;
    /** Ce qu'on vient de séparer, vu d'ici : le nom de la conversation, ou du sujet. */
    nom: string;
  }) {
    startTransition(async () => {
      const res = await delierConversationAction({
        subjectId: c.subjectId,
        conversationId: c.conversationId,
      });
      if (!res.ok) {
        toast.error(res.message);
        router.refresh();
        return;
      }
      const d = res.data;
      router.refresh();
      toast(c.mot, {
        description: d.sujetCree
          ? `${c.nom} — un sujet s'ouvre pour ce qui en sort`
          : c.nom,
        duration: 8000,
        action: {
          label: "Annuler",
          onClick: () => {
            void annulerDeliaisonAction({
              subjectId: d.subjectId,
              conversationId: d.conversationId,
              messageIds: d.messageIds,
              taskIds: d.taskIds,
              sujetCreeId: d.sujetCree?.id ?? null,
              actualiteReprise: d.actualiteReprise,
              lien: d.lien,
            }).then((r) => {
              if (r.ok) router.refresh();
              else toast.error(r.message);
            });
          },
        },
      });
    });
  }

  return { delier, pending };
}
