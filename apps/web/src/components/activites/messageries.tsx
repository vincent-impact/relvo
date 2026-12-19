"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription } from "@/components/ui/sheet";
import {
  type BoiteMontree,
  FeuilleDeBoite,
} from "@/components/activites/feuille-de-boite";
import { Chevron } from "@/components/parametres/icones";
import { CorpsDeLigne } from "@/components/parametres/ligne";
import { TeteDeFeuille } from "@/components/shared/feuille-de-menu";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import {
  ChatTrait,
  EnvelopeTrait,
  WarningCircleTrait,
} from "@/components/shared/picto";
import {
  type DireDUneBoite,
  direDeLaBoite,
  direDeWhatsApp,
  MOT_A_RECONNECTER,
  MOT_DES_MESSAGERIES,
  PLUS_DE_PLACE,
  RELIER_UNE_BOITE,
  SANS_MESSAGERIE,
} from "@/lib/construction";
import { cn } from "@/lib/utils";
import { relierUneBoiteAction } from "@/server/actions/activites";

// LES MESSAGERIES D'UNE ACTIVITÉ (M45.3, planche `A-Fiche-Messageries`) — ce
// que faisait la page Canaux, depuis l'activité : une ligne de verre par boîte
// e-mail qui la sert, puis WhatsApp — unique, donc montré sur chaque fiche —,
// et « Relier une boîte e-mail » à la suite. Ce qui arrive par une boîte d'ici
// est rangé dans cette activité ; une boîte partagée le dit (« sert aussi à… »).
//
// SANS MESSAGERIE (M45.2, planche `A-Fiche-Relier`) : ni boîte ni WhatsApp ne
// sert l'activité. Une carte ambre le dit à la place de la phrase, dans la voix
// de Relvo, avec le geste qui y remédie en bouton plein. Rien n'est bloqué.

// UNE BOÎTE S'OUVRE (M45.4) : sa ligne porte un chevron, et ouvre sa feuille —
// son état, ce qu'elle sert, de quoi la retirer (`feuille-de-boite.tsx`).

//
// UNE BOÎTE À RECONNECTER (M45.5, planche `A-Boite-Alerte`) le dit dans la
// liste : « À reconnecter », seul en ambre et en gras, puis depuis quand elle se
// tait ; le point d'exclamation cerclé remplace le chevron.

const LIGNE =
  "verre flex min-h-[60px] w-full items-center gap-3 rounded-(--rayon-ligne) px-3 py-2 text-left";

/** La phrase d'une ligne — précédée de « À reconnecter » quand la boîte se tait. */
function DireDeLigne({ d }: { d: DireDUneBoite }) {
  if (!d.aReconnecter) return d.dire;
  return (
    <>
      <span className="font-extrabold text-attente-texte">
        {MOT_A_RECONNECTER}
      </span>
      {d.dire ? ` · ${d.dire}` : null}
    </>
  );
}

export function Messageries({
  activityId,
  activites,
  boites,
  whatsapp,
  peutRelierUneBoite,
  maintenant,
}: {
  activityId: string;
  /** Toutes les activités du compte : ce qu'une boîte peut servir. */
  activites: readonly { id: string; name: string; color: string }[];
  boites: readonly BoiteMontree[];
  whatsapp: BoiteMontree | null;
  peutRelierUneBoite: boolean;
  /** L'instant de la lecture : les dates se disent par rapport à lui. */
  maintenant: Date;
}) {
  const [feuille, setFeuille] = useState(false);
  // La boîte qu'on a ouverte reste nommée pendant que sa feuille se ferme.
  const [choisie, setChoisie] = useState<string | null>(null);
  const [ouverte, setOuverte] = useState(false);
  const dW = whatsapp ? direDeWhatsApp(whatsapp, activityId, maintenant) : null;
  // Rien ne la relie : aucune de ces boîtes ne la sert, WhatsApp non plus.
  const aRelier =
    !dW?.sert &&
    !boites.some((b) => b.activites.some((a) => a.id === activityId));
  return (
    <>
      {aRelier ? (
        <div className="mb-3 flex flex-col gap-3 rounded-(--rayon-ligne) border-[1.5px] border-attente/40 bg-attente-fond/50 p-4">
          <div>
            <p className="text-[15px] leading-[21px] font-extrabold text-encre">
              {SANS_MESSAGERIE.titre}
            </p>
            <p className="mt-1 text-[13.5px] leading-[19px] text-encre">
              {SANS_MESSAGERIE.phrase}
            </p>
          </div>
          {peutRelierUneBoite ? (
            <Button onClick={() => setFeuille(true)}>
              <EnvelopeTrait className="size-5" />
              {RELIER_UNE_BOITE.geste}
            </Button>
          ) : (
            <p className="text-[13px] leading-[19px] text-encre">
              {PLUS_DE_PLACE}
            </p>
          )}
        </div>
      ) : (
        <p className="px-1 pb-1.5 text-[13px] leading-[19px] text-secondaire">
          {MOT_DES_MESSAGERIES}
        </p>
      )}
      <ul className="flex flex-col gap-1.5">
        {boites.map((b) => {
          const d = direDeLaBoite(b, activityId, maintenant);
          return (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => {
                  setChoisie(b.id);
                  setOuverte(true);
                }}
                className={cn(LIGNE, "pressable")}
              >
                <CorpsDeLigne
                  serree
                  icone={<EnvelopeTrait className="size-[22px]" />}
                  label={b.courte}
                  dire={<DireDeLigne d={d} />}
                  alerte={d.alerte}
                />
                {/* À reconnecter : le point d'exclamation prend la place du chevron. */}
                {d.aReconnecter ? (
                  <WarningCircleTrait
                    aria-hidden
                    className="size-[22px] flex-none text-attente-texte"
                  />
                ) : (
                  <Chevron />
                )}
              </button>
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
      {/* Sans messagerie, le geste est déjà dans la carte. */}
      {aRelier ? null : peutRelierUneBoite ? (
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
      <FeuilleDeBoite
        activityId={activityId}
        boite={boites.find((b) => b.id === choisie) ?? null}
        activites={activites}
        maintenant={maintenant}
        open={ouverte}
        onOpenChange={setOuverte}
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
