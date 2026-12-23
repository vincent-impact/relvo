import { Suspense } from "react";
import { AccueilTaches } from "@/components/home/accueil-taches";
import { Screen } from "@/components/layout/screen";
import { BoutonAjouter } from "@/components/shared/bouton-ajouter";
import { PollRefresh } from "@/components/shared/poll-refresh";
import {
  fenetreDuMois,
  jourPlus,
  moisDemande,
  premiereOuverture,
  salutation,
} from "@/lib/accueil";
import {
  cachedAgendaTasks,
  cachedSemaine,
  cachedTaskFeed,
} from "@/server/cached";
import { getTenantDb, requireAccount } from "@/server/auth-context";
import { messageriesReliees } from "@relvo/db";
import { FUSEAU, calendrierParis, jourParis } from "@relvo/db/temps";

// ACCUEIL — CE QU'IL Y A À FAIRE (M38.5, invariant n° 43, planches `V-*`). La
// date, « Bonjour Prénom », puis trois cases chiffrées qui ouvrent chacune sa
// liste, une seule à la fois : Aujourd'hui · À faire · En retard. L'accueil
// est la page des tâches ; rien d'autre ne s'y montre — ce que Relvo a à dire
// passe par son bouton, dans le dock (une lecture qui tourne n'y montre rien :
// c'est le disque du dock qui respire — planche `B-Accueil-Lecture`). Le calendrier n'existe que sous
// « Aujourd'hui » (M38.6, invariant n° 44) : l'adresse porte le mois regardé
// (`?m=AAAA-MM`) quand ce n'est pas celui d'aujourd'hui.
//
// ⚠️ Rien n'est généré ici : les trois listes se lisent des tâches, et chaque
// case compte ce que sa liste montre (`lib/accueil.ts`). Sous les cases, la
// progression de la semaine est le chiffre du Bilan, qu'elle ouvre (M38.10).
//
// PERF : le salut s'affiche aussitôt ; les tâches arrivent dans un <Suspense>,
// servies depuis le cache serveur en formes plates.

async function Taches({
  accountId,
  demande,
}: {
  accountId: string;
  demande: string | undefined;
}) {
  const now = new Date();
  // Le jour CIVIL FRANÇAIS, pas le jour UTC : entre minuit et deux heures du
  // matin, les deux diffèrent et l'accueil daterait tout de la veille
  // (`temps.ts`, PITFALLS #55). C'est aussi la clé de cache du jour.
  const todayKey = jourParis(now);
  // Le mois regardé, ses semaines entières et une de plus de chaque côté.
  const mois = moisDemande(demande, todayKey);
  const { du, au } = fenetreDuMois(mois);
  const jour = (cle: string) => `${cle}T00:00:00.000Z`;
  const dansLaFenetre = todayKey >= du && todayKey <= au;

  const [tasksByDay, aujourdhui, feed, semaine] = await Promise.all([
    cachedAgendaTasks(accountId, jour(du), jour(jourPlus(au, 1)), todayKey),
    // « Aujourd'hui » compte aujourd'hui, même quand on regarde un autre mois.
    dansLaFenetre
      ? null
      : cachedAgendaTasks(
          accountId,
          jour(todayKey),
          jour(jourPlus(todayKey, 1)),
          todayKey,
        ),
    cachedTaskFeed(accountId, todayKey),
    // La progression de la semaine (M38.10) : le chiffre du Bilan, ou rien
    // tant qu'aucune messagerie n'est reliée.
    cachedSemaine(accountId, todayKey),
  ]);

  // Rien à faire : est-ce parce que rien n'est relié ? On ne le demande que là.
  const duJour = (aujourdhui ?? tasksByDay)[todayKey] ?? [];
  const taches =
    Object.values(tasksByDay).reduce((n, l) => n + l.length, 0) +
    duJour.length +
    feed.overdue.length +
    feed.aFaire.length;
  const relie =
    taches > 0 ? null : await messageriesReliees(await getTenantDb());
  const premiere = premiereOuverture({
    relie: relie == null || relie.boites.length > 0 || relie.whatsapp != null,
    taches,
  });

  return (
    <AccueilTaches
      premiere={premiere}
      semaine={semaine}
      tasksByDay={tasksByDay}
      duJour={duJour}
      mois={mois}
      du={du}
      au={au}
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

export default async function AccueilPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string }>;
}) {
  const [account, { m }] = await Promise.all([requireAccount(), searchParams]);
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
        className="flex items-start gap-3 px-5"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 22px)" }}
      >
        <div className="min-w-0 flex-1">
          <p className="text-[13px] leading-[18px] text-secondaire first-letter:uppercase">
            {date}
          </p>
          <h1 className="font-heading text-[28px] leading-9 font-extrabold tracking-[-0.02em] text-encre">
            {salutation(calendrierParis(now).heures)} {account.firstName}
          </h1>
        </div>
        {/* Le « + » de la page : la liste ouverte y répond (`useAjout`). */}
        <BoutonAjouter libelle="Ajouter une tâche" />
      </header>

      <Suspense fallback={<TachesSquelette />}>
        <Taches accountId={account.id} demande={m} />
      </Suspense>
    </Screen>
  );
}
