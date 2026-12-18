"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { setSubjectPriorityAction } from "@/server/actions/subjects";
import { cn } from "@/lib/utils";

// « URGENT », SUR LA FICHE (M40.1, planche `F-Taches`) — un bouton qui
// s'enfonce : cerné tant que le sujet ne presse pas, plein et rouge quand il
// presse. Sur la ligne du sujet, la même urgence est une étiquette ; ici elle
// se pose et se retire.

export function FicheUrgent({
  subjectId,
  urgent,
}: {
  subjectId: string;
  urgent: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [montre, setMontre] = useOptimistic(urgent);

  function basculer() {
    const suivant = !montre;
    startTransition(async () => {
      setMontre(suivant);
      const res = await setSubjectPriorityAction(
        subjectId,
        suivant ? "urgent" : "normal",
      );
      if (res.ok) router.refresh();
      else toast.error(res.message);
    });
  }

  return (
    <button
      type="button"
      aria-pressed={montre}
      onClick={basculer}
      className={cn(
        // 44 px de frappe par le pseudo-élément, sans grossir le dessin.
        "relative flex h-7 flex-none items-center rounded-full px-[11px] text-[12px] font-extrabold before:absolute before:-inset-x-1 before:-inset-y-2 before:content-['']",
        montre
          ? "bg-urgent text-white"
          : "text-secondaire shadow-[inset_0_0_0_1.5px_var(--contour-doux)]",
      )}
    >
      Urgent
    </button>
  );
}
