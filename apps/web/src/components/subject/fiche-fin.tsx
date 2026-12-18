"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle, Trash } from "@/components/shared/picto";
import {
  closeSubjectAction,
  reopenSubjectAction,
  validateSubjectAction,
} from "@/server/actions/subjects";
import type { FinDeFiche } from "@/lib/sujet-fiche";

// LA FIN D'UN SUJET, EN TÊTE DE SA FICHE (M40.5, planches `F-Termine`,
// `F-Corbeille`) — une ligne en verre : ce qui lui est arrivé (« Terminé le
// 12 déc. », « À la corbeille. Effacé dans 28 jours. ») et le seul geste qui
// reste à faire ici, le remettre en cours. Le bandeau annule : le sujet
// retourne d'où il vient. La règle est dans `lib/sujet-fiche.ts`.

export function FicheFin({
  subjectId,
  titre,
  fin,
}: {
  subjectId: string;
  titre: string;
  fin: FinDeFiche;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const Icone = fin.etat === "termine" ? CheckCircle : Trash;

  function remettre() {
    startTransition(async () => {
      const res = await reopenSubjectAction(subjectId);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      router.refresh();
      toast("Sujet remis en cours", {
        description: titre,
        action: {
          label: "Annuler",
          onClick: () => {
            startTransition(async () => {
              const retour = await (fin.etat === "corbeille"
                ? closeSubjectAction(subjectId)
                : validateSubjectAction(subjectId));
              if (retour.ok) router.refresh();
              else toast.error(retour.message);
            });
          },
        },
      });
    });
  }

  return (
    <section className="verre flex items-center gap-2.5 rounded-(--rayon-ligne) py-2.5 pr-2.5 pl-3.5">
      <Icone aria-hidden className="size-5 flex-none text-secondaire" />
      <p className="min-w-0 flex-1 text-[14px] leading-5 font-bold text-encre">
        {fin.phrase}
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={remettre}
        className="h-10 flex-none rounded-full px-3.5 text-[13px] font-extrabold text-relvo-texte shadow-[inset_0_0_0_1.5px_var(--relvo)] disabled:opacity-50"
      >
        Remettre en cours
      </button>
    </section>
  );
}
