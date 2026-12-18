"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { CARTE_DE_CHOIX, LigneDeChoix } from "@/components/shared/choix";
import { Folder } from "@/components/shared/picto";
import { couleurActivite } from "@/lib/activites";
import { folderVisual } from "@/lib/folders";
import type { ActiviteDeSujets } from "@/lib/sujets";

// « RANGER DANS… » (M40.7, planche `F-Ranger`) — la feuille qui range un
// sujet. Elle ne montre que SON activité : son nom, son point de couleur, et
// ses dossiers en boutons radio, « Sans dossier » en tête. Un sujet ne se range
// pas dans le dossier d'une autre activité.
//
// « Passer dans une autre activité », en pied, ne range rien : il change
// l'activité REGARDÉE. On y choisit alors un de ses dossiers, ou « Sans
// dossier », et c'est ce choix qui déplace le sujet — une seule écriture, donc
// un seul bandeau pour l'annuler. Le lien n'existe qu'avec plusieurs activités.

export function RangerLeSujet({
  open,
  onOpenChange,
  activites,
  activiteId,
  folderId,
  onRanger,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activites: readonly ActiviteDeSujets[];
  /** L'activité du sujet, et son dossier — rien : il est sans dossier. */
  activiteId: string;
  folderId: string | null;
  onRanger: (ou: { activityId: string; folderId: string | null }) => void;
}) {
  // L'activité regardée, et si l'on est en train d'en choisir une autre.
  const [regardeeId, setRegardeeId] = useState(activiteId);
  const [choixActivite, setChoixActivite] = useState(false);
  const regardee =
    activites.find((a) => a.id === regardeeId) ??
    activites.find((a) => a.id === activiteId) ??
    activites[0];
  if (!regardee) return null;
  const chezLui = regardee.id === activiteId;
  const couleur = couleurActivite(regardee.color) ?? "var(--contour)";

  function fermer(o: boolean) {
    onOpenChange(o);
    if (!o) {
      // Rouverte, elle repart de l'activité du sujet.
      setRegardeeId(activiteId);
      setChoixActivite(false);
    }
  }

  function ranger(dossierId: string | null) {
    onRanger({ activityId: regardee!.id, folderId: dossierId });
    fermer(false);
  }

  return (
    <Sheet open={open} onOpenChange={fermer}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="overflow-y-auto"
      >
        <SheetDescription className="sr-only">
          Choisissez un dossier de cette activité.
        </SheetDescription>
        <div className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="text-[20px] leading-[26px] font-extrabold text-encre-feuille">
              {choixActivite ? "Passer dans…" : "Ranger dans…"}
            </SheetTitle>
            <SheetClose
              type="button"
              aria-label="Fermer"
              className="grid size-11 flex-none place-items-center rounded-full bg-fond-puce text-encre-feuille"
            >
              <X className="size-5" strokeWidth={2.4} />
            </SheetClose>
          </div>

          {choixActivite ? (
            <div
              role="radiogroup"
              aria-label="Activité du sujet"
              className={CARTE_DE_CHOIX}
            >
              {activites.map((a) => (
                <LigneDeChoix
                  key={a.id}
                  haute
                  pris={a.id === regardee.id}
                  onChoisir={() => {
                    setRegardeeId(a.id);
                    setChoixActivite(false);
                  }}
                  tuile={
                    <span
                      className="size-3 rounded-full"
                      style={{
                        background:
                          couleurActivite(a.color) ?? "var(--contour)",
                      }}
                    />
                  }
                >
                  {a.name}
                </LigneDeChoix>
              ))}
            </div>
          ) : (
            <>
              <p className="-mb-1 flex items-center gap-2 text-[13px] font-bold text-discret">
                <span
                  aria-hidden
                  className="size-3 flex-none rounded-full"
                  style={{ background: couleur }}
                />
                <span className="min-w-0 truncate">{regardee.name}</span>
              </p>
              <div
                role="radiogroup"
                aria-label="Dossier du sujet"
                className={CARTE_DE_CHOIX}
              >
                <LigneDeChoix
                  haute
                  pris={chezLui && folderId == null}
                  onChoisir={() => ranger(null)}
                >
                  Sans dossier
                </LigneDeChoix>
                {regardee.dossiers.map((d) => {
                  const Icone = d.icon
                    ? folderVisual({ icon: d.icon }).icon
                    : Folder;
                  return (
                    <LigneDeChoix
                      key={d.id}
                      haute
                      pris={chezLui && d.id === folderId}
                      onChoisir={() => ranger(d.id)}
                      tuile={
                        <span
                          className="grid size-[30px] place-items-center rounded-[9px] text-white"
                          style={{ background: couleur }}
                        >
                          <Icone className="size-4" />
                        </span>
                      }
                    >
                      {d.name}
                    </LigneDeChoix>
                  );
                })}
              </div>
              {activites.length > 1 ? (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  onClick={() => setChoixActivite(true)}
                  className="text-[14px]"
                >
                  Passer dans une autre activité
                </Button>
              ) : null}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
