"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChampsDeContact } from "@/components/contacts/contact-champs";
import { ECRAN_RETOUR } from "@/components/layout/ecran-transition";
import { FeuilleDeConfirmation } from "@/components/shared/feuille-de-confirmation";
import { Button } from "@/components/ui/button";
import { CONTACTS, ficheDuContact } from "@/lib/contact-fiche";
import {
  activitesAEnregistrer,
  coutDeSupprimer,
  ficheAEnregistrer,
  type RefusDeSaisie,
  refusDeSaisie,
  roleAEnregistrer,
  type SaisieDeContact,
} from "@/lib/contact-saisie";
import type { ActiviteDeContact } from "@/lib/contacts";
import {
  deleteContactAction,
  enregistrerContactAction,
} from "@/server/actions/contacts";

// MODIFIER UN CONTACT (M44.8, planche `M-Contact-Modifier`) — l'écran que le
// crayon de la fiche pousse : ses champs, « Enregistrer », et dessous, à
// l'écart et en rouge, « Supprimer le contact » — le seul endroit où il se
// supprime, toujours confirmé. Enregistrer ramène à la fiche ; une fiche que
// Relvo avait créée en sort vérifiée.

export function ModifierLeContact({
  contactId,
  nom,
  initiale,
  activites,
}: {
  contactId: string;
  /** Son nom, tel que la fiche le dit : la confirmation le nomme. */
  nom: string;
  /** La fiche telle qu'elle est enregistrée. */
  initiale: SaisieDeContact;
  activites: ActiviteDeContact[];
}) {
  const router = useRouter();
  const [saisie, setSaisie] = useState(initiale);
  const [refus, setRefus] = useState<RefusDeSaisie | null>(null);
  const [supprimer, setSupprimer] = useState(false);
  const [pending, startTransition] = useTransition();
  const cout = coutDeSupprimer(nom);

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    const refuse = refusDeSaisie(saisie);
    setRefus(refuse);
    if (refuse) return;
    startTransition(async () => {
      const res = await enregistrerContactAction(
        contactId,
        {
          ...ficheAEnregistrer(saisie),
          role: roleAEnregistrer(saisie, initiale),
        },
        activitesAEnregistrer(saisie, initiale),
      );
      if (res.ok) {
        toast("Contact enregistré");
        router.push(ficheDuContact(contactId), {
          transitionTypes: [ECRAN_RETOUR],
        });
      } else toast.error(res.message);
    });
  }

  function confirmer() {
    startTransition(async () => {
      const res = await deleteContactAction(contactId);
      if (res.ok) {
        toast("Contact supprimé");
        router.push(CONTACTS, { transitionTypes: [ECRAN_RETOUR] });
      } else {
        setSupprimer(false);
        toast.error(res.message);
      }
    });
  }

  return (
    <>
      <form
        onSubmit={enregistrer}
        noValidate
        className="flex flex-col gap-3.5 px-4 pt-3.5"
      >
        <ChampsDeContact
          saisie={saisie}
          onChange={(suite) => {
            setSaisie(suite);
            // Un refus s'efface dès qu'on reprend la saisie.
            if (refus) setRefus(null);
          }}
          refus={refus}
          activites={activites}
          avecRole
          plusieurs
        />

        <div className="flex flex-col gap-1 pt-4">
          <Button type="submit" disabled={pending} className="font-extrabold">
            Enregistrer
          </Button>
          <button
            type="button"
            disabled={pending}
            onClick={() => setSupprimer(true)}
            className="h-11 self-center px-4 text-[14px] font-bold text-urgent disabled:opacity-50"
          >
            Supprimer le contact
          </button>
        </div>
      </form>

      {supprimer ? (
        <FeuilleDeConfirmation
          open
          onOpenChange={setSupprimer}
          question={cout.question}
          phrase={cout.phrase}
          confirmer={cout.confirmer}
          garder={cout.garder}
          ton="efface"
          enCours={pending}
          onConfirmer={confirmer}
        />
      ) : null}
    </>
  );
}
