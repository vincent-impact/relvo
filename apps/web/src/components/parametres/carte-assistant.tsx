"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CarteDeReglage } from "@/components/parametres/carte";
import { Switch } from "@/components/ui/switch";
import { motDeLAssistant } from "@/lib/assistant";
import { setAssistantEnabledAction } from "@/server/actions/preferences";

// L'ASSISTANT (M44.3, planches `M-Assistant`, `M-Assistant-Limites`) — un
// interrupteur, et la phrase qui change avec lui : coupé, les messages
// arrivent quand même et l'on trie à la main. La carte dit le nouvel état ;
// seul un échec demande un message de plus.

export function CarteAssistant({
  assistantEnabled,
}: {
  assistantEnabled: boolean;
}) {
  const [actif, setActif] = useState(assistantEnabled);
  const [pending, startTransition] = useTransition();

  function basculer(next: boolean) {
    const avant = actif;
    setActif(next);
    startTransition(async () => {
      const result = await setAssistantEnabledAction(next);
      if (!result.ok) {
        setActif(avant);
        toast.error("Le réglage n’a pas pu être enregistré.");
      }
    });
  }

  return (
    <CarteDeReglage
      titre="Assistant Relvo"
      mot={motDeLAssistant(actif)}
      reglage={
        <Switch
          checked={actif}
          disabled={pending}
          onCheckedChange={basculer}
          aria-label="Assistant Relvo"
        />
      }
    />
  );
}
