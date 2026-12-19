import type { Metadata } from "next";
import { EnteteDEcran } from "@/components/layout/entete-d-ecran";
import { Screen } from "@/components/layout/screen";
import { CarteAssistant } from "@/components/parametres/carte-assistant";
import { CarteEspace } from "@/components/parametres/carte-espace";
import { CarteNotifications } from "@/components/parametres/carte-notifications";
import { pourcentDuQuota } from "@/lib/medias";
import { PARAMETRES } from "@/lib/parametres";
import { requireAccount } from "@/server/auth-context";
import { espaceDuCompte } from "@/server/depot";
import { clePubliquePush } from "@/server/push/envoyer";

export const metadata: Metadata = { title: "Assistant — Relvo" };

// Assistant — un écran poussé depuis Paramètres (M44.3, planches `M-Assistant`,
// `M-Assistant-Limites`) : trois cartes, un réglage chacune. Ce que Relvo fait
// de lui-même sur le compte — l'interrupteur de l'assistant — ; ce qu'il peut
// faire sur ce téléphone — les notifications (M12.7, M12.9), un abonnement par
// appareil — ; et l'ESPACE (M25.7), la part du quota de stockage, lue de la
// même mesure que la garde. Les mots sont dans `lib/assistant.ts`.

export default async function AssistantPage() {
  const account = await requireAccount();
  const espace = await espaceDuCompte(account.id);
  return (
    <Screen>
      <EnteteDEcran retour={PARAMETRES} titre="Assistant" />
      <div className="flex flex-col gap-2.5 px-4 pt-4">
        <CarteAssistant assistantEnabled={account.assistantEnabled} />
        <CarteNotifications clePublique={clePubliquePush()} />
        <CarteEspace
          espace={{
            pourcent: pourcentDuQuota(espace.part),
            plein: espace.plein,
          }}
        />
      </div>
    </Screen>
  );
}
