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
import { updateContactAction } from "@/server/actions/contacts";

// LA NOTE DU DIRIGEANT, EN PIED DE LA FICHE D'UN CONTACT (M44.7, planche
// `M-Contact`) — la sienne, à côté de celle de Relvo, jamais à sa place : ce
// que Relvo sait du contact reste dans sa carte, signé. Tant qu'il n'y en a
// pas, « Ajouter une note » en pointillé, la ligne d'ajout de toutes les
// pages ; écrite, elle est une carte en verre signée « Votre note », que le
// crayon rouvre. La vider la retire.

const NOTE_MAX = 2000;

export function FicheNote({
  contactId,
  note,
}: {
  contactId: string;
  note: string | null;
}) {
  const router = useRouter();
  const [ouverte, setOuverte] = useState(false);
  const [valeur, setValeur] = useState("");
  const [pending, startTransition] = useTransition();

  function ouvrir() {
    setValeur(note ?? "");
    setOuverte(true);
  }

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    const saisi = valeur.trim();
    if (saisi === (note ?? "")) {
      setOuverte(false);
      return;
    }
    startTransition(async () => {
      const res = await updateContactAction(contactId, {
        notes: saisi || null,
      });
      if (res.ok) {
        toast(saisi ? "Note enregistrée" : "Note retirée");
        setOuverte(false);
        router.refresh();
      } else toast.error(res.message);
    });
  }

  return (
    <>
      {note ? (
        <section
          aria-label="Votre note sur ce contact"
          className="verre rounded-(--rayon-ligne) pt-2 pr-2 pb-3 pl-3.5"
        >
          <div className="flex h-8 items-center justify-between">
            <span className="text-[12px] font-extrabold text-relvo-texte">
              Votre note
            </span>
            <button
              type="button"
              onClick={ouvrir}
              aria-label="Modifier votre note"
              className="grid h-8 w-10 place-items-center text-secondaire active:text-encre"
            >
              <PencilSimple className="size-[17px]" />
            </button>
          </div>
          <p className="pr-1.5 text-[14px] leading-[21px] whitespace-pre-wrap text-encre">
            {note}
          </p>
        </section>
      ) : (
        <LigneAjouter onClick={ouvrir}>Ajouter une note</LigneAjouter>
      )}

      {ouverte ? (
        <Sheet open onOpenChange={setOuverte}>
          <SheetContent side="bottom" showCloseButton={false}>
            <SheetDescription className="sr-only">
              Écrivez votre note, puis enregistrez.
            </SheetDescription>
            <form onSubmit={enregistrer} className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <SheetTitle className="text-[20px] leading-[26px] font-extrabold text-encre-feuille">
                  Votre note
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
                aria-label="Votre note sur ce contact"
                placeholder="Ce que vous voulez retenir de ce contact."
                maxLength={NOTE_MAX}
                className="h-[132px] resize-none rounded-(--rayon-bloc) border-2 border-relvo bg-white px-3.5 py-3 text-[16px] leading-[22px] text-encre-feuille outline-none placeholder:text-contour"
              />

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
