"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { BlocDateHeure } from "@/components/subject/tache-date-heure";
import {
  BOUTON_ROND,
  ChoixDuSujet,
  PASTILLE,
  PASTILLE_VIDE,
  RangeeDeSujet,
  nomDeLaRangee,
} from "@/components/subject/tache-sujet";
import {
  createTaskAction,
  preparerNouvelleTacheAction,
} from "@/server/actions/tasks";
import { couleurActivite } from "@/lib/activites";
import {
  type ActiviteDeTache,
  type SujetDeTache,
  activiteDeLaNouvelleTache,
} from "@/lib/tache-nouvelle";
import { cn } from "@/lib/utils";

// « NOUVELLE TÂCHE » (M38.4, planche `V-Tache-Feuille-Nouvelle`) — la feuille
// du bas qui pose une tâche à la main : en tête, le sujet où l'ajouter (une
// tâche peut n'en avoir aucun) ; l'intitulé ; L'ACTIVITÉ, une pastille par
// activité, une seule choisie ; la date et l'heure, comme sur la feuille d'une
// tâche ; « Ajouter la tâche ».
//
// L'activité se propose (`lib/tache-nouvelle.ts`) : la dernière utilisée est
// pré-choisie ; un sujet choisi impose la sienne ; un compte à une seule
// activité ne voit pas la rangée. La feuille d'une tâche qui existe est
// `task-sheet.tsx`.

export function NouvelleTache({
  open,
  onOpenChange,
  initial = {},
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: {
    /** Le jour proposé (« AAAA-MM-JJ ») : celui de la liste d'où l'on ajoute. */
    date?: string | null;
    /** Le sujet d'où l'on ajoute, s'il y en a un. */
    subjectId?: string | null;
  };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(initial.date ?? "");
  const [time, setTime] = useState("");
  const [edition, setEdition] = useState(false);
  const [sujet, setSujet] = useState<SujetDeTache | null>(null);
  const [picking, setPicking] = useState(false);
  // Ce que le compte propose : ses activités, la dernière utilisée.
  const [activites, setActivites] = useState<ActiviteDeTache[]>([]);
  const [derniere, setDerniere] = useState<string | null>(null);
  const [choisie, setChoisie] = useState<string | null>(null);
  // Ouverte depuis un sujet, la feuille attend de le connaître pour créer.
  const [prete, setPrete] = useState(!initial.subjectId);

  // La feuille est montée à la demande : elle se prépare une fois, en s'ouvrant.
  const depuisLeSujet = initial.subjectId ?? null;
  useEffect(() => {
    let vivant = true;
    void preparerNouvelleTacheAction(depuisLeSujet).then((res) => {
      if (!vivant) return;
      if (res.ok) {
        setActivites(res.data.activites);
        setDerniere(res.data.derniere);
        if (res.data.sujet) setSujet(res.data.sujet);
      }
      setPrete(true);
    });
    return () => {
      vivant = false;
    };
  }, [depuisLeSujet]);

  const choix = activiteDeLaNouvelleTache({
    activites,
    derniere,
    choisie,
    sujet,
  });

  function ajouter(e: React.FormEvent) {
    e.preventDefault();
    const intitule = title.trim();
    if (!intitule || !prete) return;
    startTransition(async () => {
      const res = await createTaskAction({
        title: intitule,
        sourceActor: "user",
        subjectId: sujet?.id ?? null,
        // Avec un sujet, la tâche a son activité : on ne la donne pas.
        activityId: sujet ? null : choix.activityId,
        startDate: date ? new Date(`${date}T00:00:00.000Z`) : null,
        startTime: date && time ? new Date(`${date}T${time}:00.000Z`) : null,
      });
      if (res.ok) {
        toast.success("Tâche ajoutée");
        onOpenChange(false);
        router.refresh();
      } else toast.error(res.message);
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="overflow-y-auto"
      >
        <SheetTitle className="sr-only">Nouvelle tâche</SheetTitle>
        <SheetDescription className="sr-only">
          Donnez un intitulé, puis ajoutez la tâche.
        </SheetDescription>
        <form onSubmit={ajouter} className="flex flex-col gap-3.5">
          {/* EN TÊTE : le sujet où l'ajouter, la croix. */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPicking((p) => !p)}
              aria-expanded={picking}
              aria-label={sujet ? nomDeLaRangee(sujet) : undefined}
              className={sujet ? PASTILLE : PASTILLE_VIDE}
            >
              {sujet ? (
                <RangeeDeSujet sujet={sujet} />
              ) : (
                <>
                  <Plus className="size-4 flex-none" strokeWidth={2.4} />
                  Ajouter à un sujet
                </>
              )}
            </button>
            <SheetClose
              type="button"
              aria-label="Fermer"
              className={BOUTON_ROND}
            >
              <X className="size-5" strokeWidth={2.4} />
            </SheetClose>
          </div>

          {picking ? (
            <ChoixDuSujet
              actuel={sujet}
              onChoisir={(s) => {
                setSujet(s);
                setPicking(false);
              }}
            />
          ) : null}

          {/* L'intitulé. Pas de mise au point d'office : dans une feuille du
              bas, le clavier d'un téléphone la recouvrirait en s'ouvrant. */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="nouvelle-tache-intitule"
              className="text-[12px] leading-[18px] font-extrabold text-discret"
            >
              Nouvelle tâche
            </label>
            <input
              id="nouvelle-tache-intitule"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Intitulé de la tâche"
              maxLength={300}
              enterKeyHint="done"
              className="h-14 rounded-(--rayon-champ) border-2 border-relvo bg-white px-3.5 text-[18px] font-bold text-encre-feuille outline-none placeholder:font-semibold placeholder:text-contour"
            />
          </div>

          {/* L'activité : une pastille par activité, une seule choisie. */}
          {choix.rangee ? (
            <div
              role="radiogroup"
              aria-label="Activité"
              className="flex flex-col gap-1.5"
            >
              <span className="text-[12px] leading-[18px] font-extrabold text-discret">
                Activité
              </span>
              <div className="-mx-5 flex [scrollbar-width:none] gap-[5px] overflow-x-auto px-5 [&::-webkit-scrollbar]:hidden">
                {activites.map((a) => {
                  const couleur = couleurActivite(a.color) ?? "var(--contour)";
                  const prise = a.id === choix.activityId;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      role="radio"
                      aria-checked={prise}
                      disabled={choix.figee && !prise}
                      onClick={() => setChoisie(a.id)}
                      className={cn(
                        "flex h-10 flex-none items-center gap-1.5 rounded-full border-2 pr-2.5 pl-2 text-[13px] text-encre-feuille disabled:opacity-45",
                        prise
                          ? "font-extrabold"
                          : "border-[1.5px] border-contour-clair bg-white font-bold",
                      )}
                      style={
                        prise
                          ? {
                              borderColor: couleur,
                              background: `color-mix(in srgb, ${couleur} 12%, transparent)`,
                            }
                          : undefined
                      }
                    >
                      <span
                        aria-hidden
                        className="size-2.5 rounded-full"
                        style={{ background: couleur }}
                      />
                      {a.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <BlocDateHeure
            date={date}
            time={time}
            onChange={(d, t) => {
              setDate(d);
              setTime(d ? t : "");
            }}
            onEdition={setEdition}
          />

          {edition ? null : (
            <Button
              type="submit"
              disabled={pending || !prete || !title.trim()}
              className="font-extrabold"
            >
              <Plus aria-hidden className="size-5" strokeWidth={2.6} />
              Ajouter la tâche
            </Button>
          )}
        </form>
      </SheetContent>
    </Sheet>
  );
}
