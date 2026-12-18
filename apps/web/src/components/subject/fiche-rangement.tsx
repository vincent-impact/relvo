"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import {
  RangerDansSheet,
  type DossierChoix,
} from "@/components/memoire/ranger-dans-sheet";
import { puceAjouterClasses } from "@/components/shared/ligne-ajouter";
import { Folder } from "@/components/shared/picto";
import { folderVisual } from "@/lib/folders";
import { type RangementDeFiche, nomDuRangement } from "@/lib/sujet-fiche";
import { cn } from "@/lib/utils";
import { updateSubjectAction } from "@/server/actions/subjects";

// OÙ LE SUJET EST RANGÉ, EN TÊTE DE SA FICHE (M40.1, planches `F-Taches`,
// `F-A-Terminer`) — une pastille en verre : la tuile à la couleur de son
// activité avec l'icône de son dossier, « Activité › Dossier ». Sans dossier,
// une invitation en pointillé : « Ranger dans un dossier ». Dans les deux cas
// c'est AUSSI le geste qui le change : un appui ouvre la feuille « Ranger
// dans… ». Le dossier n'est dit qu'une fois sur la fiche.

export type EyebrowFolder = DossierChoix;

export function FicheRangement({
  subjectId,
  folders,
  folderId,
  rangement,
  couleur,
}: {
  subjectId: string;
  folders: EyebrowFolder[];
  folderId: string | null;
  /** Ce que la pastille montre — rien pour un sujet sans dossier. */
  rangement: RangementDeFiche | null;
  /** La couleur de l'activité (du premier niveau, dans l'ancien arbre). */
  couleur: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();
  const folder = folders.find((f) => f.id === folderId) ?? null;
  const Icone = rangement?.icone
    ? folderVisual({ icon: rangement.icone }).icon
    : Folder;

  function setFolder(nextId: string | null) {
    if (nextId === folderId) return;
    const precedent = folderId;
    startTransition(async () => {
      const res = await updateSubjectAction(subjectId, { folderId: nextId });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      router.refresh();
      const nom =
        nextId == null
          ? "sans dossier"
          : `dans ${folders.find((f) => f.id === nextId)?.path ?? "ce dossier"}`;
      toast.success(`Sujet rangé ${nom}`, {
        duration: 8000,
        action: {
          label: "Annuler",
          onClick: () => {
            startTransition(async () => {
              const back = await updateSubjectAction(subjectId, {
                folderId: precedent,
              });
              if (back.ok) {
                toast.success("Remis où il était");
                router.refresh();
              } else toast.error(back.message);
            });
          },
        },
      });
    });
  }

  return (
    <>
      {rangement ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={nomDuRangement(rangement)}
          className="verre flex h-9 max-w-full items-center gap-2 rounded-full pr-2.5 pl-1 text-[13px] font-bold text-encre"
        >
          <span
            aria-hidden
            className="grid size-[26px] flex-none place-items-center rounded-[9px] text-white"
            style={{ background: couleur }}
          >
            <Icone className="size-[15px]" />
          </span>
          {rangement.activite ? (
            <>
              <span className="max-w-[9.5rem] min-w-0 truncate font-semibold text-secondaire">
                {rangement.activite}
              </span>
              <ChevronRight
                aria-hidden
                className="size-3.5 flex-none"
                strokeWidth={2.6}
              />
            </>
          ) : null}
          <span className="min-w-0 truncate">{rangement.dossier}</span>
          <ChevronDown
            aria-hidden
            className="size-3.5 flex-none"
            strokeWidth={2.6}
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(puceAjouterClasses, "h-9 text-relvo-texte")}
        >
          <Plus aria-hidden className="size-4 flex-none" strokeWidth={2.4} />
          Ranger dans un dossier
        </button>
      )}

      <RangerDansSheet
        open={open}
        onOpenChange={setOpen}
        sousTitre={`Ce sujet · aujourd’hui ${folder ? `dans ${folder.path}` : "sans dossier"}`}
        dossiers={folders}
        actuel={folderId}
        racine="grisee"
        sansDossier
        onChoix={setFolder}
      />
    </>
  );
}
