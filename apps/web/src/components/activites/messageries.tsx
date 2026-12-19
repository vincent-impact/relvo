"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import { CorpsDeLigne } from "@/components/parametres/ligne";
import { TeteDeFeuille } from "@/components/shared/feuille-de-menu";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { ChatTrait, EnvelopeTrait } from "@/components/shared/picto";
import {
  type BoiteDeFiche,
  direDeLaBoite,
  direDeWhatsApp,
  MOT_DES_MESSAGERIES,
  PLUS_DE_PLACE,
  RELIER_UNE_BOITE,
} from "@/lib/construction";
import { relierUneBoiteAction } from "@/server/actions/activites";

// LES MESSAGERIES D'UNE ACTIVITÉ (M45.3, planche `A-Fiche-Messageries`) — ce
// que faisait la page Canaux, depuis l'activité : une ligne de verre par boîte
// e-mail qui la sert, puis WhatsApp — unique, donc montré sur chaque fiche —,
// et « Relier une boîte e-mail » à la suite. Ce qui arrive par une boîte d'ici
// est rangé dans cette activité ; une boîte partagée le dit (« sert aussi à… »).

/** Une boîte de la fiche : ce qu'il faut pour la nommer et la décrire. */
export type BoiteMontree = BoiteDeFiche & { id: string };

const LIGNE =
  "verre flex min-h-[60px] w-full items-center gap-3 rounded-(--rayon-ligne) px-3 py-2 text-left";

export function Messageries({
  activityId,
  boites,
  whatsapp,
  peutRelierUneBoite,
  maintenant,
}: {
  activityId: string;
  boites: readonly BoiteMontree[];
  whatsapp: BoiteMontree | null;
  peutRelierUneBoite: boolean;
  /** L'instant de la lecture : les dates se disent par rapport à lui. */
  maintenant: Date;
}) {
  const [feuille, setFeuille] = useState(false);
  const dW = whatsapp ? direDeWhatsApp(whatsapp, activityId, maintenant) : null;
  return (
    <>
      <p className="px-1 pb-1.5 text-[13px] leading-[19px] text-secondaire">
        {MOT_DES_MESSAGERIES}
      </p>
      <ul className="flex flex-col gap-1.5">
        {boites.map((b) => {
          const d = direDeLaBoite(b, activityId, maintenant);
          return (
            <li key={b.id} className={LIGNE}>
              <CorpsDeLigne
                serree
                icone={<EnvelopeTrait className="size-[22px]" />}
                label={b.courte}
                dire={d.dire}
                alerte={d.alerte}
              />
            </li>
          );
        })}
        {whatsapp && dW ? (
          <li className={LIGNE}>
            <CorpsDeLigne
              serree
              icone={<ChatTrait className="size-[22px]" />}
              label="WhatsApp"
              dire={dW.dire}
              alerte={dW.alerte}
            />
          </li>
        ) : null}
      </ul>
      {peutRelierUneBoite ? (
        <LigneAjouter className="mt-3" onClick={() => setFeuille(true)}>
          {RELIER_UNE_BOITE.geste}
        </LigneAjouter>
      ) : (
        <p className="mt-3 px-1 text-[13px] leading-[19px] text-secondaire">
          {PLUS_DE_PLACE}
        </p>
      )}
      <RelierUneBoite
        open={feuille}
        onOpenChange={setFeuille}
        activityId={activityId}
      />
    </>
  );
}

/**
 * La feuille qui précède Google : ce que Relvo lira, ce que Google demandera.
 * La boîte reliée d'ici sert l'activité de la fiche.
 */
export function RelierUneBoite({
  open,
  onOpenChange,
  activityId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activityId: string;
}) {
  const [enCours, depart] = useTransition();
  function relier() {
    depart(async () => {
      const r = await relierUneBoiteAction(activityId);
      if (r.ok) {
        window.location.href = r.data.url;
        return;
      }
      onOpenChange(false);
      toast.error(r.message);
    });
  }
  return (
    <Sheet open={open} onOpenChange={(o) => !enCours && onOpenChange(o)}>
      <SheetContent side="bottom" showCloseButton={false}>
        <SheetDescription className="sr-only">
          {RELIER_UNE_BOITE.detail}
        </SheetDescription>
        <div className="flex flex-col gap-3.5">
          <TeteDeFeuille titre={RELIER_UNE_BOITE.titre} />
          <p className="text-[15px] leading-[22px] text-encre-feuille">
            {RELIER_UNE_BOITE.phrase}
          </p>
          <p className="text-[13px] leading-[19px] text-secondaire">
            {RELIER_UNE_BOITE.detail}
          </p>
          <Button disabled={enCours} onClick={relier}>
            <EnvelopeTrait className="size-5" />
            {enCours ? "Ouverture…" : RELIER_UNE_BOITE.bouton}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
