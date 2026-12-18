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
import { RangerLeSujet } from "@/components/subject/ranger-le-sujet";
import {
  type RangementDeFiche,
  nomDuRangement,
  sujetRange,
} from "@/lib/sujet-fiche";
import type { ActiviteDeSujets } from "@/lib/sujets";
import { cn } from "@/lib/utils";
import { updateSubjectAction } from "@/server/actions/subjects";

// OÙ LE SUJET EST RANGÉ, EN TÊTE DE SA FICHE (M40.1, planches `F-Taches`,
// `F-A-Terminer`) — une pastille en verre : la tuile à la couleur de son
// activité avec l'icône de son dossier, « Activité › Dossier ». Sans dossier,
// une invitation en pointillé : « Ranger dans un dossier ». Dans les deux cas
// c'est AUSSI le geste qui le change : un appui ouvre la feuille « Ranger
// dans… » (`ranger-le-sujet`), limitée aux dossiers de son activité. Le
// dossier n'est dit qu'une fois sur la fiche.

export type EyebrowFolder = DossierChoix;

export function FicheRangement({
  subjectId,
  folders,
  folderId,
  activites,
  activiteId,
  rangement,
  couleur,
}: {
  subjectId: string;
  /** L'arbre des dossiers — pour un compte qui n'a pas d'activité. */
  folders: EyebrowFolder[];
  folderId: string | null;
  /** Les activités du compte et leurs dossiers ; celle du sujet. */
  activites: readonly ActiviteDeSujets[];
  activiteId: string | null;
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

  // Un compte passé aux activités range dans SON activité (M40.7) ; un compte
  // qui ne l'est pas garde l'arbre de ses dossiers.
  const activite = activites.find((a) => a.id === activiteId) ?? null;

  /** Range, puis le dit dans un bandeau qui remet le sujet où il était. */
  function ranger(
    ou: { activityId?: string; folderId: string | null },
    phrase: string,
  ) {
    if (
      ou.folderId === folderId &&
      (ou.activityId === undefined || ou.activityId === activiteId)
    )
      return;
    const avant = { activityId: activiteId, folderId };
    startTransition(async () => {
      const res = await updateSubjectAction(subjectId, ou);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      router.refresh();
      toast(phrase, {
        duration: 8000,
        action: {
          label: "Annuler",
          onClick: () => {
            startTransition(async () => {
              // Le dossier d'avant ramène son activité avec lui ; sans
              // dossier, c'est l'activité qu'on rend.
              const back = await updateSubjectAction(
                subjectId,
                avant.folderId
                  ? { folderId: avant.folderId }
                  : {
                      folderId: null,
                      ...(avant.activityId
                        ? { activityId: avant.activityId }
                        : {}),
                    },
              );
              if (back.ok) {
                toast("Remis où il était");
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

      {activite ? (
        <RangerLeSujet
          open={open}
          onOpenChange={setOpen}
          activites={activites}
          activiteId={activite.id}
          folderId={folderId}
          onRanger={(ou) => {
            const vers = activites.find((a) => a.id === ou.activityId);
            ranger(
              ou,
              sujetRange({
                activite: vers?.name ?? activite.name,
                dossier:
                  vers?.dossiers.find((d) => d.id === ou.folderId)?.name ??
                  null,
                autreActivite: ou.activityId !== activite.id,
              }),
            );
          }}
        />
      ) : (
        <RangerDansSheet
          open={open}
          onOpenChange={setOpen}
          sousTitre={`Ce sujet · aujourd’hui ${folder ? `dans ${folder.path}` : "sans dossier"}`}
          dossiers={folders}
          actuel={folderId}
          racine="grisee"
          sansDossier
          onChoix={(nextId) =>
            ranger(
              { folderId: nextId },
              nextId == null
                ? "Sujet sans dossier"
                : `Sujet rangé dans ${folders.find((f) => f.id === nextId)?.path ?? "ce dossier"}`,
            )
          }
        />
      )}
    </>
  );
}
