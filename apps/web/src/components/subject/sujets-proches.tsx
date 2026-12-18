"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { ArrowsMerge } from "@/components/shared/picto";
import { toast } from "sonner";
import { BOUTON_D_ENTETE } from "@/components/subject/fiche-entete";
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
import { folderVisual } from "@/lib/folders";

// DEUX SUJETS PROCHES, ET LEUR FUSION (M32.13, M32.14).
//
// Quand Relvo a trouvé un lien faible entre ce sujet et un autre, la fiche le
// dit en une ligne — « Proche de » — qui ouvre l'autre sujet, avec deux
// gestes : « Fusionner », et « Ce n'est pas lié », qui retire la ligne. Rien
// dans les listes, aucune notification.
//
// Fusionner fait passer les messages, les tâches et les pièces du plus récent
// dans le plus ancien, qui garde son titre et son dossier ; un toast annule.
// « Fusionner avec… », dans le ciel de la fiche, fusionne deux sujets que
// Relvo n'a pas rapprochés. Relvo ne fusionne jamais seul.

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

export function ProcheDe({
  subjectId,
  proche,
}: {
  subjectId: string;
  proche: {
    id: string;
    title: string;
    folderSlug: string | null;
    folderColor: string | null;
  };
}) {
  const router = useRouter();
  const { fusionner, pending } = useFusion(subjectId);
  const [, startTransition] = useTransition();
  const couleur = folderVisual({
    slug: proche.folderSlug,
    color: proche.folderColor,
  }).color;

  function ecarter() {
    startTransition(async () => {
      const res = await ecarterProcheAction(subjectId);
      if (res.ok) router.refresh();
      else toast.error(res.message);
    });
  }

  return (
    <section className="rounded-(--rayon-carte) border border-(--filet) bg-relvo-pale px-3.5 py-3">
      <div className="domaine text-gris">Proche de</div>
      <Link
        href={`/sujets/${proche.id}?from=${encodeURIComponent(`/sujets/${subjectId}`)}`}
        className="mt-1.5 flex items-center gap-2"
      >
        <span className="inline-flex min-w-0 items-center gap-1.5 rounded-(--rayon-pilule) bg-white px-2.5 py-1 text-[13.5px] font-medium text-noir">
          <i
            aria-hidden
            className="size-2 flex-none rounded-full"
            style={{ background: couleur }}
          />
          <span className="truncate">{proche.title}</span>
        </span>
        <span className="ml-auto inline-flex flex-none items-center text-[13px] font-medium text-relvo">
          Ouvrir
          <ChevronRight className="size-4" strokeWidth={2.2} />
        </span>
      </Link>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => fusionner(proche.id)}
          className="pressable h-10 flex-1 rounded-(--rayon-pilule) bg-relvo text-[13.5px] font-medium text-white disabled:opacity-50"
        >
          Fusionner
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={ecarter}
          className="pressable h-10 flex-1 rounded-(--rayon-pilule) border border-relvo bg-white text-[13.5px] font-medium text-relvo disabled:opacity-50"
        >
          Ce n’est pas lié
        </button>
      </div>
    </section>
  );
}

/** « Fusionner avec… » — dans le ciel de la fiche : choisir l'autre sujet. */
export function FusionnerAvec({ subjectId }: { subjectId: string }) {
  const { fusionner, pending } = useFusion(subjectId);
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<SubjectPickerOption[] | null>(null);

  function ouvrir() {
    setOpen(true);
    if (options === null) {
      void listSubjectOptionsAction().then((res) => {
        if (res.ok) setOptions(res.data.filter((s) => s.id !== subjectId));
      });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={ouvrir}
        aria-label="Fusionner avec un autre sujet"
        title="Fusionner avec…"
        className={BOUTON_D_ENTETE}
      >
        <ArrowsMerge className="size-5" />
      </button>
      <SubjectPickerDialog
        open={open}
        onOpenChange={setOpen}
        titre="Fusionner avec…"
        subjects={options ?? []}
        pending={pending}
        onSelect={(autreId) => fusionner(autreId, () => setOpen(false))}
      />
    </>
  );
}
