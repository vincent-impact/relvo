"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { PencilSimple } from "@/components/shared/picto";
import { updateSubjectAction } from "@/server/actions/subjects";

// LE TEXTE D'UN SUJET, SUR SA FICHE (M40.2, planches `F-Taches`, `F-Texte`) —
// un seul : ce que Relvo en dit, dans une carte en verre signée « Relvo ». Le
// crayon ouvre la feuille « Ce que Relvo en dit » : ce que l'utilisateur y
// écrit REMPLACE le texte de Relvo sur ce sujet, et la carte le signe alors
// « Votre texte ». Le vider rend la parole à Relvo.
//
// La règle — lequel des deux se montre — vit dans le domaine (`texteDuSujet`) :
// la page la lit et passe ici ce qu'il y a à montrer.

export function FicheTexte({
  subjectId,
  texte,
  de,
  texteDeRelvo,
}: {
  subjectId: string;
  /** Le texte à montrer, ou rien : un sujet créé à la main n'en a pas encore. */
  texte: string | null;
  /** Qui l'a écrit. */
  de: "utilisateur" | "relvo" | null;
  /** Ce que Relvo en dit, même remplacé : ce qui reviendra si l'on vide le sien. */
  texteDeRelvo: string | null;
}) {
  const router = useRouter();
  const [ouverte, setOuverte] = useState(false);
  const [valeur, setValeur] = useState("");
  const [pending, startTransition] = useTransition();

  // On repart du texte MONTRÉ : corriger celui de Relvo, c'est le reprendre.
  function ouvrir() {
    setValeur(texte ?? "");
    setOuverte(true);
  }

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    const saisi = valeur.trim();
    // Rien n'a changé — ou l'on a rendu tel quel le texte de Relvo.
    if (saisi === (texte ?? "")) {
      setOuverte(false);
      return;
    }
    startTransition(async () => {
      const res = await updateSubjectAction(subjectId, {
        description: saisi || null,
      });
      if (res.ok) {
        toast(
          saisi
            ? "Texte enregistré"
            : texteDeRelvo
              ? "Le texte de Relvo est revenu"
              : "Texte retiré",
        );
        setOuverte(false);
        router.refresh();
      } else toast.error(res.message);
    });
  }

  return (
    <>
      {texte ? (
        <section
          aria-label={
            de === "relvo" ? "Ce que Relvo en dit" : "Votre texte sur ce sujet"
          }
          className="verre rounded-(--rayon-ligne) pt-2 pr-2 pb-3 pl-3.5"
        >
          <div className="flex h-8 items-center justify-between">
            <span className="text-[12px] font-extrabold text-relvo-texte">
              {de === "relvo" ? "Relvo" : "Votre texte"}
            </span>
            <button
              type="button"
              onClick={ouvrir}
              aria-label="Modifier ce texte"
              className="grid h-8 w-10 place-items-center text-secondaire active:text-encre"
            >
              <PencilSimple className="size-[17px]" />
            </button>
          </div>
          <p className="pr-1.5 text-[14px] leading-[21px] whitespace-pre-wrap text-encre">
            {texte}
          </p>
        </section>
      ) : (
        <LigneAjouter onClick={ouvrir}>Décrire ce sujet</LigneAjouter>
      )}

      {ouverte ? (
        <Sheet open onOpenChange={setOuverte}>
          <SheetContent side="bottom" showCloseButton={false}>
            <SheetDescription className="sr-only">
              Écrivez votre texte, puis enregistrez.
            </SheetDescription>
            <form onSubmit={enregistrer} className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <SheetTitle className="text-[20px] leading-[26px] font-extrabold text-encre-feuille">
                  {texteDeRelvo ? "Ce que Relvo en dit" : "Décrire ce sujet"}
                </SheetTitle>
                <SheetClose
                  type="button"
                  aria-label="Fermer"
                  className="grid size-11 flex-none place-items-center rounded-full bg-fond-puce text-encre-feuille"
                >
                  <X className="size-5" strokeWidth={2.4} />
                </SheetClose>
              </div>

              {/* Pas de mise au point d'office : dans une feuille du bas, le
                  clavier d'un téléphone la recouvrirait en s'ouvrant. */}
              <textarea
                value={valeur}
                onChange={(e) => setValeur(e.target.value)}
                aria-label="Résumé du sujet"
                placeholder="De quoi s'agit-il ?"
                maxLength={5000}
                className="h-[132px] resize-none rounded-(--rayon-bloc) border-2 border-relvo bg-white px-3.5 py-3 text-[15px] leading-[22px] text-encre-feuille outline-none placeholder:text-contour"
              />
              {texteDeRelvo ? (
                <p className="-mt-1.5 text-[12px] leading-[18px] text-discret">
                  Votre texte remplace celui de Relvo sur ce sujet.
                </p>
              ) : null}

              <Button
                type="submit"
                disabled={pending}
                className="font-extrabold"
              >
                Enregistrer
              </Button>
            </form>
          </SheetContent>
        </Sheet>
      ) : null}
    </>
  );
}
