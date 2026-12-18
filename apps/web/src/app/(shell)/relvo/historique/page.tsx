import Link from "next/link";
import { listerEchanges } from "@relvo/db";
import { MobileFrame } from "@/components/layout/mobile-frame";
import { EchangeEntete } from "@/components/relvo-chat/echange-entete";
import { ListeDEchanges } from "@/components/relvo-chat/ligne-d-echange";
import {
  LigneAjouterContenu,
  ligneAjouterClasses,
} from "@/components/shared/ligne-ajouter";
import { historiqueFondu } from "@/lib/relvo-portail";
import { getTenantDb } from "@/server/auth-context";
import { echangesDeRelvo, historiqueDeRelvo } from "@/server/echanges-relvo";

// L'HISTORIQUE (M43.3, M43.4, planche `R-Historique`, 05 §11.4) : TOUT échange,
// avec ce qui en est sorti — ceux du dirigeant, tenus côté serveur, et ceux de
// Relvo une fois terminés (une lecture finie, des questions répondues), les
// plus récents d'abord. Un appui en rouvre un pour le relire. En première
// ligne, « Nouvel échange ». Rien ne s'y efface à la main : il reste tant que
// le compte existe.
//
// « Échange » et non « conversation » : une Conversation est le fil avec un
// interlocuteur externe. Garder le même mot pour les deux ferait dire « ouvre
// la conversation avec Karim » et « reprends ma conversation d'hier » pour
// deux choses sans rapport.

export default async function RelvoHistoryPage() {
  const db = await getTenantDb();
  const [aSoi, deRelvo, vivants] = await Promise.all([
    listerEchanges(db, { limit: 200 }),
    historiqueDeRelvo(db),
    echangesDeRelvo(db),
  ]);
  // Un échange de Relvo qui se montre encore au portail n'est pas passé.
  const enTete = new Set(vivants.echanges.map((e) => e.cle));
  const echanges = historiqueFondu(
    aSoi,
    deRelvo.termines.filter((e) => !enTete.has(e.cle)),
    new Date(),
    { retour: "historique" },
  );

  return (
    <MobileFrame>
      <EchangeEntete retour="/relvo" titre="Historique" />
      <main className="entre-ecran min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-8">
        <Link href="/relvo?nouveau=1" className={ligneAjouterClasses}>
          <LigneAjouterContenu>Nouvel échange</LigneAjouterContenu>
        </Link>
        {echanges.length === 0 ? (
          <p className="mt-6 px-1 text-[14px] leading-5 text-secondaire">
            Vos échanges avec Relvo se retrouveront ici, avec ce qui en est
            sorti.
          </p>
        ) : (
          <ListeDEchanges echanges={echanges} className="mt-5" />
        )}
      </main>
    </MobileFrame>
  );
}
