"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { FeuilleDeConfirmation } from "@/components/shared/feuille-de-confirmation";
import { TeteDeFeuille } from "@/components/shared/feuille-de-menu";
import { useAjout } from "@/components/shared/bouton-ajouter";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { PencilSimpleTrait } from "@/components/shared/picto";
import {
  type InstructionData,
  instructionAEcrire,
  texteDInstruction,
} from "@/lib/instructions";
import {
  createNoteAction,
  deleteNoteAction,
  setNoteActiveAction,
  updateNoteAction,
} from "@/server/actions/knowledge";

// DES INSTRUCTIONS (M43.7, planche `R-Instructions`) — ce que Relvo doit savoir
// ou faire. Une ligne de verre par instruction : ce qu'elle dit, et le crayon
// qui l'ouvre. Sur leur page, on en ajoute une par le « + » de l'en-tête
// (`ajoutEnEntete`) ; sur la fiche d'une activité (M45.3, planche
// `A-Fiche-Instructions`), l'ajout suit la liste, comme dans ses deux autres
// onglets (`ajoutEnFin`). Une
// instruction est une phrase : la feuille n'a qu'un champ. Elle s'y désactive
// — Relvo ne l'applique plus, elle reste écrite — et s'y supprime, confirmé.
// Seul le dirigeant les écrit ici (invariant 20) : rien n'y porte le signe de
// Relvo.

/**
 * Où une instruction se range : là où elle vaut — une activité, un dossier de
 * l'ancien arbre, ou NULLE PART : elle vaut alors partout (M43.7).
 */
export type DomicileDInstruction =
  | { folderId: string }
  | { activityId: string }
  | "partout";

