import { Suspense } from "react";
import { PollRefresh } from "@/components/shared/poll-refresh";
import Link from "next/link";
import { Plus } from "lucide-react";
import { FeedView } from "@/components/feed/feed-view";
import { RelvoHeader, SKY_BTN } from "@/components/layout/relvo-header";
import { Screen } from "@/components/layout/screen";
import {
  IndicatorTabsSkeleton,
  RowsSkeleton,
} from "@/components/shared/screen-skeletons";
import { cachedChannelCount, cachedFilFeed } from "@/server/cached";
import { requireAccountId } from "@/server/auth-context";

// Sujets — UNE SEULE VUE, LA LISTE (M39.1 ; `ecarts`, « Sujets pour
// travailler, Activités pour construire »). On y traite, on n'y construit
// rien : les dossiers se rangent ailleurs. La carte des INDICATEURS chevauche
// le ciel ; le « + » ouvre un sujet.
//
// PERF (M9.19) : hero instantané ; liste + onglets streamés (<Suspense>), servis
// depuis le cache serveur en formes plates.

async function FilFeed({ accountId }: { accountId: string }) {
  const [{ ouverts, valides, fermes }, channels] = await Promise.all([
    cachedFilFeed(accountId),
    cachedChannelCount(accountId),
  ]);

  return (
    <div className="apparait">
      <FeedView
        ouverts={ouverts}
        valides={valides}
        fermes={fermes}
        hasChannels={channels > 0}
      />
    </div>
  );
}

export default async function FilPage() {
  const accountId = await requireAccountId();

  return (
    <Screen>
      <PollRefresh />
      <RelvoHeader
        title="Sujets"
        className="pb-[46px]"
        action={
          <Link
            href="/sujets/nouveau"
            aria-label="Nouveau sujet"
            className={SKY_BTN}
          >
            <Plus className="size-4" strokeWidth={2.6} />
          </Link>
        }
      />

      {/* Le squelette a la silhouette du rendu : la carte d'indicateurs qui
          chevauche le ciel, puis une carte de lignes. */}
      <Suspense
        fallback={
          <>
            <IndicatorTabsSkeleton />
            <RowsSkeleton count={8} className="mt-[86px]" />
          </>
        }
      >
        <FilFeed accountId={accountId} />
      </Suspense>
    </Screen>
  );
}
