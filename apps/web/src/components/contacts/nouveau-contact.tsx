"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { ChampsDeContact } from "@/components/contacts/contact-champs";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  type ContactConnu,
  ficheAEnregistrer,
  nouvelleSaisie,
  type RefusDeSaisie,
  refusDeSaisie,
} from "@/lib/contact-saisie";
import type { ActiviteDeContact } from "@/lib/contacts";
import { ajouterContactAction } from "@/server/actions/contacts";

// « NOUVEAU CONTACT » (M44.8, planche `M-Contact-Nouveau`) — une feuille du
// bas : prénom et nom, l'entreprise, l'activité, une adresse, un numéro, et
// « Ajouter le contact ». Elle s'ouvre depuis l'annuaire, et depuis une
// conversation pour enregistrer quelqu'un qu'on ne connaît pas encore — ce
// qu'on sait de lui est déjà écrit (`connu`). On ne lui demande pas de rôle :
// Relvo le posera, et il se corrige sur la fiche.
//
// Montée à l'ouverture seulement : sa saisie repart de zéro à chaque fois.

export function NouveauContact({
  onOpenChange,
  activites = [],
  connu,
}: {
  onOpenChange: (open: boolean) => void;
  /** Les activités du compte ; sans elles, Relvo posera celle de sa boîte. */
  activites?: ActiviteDeContact[];
  /** Ce qu'on sait déjà de lui. */
  connu?: ContactConnu;
}) {
  const router = useRouter();
  const [saisie, setSaisie] = useState(() => nouvelleSaisie(activites, connu));
  const [refus, setRefus] = useState<RefusDeSaisie | null>(null);
  const [pending, startTransition] = useTransition();

  function ajouter(e: React.FormEvent) {
    e.preventDefault();
    const refuse = refusDeSaisie(saisie);
    setRefus(refuse);
    if (refuse) return;
    startTransition(async () => {
      const res = await ajouterContactAction(
        ficheAEnregistrer(saisie),
        saisie.activites,
      );
      if (res.ok) {
        toast("Contact ajouté");
        onOpenChange(false);
        router.refresh();
      } else toast.error(res.message);
    });
  }

  return (
    <Sheet open onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="overflow-y-auto"
      >
        <SheetDescription className="sr-only">
          Donnez au moins son nom, puis ajoutez le contact.
        </SheetDescription>
        <form onSubmit={ajouter} noValidate className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <SheetTitle className="text-[20px] leading-[26px] font-extrabold text-encre-feuille">
              Nouveau contact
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
          <ChampsDeContact
            saisie={saisie}
            onChange={(suite) => {
              setSaisie(suite);
              if (refus) setRefus(null);
            }}
            refus={refus}
            activites={activites}
          />

          <Button
            type="submit"
            disabled={pending}
            className="mt-1 gap-2 font-extrabold"
          >
            <Plus aria-hidden className="size-5" strokeWidth={2.6} />
            Ajouter le contact
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
