import { Suspense } from "react";
import { FeedView } from "@/components/feed/feed-view";
import { Screen } from "@/components/layout/screen";
import { BoutonAjouter } from "@/components/shared/bouton-ajouter";
import { PollRefresh } from "@/components/shared/poll-refresh";
import { requireAccountId } from "@/server/auth-context";
import { cachedChannelCount, cachedFilFeed } from "@/server/cached";

// SUJETS, L'ESPACE DE TRAVAIL (M39 ; `ecarts`, « Sujets pour travailler,
// Activités pour construire » ; planches `S-*`, `W-*`). Une seule vue, la
// liste : on y traite, on n'y construit rien. Le titre, puis trois cases
// chiffrées — En cours · Terminés · Corbeille — qui ouvrent chacune sa liste.
//
// PERF : le titre s'affiche aussitôt ; la liste arrive dans un <Suspense>,
// servie depuis le cache serveur en formes plates.

async function FilFeed({ accountId }: { accountId: string }) {
  const [{ ouverts, valides, fermes, activites }, channels] = await Promise.all(
    [cachedFilFeed(accountId), cachedChannelCount(accountId)],
  );

  return (
    <div className="apparait">
      <FeedView
        ouverts={ouverts}
        valides={valides}
        fermes={fermes}
        activites={activites}
        hasChannels={channels > 0}
      />
    </div>
  );
}

// Le squelette fait la taille de ce qu'il remplace : les trois cases, puis
// quelques lignes — un squelette qui ment fait sauter la page.
function SujetsSquelette() {
  return (
    <div aria-hidden className="animate-pulse">
      <div className="grid grid-cols-3 gap-2 px-5 pt-3.5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="verre h-24 rounded-(--rayon-carte)" />
        ))}
      </div>
      <div className="flex flex-col gap-1.5 px-4 pt-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="verre h-[82px] rounded-(--rayon-ligne)" />
        ))}
      </div>
    </div>
  );
}

export default async function FilPage() {
  const accountId = await requireAccountId();

  return (
    <Screen>
      <PollRefresh />
      <header
        className="flex items-center gap-3 px-5"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 22px)" }}
      >
        <h1 className="min-w-0 flex-1 font-heading text-[28px] leading-9 font-extrabold tracking-[-0.02em] text-encre">
          Sujets
        </h1>
        {/* Le « + » de la page : la liste y répond (`useAjout`). */}
        <BoutonAjouter libelle="Ajouter un sujet" />
      </header>

      <Suspense fallback={<SujetsSquelette />}>
        <FilFeed accountId={accountId} />
      </Suspense>
    </Screen>
  );
}
