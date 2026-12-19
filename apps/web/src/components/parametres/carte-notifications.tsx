"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { CarteDeReglage } from "@/components/parametres/carte";
import { Switch } from "@/components/ui/switch";
import {
  carteDesNotifications,
  type EtatDesNotifications,
} from "@/lib/assistant";
import {
  activerPushAppareil,
  couperPushAppareil,
  etatPushAppareil,
} from "@/lib/push-appareil";

// LES NOTIFICATIONS DE CE TÉLÉPHONE (M12.7, M12.9 ; M44.3, planches
// `M-Assistant`, `M-Assistant-Limites`). L'abonnement de CET appareil est le
// réglage : activer enregistre le service worker, demande l'autorisation sur
// ce geste — jamais au chargement —, s'abonne et confie l'abonnement au
// serveur, qui répond par une notification de bienvenue. Couper désabonne
// l'appareil. Quand le push n'est pas possible ici, l'interrupteur reste,
// éteint, et la phrase dit pourquoi et quoi faire (`carteDesNotifications`).
// La mécanique vit dans `lib/push-appareil.ts`, partagée avec l'invitation de
// l'échange.

const TITRE = "Notifications sur ce téléphone";

export function CarteNotifications({
  clePublique,
}: {
  /** La clé publique VAPID du déploiement, ou null quand le push n'est pas configuré. */
  clePublique: string | null;
}) {
  const [etat, setEtat] = useState<EtatDesNotifications>({
    kind: "chargement",
  });
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let vivant = true;
    etatPushAppareil(clePublique).then((e) => {
      if (vivant) setEtat(e);
    });
    return () => {
      vivant = false;
    };
  }, [clePublique]);

  function basculer(next: boolean) {
    if (etat.kind !== "pret" || !clePublique) return;
    const avant = etat;
    setEtat({ kind: "pret", actif: next });
    startTransition(async () => {
      try {
        if (next) {
          const r = await activerPushAppareil(clePublique);
          if (!r.ok) {
            if (r.raison === "refuse") setEtat({ kind: "refuse" });
            else {
              setEtat(avant);
              if (r.raison === "erreur")
                toast.error("Le réglage n’a pas pu être enregistré.");
            }
            return;
          }
          toast.success("C’est activé. Une notification de bienvenue arrive.");
        } else {
          await couperPushAppareil();
        }
      } catch (err) {
        console.warn("[push] bascule", err);
        setEtat(avant);
        toast.error("Le réglage n’a pas pu être enregistré.");
      }
    });
  }

  const carte = carteDesNotifications(etat);

  return (
    <CarteDeReglage
      titre={TITRE}
      mot={carte.mot}
      reglage={
        <Switch
          checked={carte.actif}
          disabled={!carte.reglable || pending}
          onCheckedChange={basculer}
          aria-label={TITRE}
        />
      }
    />
  );
}
