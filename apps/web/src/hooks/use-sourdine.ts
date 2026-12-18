"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import {
  ignoreConversationAction,
  reactivateConversationAction,
} from "@/server/actions/conversations";
import { phraseDuRetour } from "@/lib/trou";

// IGNORER UNE CONVERSATION, OU LA RÉACTIVER — se fait de deux endroits : le
// balayage de sa ligne (page Conversations, M41.6) et sa page (son menu, le
// bouton « Réactiver » d'une ignorée, M42.8, M42.9). Le geste et ce qui le suit
// sont les mêmes des deux côtés, donc écrits ici une fois : l'action, puis le
// BANDEAU, qui nomme la conversation et annule.
//
// Annuler « Ignorer » est une réactivation, annuler « Réactiver » ignore de
// nouveau. Quand la relecture d'une conversation réactivée n'a pas tout
// retrouvé (M25.10), le bandeau le dit et n'offre pas d'annuler.
//
// Celui qui appelle dit ce qui lui est propre : ce que le geste retire de
// l'écran aussitôt (`parti`), ce qui l'y remet (`revenu`), et ce qui suit un
// changement abouti (`apres` — relire la page).

type Suites = {
  /** Aussitôt le geste parti : la ligne quitte la liste. */
  parti?: () => void;
  /** Le geste a échoué, ou il est annulé : elle y revient. */
  revenu?: () => void;
  /** L'état a changé pour de bon. */
  apres?: () => void;
};

type Resultat = { ok: true } | { ok: false; message: string };

export function useSourdine(
  conversationId: string,
  titre: string,
  { parti, revenu, apres }: Suites = {},
) {
  const [pending, startTransition] = useTransition();

  /** Le bandeau du geste : ce qui vient d'arriver, à qui, et de quoi le défaire. */
  function annoncer(
    quoi: string,
    detail: string,
    defaire: () => Promise<Resultat>,
  ) {
    toast(quoi, {
      description: detail,
      duration: 8000,
      action: {
        label: "Annuler",
        onClick: () => {
          revenu?.();
          void defaire().then((r) => {
            if (r.ok) return apres?.();
            // Le retour n'a pas abouti : la ligne repart, et on le dit.
            parti?.();
            toast.error(r.message);
          });
        },
      },
    });
  }

  function ignorer() {
    parti?.();
    startTransition(async () => {
      const res = await ignoreConversationAction(conversationId);
      if (!res.ok) {
        revenu?.();
        toast.error(res.message);
        return;
      }
      apres?.();
      annoncer("Conversation ignorée", titre, () =>
        reactivateConversationAction(conversationId),
      );
    });
  }

  function reactiver() {
    parti?.();
    startTransition(async () => {
      const res = await reactivateConversationAction(conversationId);
      if (!res.ok) {
        revenu?.();
        toast.error(res.message);
        return;
      }
      apres?.();
      // Relvo vient de relire ce qu'elle n'avait pas importé, et dit ce qu'il
      // a retrouvé (M25.10) — ou ce qui manque encore.
      const retour = res.data.retour;
      if (retour && !retour.complet) {
        toast.error(`Conversation réactivée. ${phraseDuRetour(retour)}`);
        return;
      }
      annoncer(
        "Conversation réactivée",
        retour ? `${titre} — ${phraseDuRetour(retour)}` : titre,
        () => ignoreConversationAction(conversationId),
      );
    });
  }

  return { ignorer, reactiver, pending };
}
