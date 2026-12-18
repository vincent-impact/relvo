"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { GestesProposes } from "@/components/subject/fiche-propose";
import {
  SubjectPickerDialog,
  type SubjectPickerOption,
} from "@/components/messages/subject-picker-dialog";
import {
  annulerFusionAction,
  ecarterProcheAction,
  fusionnerSujetsAction,
  listSubjectOptionsAction,
} from "@/server/actions/subjects";

// DEUX SUJETS PROCHES, ET LEUR FUSION (M32.13, M32.14).
//
// Quand Relvo a trouvé un lien faible entre ce sujet et un autre, la fiche le
// dit dans une carte — « Sujet proche » — qui nomme l'autre sujet et l'ouvre,
// avec deux gestes : « Fusionner », et « Ce n'est pas lié », qui retire la
// carte. Rien dans les listes, aucune notification.
//
// Fusionner fait passer les messages, les tâches et les pièces du plus récent
// dans le plus ancien, qui garde son titre et son dossier ; un toast annule.
// « Fusionner avec un autre sujet », dans le menu de la fiche, fusionne deux
// sujets que Relvo n'a pas rapprochés. Relvo ne fusionne jamais seul.

function useFusion(subjectId: string) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function fusionner(autreId: string, apres?: () => void) {
    startTransition(async () => {
      const res = await fusionnerSujetsAction({ subjectId, autreId });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      apres?.();
      const { garde, absorbe, eventId } = res.data;
      // La fiche ouverte est peut-être celle qui vient de disparaître.
      router.replace(`/sujets/${garde.id}`);
      router.refresh();
      toast.success(`« ${absorbe.title} » a rejoint « ${garde.title} »`, {
        duration: 10_000,
        action: {
          label: "Annuler",
          onClick: () => {
            void annulerFusionAction(eventId).then((r) => {
              if (r.ok) {
                toast.success("Fusion annulée");
                router.refresh();
              } else toast.error(r.message);
            });
          },
        },
      });
    });
  }
  return { fusionner, pending };
}

export function SujetProche({
  subjectId,
  proche,
}: {
  subjectId: string;
  proche: { id: string; title: string };
}) {
  const router = useRouter();
  const { fusionner, pending } = useFusion(subjectId);
  const [ecarte, startTransition] = useTransition();

  function ecarter() {
    startTransition(async () => {
      const res = await ecarterProcheAction(subjectId);
      if (res.ok) router.refresh();
      else toast.error(res.message);
    });
  }

  return (
    <section
      aria-label="Sujet proche"
      className="verre rounded-(--rayon-ligne) px-3.5 py-3"
    >
      <p className="text-[12px] leading-[18px] font-extrabold text-relvo-texte">
        Sujet proche
      </p>
      <p className="text-[14px] leading-[21px] text-encre">
        Ce sujet ressemble à «{" "}
        {/* Son intitulé l'ouvre : on regarde l'autre avant de fusionner. */}
        <Link
          href={`/sujets/${proche.id}?from=${encodeURIComponent(`/sujets/${subjectId}`)}`}
          className="font-bold text-relvo-texte"
        >
          {proche.title}
        </Link>{" "}
        ».
      </p>
      <GestesProposes
        pending={pending || ecarte}
        oui={{ mot: "Fusionner", faire: () => fusionner(proche.id) }}
        non={{ mot: "Ce n’est pas lié", faire: ecarter }}
      />
    </section>
  );
}

/**
 * « Fusionner avec un autre sujet » — depuis le menu de la fiche : choisir
 * l'autre. La liste des sujets ne se charge qu'à l'ouverture.
 */
export function ChoisirPourFusionner({
  subjectId,
  open,
  onOpenChange,
}: {
  subjectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { fusionner, pending } = useFusion(subjectId);
  const [options, setOptions] = useState<SubjectPickerOption[] | null>(null);

  useEffect(() => {
    if (!open || options !== null) return;
    let vivant = true;
    void listSubjectOptionsAction().then((res) => {
      if (vivant && res.ok)
        setOptions(res.data.filter((s) => s.id !== subjectId));
    });
    return () => {
      vivant = false;
    };
  }, [open, options, subjectId]);

  return (
    <SubjectPickerDialog
      open={open}
      onOpenChange={onOpenChange}
      titre="Fusionner avec…"
      subjects={options ?? []}
      pending={pending}
      onSelect={(autreId) => fusionner(autreId, () => onOpenChange(false))}
    />
  );
}
