"use client";

import Link from "next/link";
import { useOptimistic, useState } from "react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import {
  type BoiteMontree,
  CarteDEtat,
  InterrupteursDActivites,
  useGestesDeBoite,
} from "@/components/activites/feuille-de-boite";
import { FeuilleDeConfirmation } from "@/components/shared/feuille-de-confirmation";
import { TeteDeFeuille } from "@/components/shared/feuille-de-menu";
import { ChatTrait } from "@/components/shared/picto";
import {
  etatDeWhatsApp,
  FEUILLE_DE_WHATSAPP,
  relierWhatsAppANouveauDepuis,
  RETRAIT_DE_WHATSAPP,
} from "@/lib/construction";
import { MOTS_DU_PASSAGE } from "@/lib/parcours-whatsapp";
import { brancherWhatsAppAction } from "@/server/actions/activites";

// WHATSAPP (M45.6, planche `A-WhatsApp`) — un seul par compte, donc montré sur
// chaque fiche, avec UN INTERRUPTEUR PAR ACTIVITÉ : sur sa ligne, celui de
// l'activité qu'on regarde ; dans sa feuille, tous. Un interrupteur agit tout
// de suite — pas de bouton « Enregistrer » : branché, WhatsApp range dans
// l'activité ; débranché, il n'y range plus rien, et ce qui y est reste.
//
// La feuille dit son état (« Connecté », son numéro, son dernier message), ce
// qu'il sert, et en pied « Retirer WhatsApp », confirmé comme une boîte.

/**
 * Ce que WhatsApp sert, tenu à jour sans attendre le serveur : l'interrupteur
 * bouge sous le doigt, la page se relit derrière. Un refus le dit, et la
 * relecture remet l'interrupteur où il était.
 */
export function useBranchements(whatsapp: BoiteMontree | null) {
  const [allumees, basculerVite] = useOptimistic(
    whatsapp?.activites.map((a) => a.id) ?? [],
    (avant: string[], geste: { id: string; sert: boolean }) =>
      geste.sert
        ? [...avant.filter((id) => id !== geste.id), geste.id]
        : avant.filter((id) => id !== geste.id),
  );
  return {
    allumees: new Set(allumees) as ReadonlySet<string>,
    async brancher(id: string, sert: boolean) {
      if (!whatsapp) return;
      basculerVite({ id, sert });
      const r = await brancherWhatsAppAction(whatsapp.id, id, sert);
      if (!r.ok) toast.error(r.message);
    },
  };
}

export function FeuilleWhatsApp({
  activityId,
  whatsapp,
  activites,
  allumees,
  onBrancher,
  maintenant,
  open,
  onOpenChange,
}: {
  /** La fiche d'où l'on regarde : une reconnexion y ramène. */
  activityId: string;
  whatsapp: BoiteMontree;
  /** Toutes les activités du compte, dans leur ordre. */
  activites: readonly { id: string; name: string; color: string }[];
  /** Celles qu'il sert, à l'instant — l'état que la ligne partage. */
  allumees: ReadonlySet<string>;
  onBrancher: (id: string, sert: boolean) => void;
  maintenant: Date;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [retrait, setRetrait] = useState(false);
  const { enCours, reconnecter, retirer } = useGestesDeBoite(activityId);
  const etat = etatDeWhatsApp(whatsapp, maintenant);
  return (
    <>
      <Sheet open={open} onOpenChange={(o) => !enCours && onOpenChange(o)}>
        <SheetContent side="bottom" showCloseButton={false}>
          <SheetDescription className="sr-only">
            L’état de WhatsApp, un interrupteur par activité qu’il sert, et de
            quoi le retirer.
          </SheetDescription>
          <div className="flex flex-col gap-3.5">
            <TeteDeFeuille titre={FEUILLE_DE_WHATSAPP.titre} />
            <CarteDEtat etat={etat} />
            {/* Bloqué par WhatsApp, ou service interrompu : aucun geste ne le
                rétablit, la carte dit d'attendre (M51.10). */}
            {etat.aReconnecter ? (
              <Button
                disabled={enCours}
                onClick={() => reconnecter(whatsapp.id)}
              >
                <ChatTrait className="size-5" />
                {enCours ? "Ouverture…" : FEUILLE_DE_WHATSAPP.reconnecter}
              </Button>
            ) : whatsapp.aPasserAuRelais && etat.ton === "ok" ? (
              // Relvo a proposé de le relier à nouveau (M51.15) : le même
              // bloc que pour une boîte à relier avec Google.
              <>
                <div className="rounded-(--rayon-bloc) border-[1.5px] border-relvo-filet bg-relvo-voile px-3.5 py-3">
                  <p className="text-[15px] leading-[21px] font-extrabold text-encre-feuille">
                    {MOTS_DU_PASSAGE.aRelier}
                  </p>
                  <p className="mt-0.5 text-[13px] leading-[18px] text-encre-feuille">
                    {MOTS_DU_PASSAGE.feuille.phrase}
                  </p>
                </div>
                {/* Un lien vers un parcours ne se précharge pas : l'ouvrir le note. */}
                <Link
                  href={relierWhatsAppANouveauDepuis(activityId, whatsapp.id)}
                  prefetch={false}
                  className={buttonVariants()}
                >
                  <ChatTrait className="size-5" />
                  {MOTS_DU_PASSAGE.feuille.geste}
                </Link>
              </>
            ) : null}
            <div className="flex flex-col gap-2">
              <p className="text-[12px] leading-4 font-bold text-secondaire">
                {FEUILLE_DE_WHATSAPP.sertA}
              </p>
              <InterrupteursDActivites
                activites={activites}
                allumees={allumees}
                onBasculer={onBrancher}
              />
            </div>
            <p className="-mt-1 text-[13px] leading-[19px] text-secondaire">
              {FEUILLE_DE_WHATSAPP.regle}
            </p>
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                setRetrait(true);
              }}
              className="h-11 self-center px-4 text-[14px] font-bold text-urgent"
            >
              {FEUILLE_DE_WHATSAPP.retirer}
            </button>
          </div>
        </SheetContent>
      </Sheet>
      <FeuilleDeConfirmation
        open={retrait}
        onOpenChange={(o) => !enCours && setRetrait(o)}
        question={RETRAIT_DE_WHATSAPP.question}
        phrase={RETRAIT_DE_WHATSAPP.phrase}
        confirmer={RETRAIT_DE_WHATSAPP.confirmer}
        garder={RETRAIT_DE_WHATSAPP.garder}
        ton="efface"
        enCours={enCours}
        enCoursMot={RETRAIT_DE_WHATSAPP.enCours}
        attente={RETRAIT_DE_WHATSAPP.attente}
        onConfirmer={() =>
          retirer(whatsapp.id, RETRAIT_DE_WHATSAPP.fait, () =>
            setRetrait(false),
          )
        }
      />
    </>
  );
}