export function Instructions({
  domicile,
  instructions,
  intro,
  ajoutEnFin = false,
  ajoutEnEntete = false,
}: {
  domicile: DomicileDInstruction;
  instructions: InstructionData[];
  /** La phrase qui dit ce que ces instructions sont. */
  intro: string;
  /** « Ajouter une instruction » après la liste, et non en première ligne. */
  ajoutEnFin?: boolean;
  /** L'ajout est le « + » de l'en-tête de la page : aucune ligne ici. */
  ajoutEnEntete?: boolean;
}) {
  // Ce que la feuille montre : rien, une instruction neuve, ou celle qu'on modifie.
  const [ouverte, setOuverte] = useState<InstructionData | "neuve" | null>(
    null,
  );
  useAjout(() => setOuverte("neuve"), ajoutEnEntete);
  const ajouter = ajoutEnEntete ? null : (
    <LigneAjouter className="mt-3" onClick={() => setOuverte("neuve")}>
      Ajouter une instruction
    </LigneAjouter>
  );
  return (
    <>
      <p className="px-1 text-[13px] leading-[19px] text-secondaire">{intro}</p>
      {ajoutEnFin ? null : ajouter}
      {instructions.length > 0 ? (
        <ul
          className={
            ajoutEnFin || ajoutEnEntete
              ? "mt-3 flex flex-col gap-1.5"
              : "mt-6 flex flex-col gap-1.5"
          }
        >
          {instructions.map((n) => (
            <li
              key={n.id}
              className="verre flex items-center gap-1.5 rounded-(--rayon-ligne) py-2.5 pr-1.5 pl-3.5"
            >
              <span className="min-w-0 flex-1">
                <span
                  className={
                    n.active
                      ? "line-clamp-4 text-[15px] leading-[21px] break-words whitespace-pre-line text-encre"
                      : "line-clamp-4 text-[15px] leading-[21px] break-words whitespace-pre-line text-secondaire"
                  }
                >
                  {texteDInstruction(n)}
                </span>
                {!n.active ? (
                  <span className="mt-1 inline-flex h-[22px] items-center rounded-full bg-fond-puce px-[9px] text-[11.5px] font-extrabold text-secondaire">
                    Désactivée
                  </span>
                ) : null}
              </span>
              <button
                type="button"
                onClick={() => setOuverte(n)}
                aria-label="Modifier cette instruction"
                className="grid size-11 flex-none place-items-center rounded-full text-secondaire active:bg-encre/5"
              >
                <PencilSimpleTrait className="size-[18px]" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {ajoutEnFin ? ajouter : null}
      {ouverte ? (
        <FeuilleDInstruction
          // Une feuille par instruction : son champ repart de ce qu'elle dit.
          key={ouverte === "neuve" ? "neuve" : ouverte.id}
          domicile={domicile}
          instruction={ouverte === "neuve" ? null : ouverte}
          fermer={() => setOuverte(null)}
        />
      ) : null}
    </>
  );
}

function FeuilleDInstruction({
  domicile,
  instruction,
  fermer,
}: {
  domicile: DomicileDInstruction;
  /** Celle qu'on modifie, ou null : on en écrit une. */
  instruction: InstructionData | null;
  fermer: () => void;
}) {
  const router = useRouter();
  const [texte, setTexte] = useState(
    instruction ? texteDInstruction(instruction) : "",
  );
  const [active, setActive] = useState(instruction?.active ?? true);
  const [confirme, setConfirme] = useState(false);
  const [pending, startTransition] = useTransition();

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    const ecrit = instructionAEcrire(texte, instruction ?? undefined);
    if (!ecrit) return;
    startTransition(async () => {
      const res = instruction
        ? await updateNoteAction(instruction.id, ecrit)
        : await createNoteAction({
            ...(domicile === "partout" ? {} : domicile),
            ...ecrit,
          });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      if (instruction && active !== instruction.active) {
        const etat = await setNoteActiveAction(instruction.id, active);
        if (!etat.ok) {
          toast.error(etat.message);
          return;
        }
      }
      toast(instruction ? "Instruction modifiée" : "Instruction ajoutée");
      fermer();
      router.refresh();
    });
  }

  function supprimer() {
    if (!instruction) return;
    startTransition(async () => {
      const res = await deleteNoteAction(instruction.id);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      toast("Instruction supprimée");
      fermer();
      router.refresh();
    });
  }

  return (
    <>
      <Sheet open onOpenChange={(o) => (o ? null : fermer())}>
        <SheetContent side="bottom" showCloseButton={false}>
          <SheetDescription className="sr-only">
            Écrivez ce que Relvo doit savoir ou faire, puis enregistrez.
          </SheetDescription>
          <form onSubmit={enregistrer} className="flex flex-col gap-3.5">
            <TeteDeFeuille
              titre={
                instruction ? "Modifier l’instruction" : "Nouvelle instruction"
              }
            />
            {/* Pas de mise au point d'office : dans une feuille du bas, le
                clavier d'un téléphone la recouvrirait en s'ouvrant. */}
            <textarea
              value={texte}
              onChange={(e) => setTexte(e.target.value)}
              rows={4}
              maxLength={20000}
              placeholder="Je tutoie mes fournisseurs et je vouvoie mes clients."
              aria-label="L’instruction"
              className="max-h-[40dvh] min-h-28 resize-none rounded-(--rayon-bloc) border-2 border-relvo bg-white px-3.5 py-3 text-[16px] leading-[22px] text-encre-feuille outline-none placeholder:text-contour"
            />
            {instruction ? (
              <label className="flex min-h-12 items-center justify-between gap-3 rounded-(--rayon-bloc) bg-fond-puce px-3.5 py-2">
                <span className="text-[15px] leading-5 font-bold text-encre-feuille">
                  {active ? "Relvo l’applique" : "Désactivée"}
                </span>
                <Switch
                  checked={active}
                  onCheckedChange={setActive}
                  disabled={pending}
                />
              </label>
            ) : null}
            <Button
              type="submit"
              disabled={pending || !texte.trim()}
              className="font-extrabold"
            >
              Enregistrer
            </Button>
            {instruction ? (
              <button
                type="button"
                onClick={() => setConfirme(true)}
                disabled={pending}
                className="mx-auto flex h-11 items-center px-3 text-[15px] font-bold text-urgent-texte disabled:opacity-50"
              >
                Supprimer cette instruction
              </button>
            ) : null}
          </form>
        </SheetContent>
      </Sheet>
      <FeuilleDeConfirmation
        open={confirme}
        onOpenChange={setConfirme}
        question="Supprimer cette instruction ?"
        phrase="Relvo ne l’appliquera plus. Ce qu’il a déjà fait ne change pas."
        confirmer="Supprimer"
        garder="Garder"
        ton="efface"
        enCours={pending}
        onConfirmer={() => {
          setConfirme(false);
          supprimer();
        }}
      />
    </>
  );
}
