import { Suspense } from "react";
import { AccueilTaches } from "@/components/home/accueil-taches";
import { Screen } from "@/components/layout/screen";
import { PollRefresh } from "@/components/shared/poll-refresh";
import { salutation } from "@/lib/accueil";
import { cachedAgendaTasks, cachedTaskFeed } from "@/server/cached";
import { requireAccount } from "@/server/auth-context";
import {
  FUSEAU,
  calendrierParis,
  jourDecale,
  jourParis,
} from "@relvo/db/temps";

// ACCUEIL — CE QU'IL Y A À FAIRE (M38.5, invariant n° 43, planches `V-*`). La
// date, « Bonjour Prénom », puis trois cases chiffrées qui ouvrent chacune sa
// liste, une seule à la fois : Aujourd'hui · À faire · En retard. L'accueil
// est la page des tâches ; rien d'autre ne s'y montre — ce que Relvo a à dire
// passe par son bouton, dans le dock.
//
// ⚠️ Rien n'est généré ici : les trois listes se lisent des tâches, et chaque
// case compte ce que sa liste montre (`lib/accueil.ts`).
//
// PERF : le salut s'affiche aussitôt ; les tâches arrivent dans un <Suspense>,
// servies depuis le cache serveur en formes plates.

// La fenêtre de la semaine à faire glisser, en jours autour d'aujourd'hui.
const AVANT = 21;
const APRES = 21;

async function Taches({ accountId }: { accountId: string }) {
  const now = new Date();
  // Le jour CIVIL FRANÇAIS, pas le jour UTC : entre minuit et deux heures du
  // matin, les deux diffèrent et l'accueil daterait tout de la veille
  // (`temps.ts`, PITFALLS #55). C'est aussi la clé de cache du jour.
  const todayKey = jourParis(now);
  const debut = jourDecale(now, -AVANT);
  const jours = AVANT + 1 + APRES;
  const fin = new Date(debut);
  fin.setUTCDate(fin.getUTCDate() + jours);

  const [tasksByDay, feed] = await Promise.all([
    cachedAgendaTasks(
      accountId,
      debut.toISOString(),
      fin.toISOString(),
      todayKey,
    ),
    cachedTaskFeed(accountId, todayKey),
  ]);

  return (
    <AccueilTaches
      tasksByDay={tasksByDay}
      rangeStartKey={debut.toISOString().slice(0, 10)}
      rangeDays={jours}
      todayKey={todayKey}
      overdue={feed.overdue}
      aFaire={feed.aFaire}
    />
  );
}

// Le squelette fait la taille de ce qu'il remplace : les trois cases, puis
// quelques lignes — un squelette qui ment fait sauter la page.
function TachesSquelette() {
  return (
    <div aria-hidden className="animate-pulse">
      <div className="grid grid-cols-3 gap-2 px-5 pt-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="verre h-24 rounded-(--rayon-carte)" />
        ))}
      </div>
      <div className="flex flex-col gap-1.5 px-4 pt-[120px]">
        {[0, 1, 2].map((i) => (
          <div key={i} className="verre h-[68px] rounded-(--rayon-ligne)" />
        ))}
      </div>
    </div>
  );
}

export default async function AccueilPage() {
  const account = await requireAccount();
  const now = new Date();
  const date = now.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: FUSEAU,
  });

  return (
    <Screen>
      <PollRefresh />
      <header
        className="px-5"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 22px)" }}
      >
        <p className="text-[13px] leading-[18px] text-secondaire first-letter:uppercase">
          {date}
        </p>
        <h1 className="font-heading text-[28px] leading-9 font-extrabold tracking-[-0.02em] text-encre">
          {salutation(calendrierParis(now).heures)} {account.firstName}
        </h1>
      </header>

      <Suspense fallback={<TachesSquelette />}>
        <Taches accountId={account.id} />
      </Suspense>
    </Screen>
  );
}
