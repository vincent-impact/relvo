"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { BellTrait } from "@/components/shared/picto";
import { Button } from "@/components/ui/button";
import { carteDesNotifications } from "@/lib/assistant";
import { MOTS_D_INSTALLER as MOTS } from "@/lib/parcours-installer";
import {
  activerPushAppareil,
  type EtatPush,
  etatPushAppareil,
} from "@/lib/push-appareil";

// « JE VOUS PRÉVIENS ? » (M46.8, planche `B-Installer-4`) — les notifications
// se demandent ici, à la fin du parcours, sur un geste : jamais au chargement.
// L'abonnement est celui de CET appareil ; il se règle ensuite dans Assistant
// (`parametres/carte-notifications.tsx`, la même mécanique —
// `lib/push-appareil.ts`). Quand ce téléphone ne peut pas s'abonner, la carte
// dit pourquoi, avec les mots de l'Assistant.

export function Prevenir({ clePublique }: { clePublique: string | null }) {
  const [etat, setEtat] = useState<EtatPush | null>(null);
  const [decline, setDecline] = useState(false);
  const [enCours, demander] = useTransition();

  useEffect(() => {
    let vivant = true;
    etatPushAppareil(clePublique).then((e) => {
      if (vivant) setEtat(e);
    });
    return () => {
      vivant = false;
    };
  }, [clePublique]);

  // Tant qu'on ne sait pas où en est l'appareil, rien ne se propose.
  if (!etat) return null;

  const aDemander = etat.kind === "pret" && !etat.actif && !decline;

  function prevenir() {
    if (!clePublique) return;
    demander(async () => {
      const r = await activerPushAppareil(clePublique);
      if (r.ok) setEtat({ kind: "pret", actif: true });
      else if (r.raison === "refuse") setEtat({ kind: "refuse" });
      else if (r.raison === "erreur") toast.error(MOTS.prevenir.erreur);
    });
  }

  return (
    <section
      aria-label="Notifications"
      className="verre flex items-start gap-3 rounded-(--rayon-ligne) p-3.5"
    >
      <span className="grid size-10 flex-none place-items-center rounded-(--rayon-champ) bg-relvo-voile text-relvo">
        <BellTrait className="size-[22px]" />
      </span>
      <div className="min-w-0 flex-1">
        {aDemander ? (
          <>
            <p className="text-[15px] leading-5 font-extrabold">
              {MOTS.prevenir.titre}
            </p>
            <p className="mt-0.5 text-[13px] leading-[19px] text-secondaire">
              {MOTS.prevenir.texte}
            </p>
            <div className="mt-2.5 flex items-center gap-1">
              <Button
                type="button"
                size="sm"
                className="text-[15px]"
                disabled={enCours}
                onClick={prevenir}
              >
                {MOTS.prevenir.oui}
              </Button>
              <Button
                type="button"
                variant="link"
                size="sm"
                className="text-[15px] font-extrabold"
                disabled={enCours}
                onClick={() => setDecline(true)}
              >
                {MOTS.prevenir.non}
              </Button>
            </div>
          </>
        ) : (
          <p className="py-2.5 text-[13.5px] leading-[19px] text-secondaire">
            {etat.kind === "pret"
              ? etat.actif
                ? MOTS.prevenir.active
                : MOTS.prevenir.plusTard
              : carteDesNotifications(etat).mot}
          </p>
        )}
      </div>
    </section>
  );
}
