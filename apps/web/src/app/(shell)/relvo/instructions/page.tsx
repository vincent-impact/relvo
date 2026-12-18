import type { Metadata } from "next";
import { listerInstructionsPartout } from "@relvo/db";
import { MobileFrame } from "@/components/layout/mobile-frame";
import { EchangeEntete } from "@/components/relvo-chat/echange-entete";
import { Instructions } from "@/components/shared/instructions";
import { introDesInstructions } from "@/lib/instructions";
import { getTenantDb, requireAccount } from "@/server/auth-context";

export const metadata: Metadata = { title: "Vos instructions — Relvo" };

// LES INSTRUCTIONS QUI VALENT PARTOUT (M28.1, M43.7, planche `R-Instructions`)
// — ce que Relvo doit savoir ou faire, quelle que soit l'activité. Elles se
// donnent à l'assistant, donc elles s'écrivent chez lui : c'est un écran
// poussé depuis le portail, à côté de l'historique. Elles n'ont NI DOSSIER NI
// ACTIVITÉ (invariant 42) — c'est ce qui les fait valoir partout ; tant qu'un
// compte a encore l'arbre de ses dossiers, celles de « Général » se lisent ici
// avec elles (`listerInstructionsPartout`). Seul le dirigeant les écrit
// (invariant 20) : pas de signe de Relvo ici.

export default async function RelvoInstructionsPage() {
  await requireAccount();
  const db = await getTenantDb();
  const [notes, activites] = await Promise.all([
    listerInstructionsPartout(db),
    db.activity.count(),
  ]);

  return (
    <MobileFrame>
      <EchangeEntete retour="/relvo" titre="Vos instructions" />
      <main className="entre-ecran min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-8">
        <Instructions
          domicile="partout"
          intro={introDesInstructions(activites > 0)}
          instructions={notes.map((n) => ({
            id: n.id,
            name: n.name,
            content: n.content,
            active: n.absorptionStatus === "read",
          }))}
        />
      </main>
    </MobileFrame>
  );
}
