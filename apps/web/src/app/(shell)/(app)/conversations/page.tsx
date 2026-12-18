import { Suspense } from "react";
import {
  type TenantDb,
  countConversationItems,
  listActivityTree,
  listBoitesDeConversations,
  listConversationItems,
  matiereDeRecherche,
  nomsDesFiltres,
} from "@relvo/db";
import { PollRefresh } from "@/components/shared/poll-refresh";
import { ConversationFilters } from "@/components/conversations/conversation-filters";
import { ConversationList } from "@/components/conversations/conversation-list";
import { Screen } from "@/components/layout/screen";
import {
  CONVERSATIONS_PAGE_SIZE,
  toConversationRowData,
} from "@/lib/conversation-row";
import {
  type RegardSurConversations,
  adresseDesConversations,
  criteresDe,
  regardDemande,
} from "@/lib/conversations";
import {
  type Suggestion,
  SUGGESTIONS_DES,
  normaliser,
  suggestions,
} from "@/lib/sujets";
import { getTenantDb } from "@/server/auth-context";

// CONVERSATIONS (M41 ; `ecarts`, « Conversations : une seule liste, une
// recherche, des filtres » ; planches `C-*`). Une seule liste : toutes les
// conversations sauf les ignorées. Sous le titre, la recherche et le bouton
// des filtres, qui restent en haut quand la page défile ; « Afficher » — dans
// la feuille — restreint à ce qui est à traiter, ou montre les ignorées.
//
// Ce qu'on regarde vit dans l'adresse (`lib/conversations.ts`) : la page est
// linkable, et c'est la BASE qui cherche et qui filtre — jamais un tri côté
// navigateur sur une liste tronquée par la pagination.
//
// PERF : le titre s'affiche aussitôt ; la liste arrive dans un <Suspense>.

async function List({
  regard,
  total,
}: {
  regard: RegardSurConversations;
  total: number;
}) {
  const db = await getTenantDb();
  const page = await listConversationItems(db, {
    ...criteresDe(regard),
    limit: CONVERSATIONS_PAGE_SIZE,
  });
  // « Rien à traiter » (le travail est fait) n'est pas « aucune conversation »
  // (rien n'est encore arrivé : un compte neuf, sans boîte reliée). Le second
  // cas se guide, dans la voix de Relvo, vers Canaux.
  const noneAtAll =
    page.items.length === 0 && (await db.conversation.count()) === 0;
  return (
    <div className="apparait">
      <ConversationList
        // La clé force un remontage à chaque changement de regard : l'état
        // local (défilement infini, retraits optimistes) appartient à la liste
        // affichée.
        key={adresseDesConversations(regard)}
        regard={regard}
        total={total}
        initialItems={page.items.map(toConversationRowData)}
        initialCursor={page.nextCursor}
        noneAtAll={noneAtAll}
      />
    </div>
  );
}

// Le squelette fait la taille de ce qu'il remplace : la ligne de compte, puis
// quelques lignes en verre.
function ConversationsSquelette() {
  return (
    <div aria-hidden className="animate-pulse">
      <div className="mx-5 mt-4 mb-3 h-3 w-28 rounded-full bg-fond-puce" />
      <div className="flex flex-col gap-1.5 px-4">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="verre h-[82px] rounded-(--rayon-ligne)" />
        ))}
      </div>
    </div>
  );
}

/**
 * Ce que la recherche reconnaît dans ce qu'on tape (M41.3) : un dossier, un
 * sujet en cours qu'une conversation nourrit, un contact à qui l'on parle.
 * Rien n'est lu tant qu'on n'a pas tapé de quoi proposer.
 */
async function proposer(db: TenantDb, q: string): Promise<Suggestion[]> {
  if (normaliser(q).length < SUGGESTIONS_DES) return [];
  const [matiere, activites] = await Promise.all([
    matiereDeRecherche(db),
    listActivityTree(db),
  ]);
  return suggestions(
    q,
    {
      activites: activites.map((a) => ({
        id: a.id,
        name: a.name,
        color: a.color,
        dossiers: a.dossiers.map((d) => ({
          id: d.id,
          name: d.name,
          icon: d.icon,
        })),
      })),
      contacts: matiere.contacts,
      sujets: matiere.sujets,
    },
    ["dossier", "sujet", "contact"],
  );
}

export default async function ConversationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    filtre?: string;
    boite?: string;
    canal?: string;
    nature?: string;
    sujet?: string;
    q?: string;
    contact?: string;
    nourrit?: string;
    dossier?: string;
  }>;
}) {
  const db = await getTenantDb();
  const demande = await searchParams;
  const [boites, noms] = await Promise.all([
    listBoitesDeConversations(db),
    // Ce que la recherche a fait choisir : la page ne pose que ce qu'elle nomme.
    nomsDesFiltres(db, {
      contact: demande.contact,
      sujet: demande.nourrit,
      dossier: demande.dossier,
    }),
  ]);
  const regard = regardDemande(demande, boites, noms);
  const [total, propositions] = await Promise.all([
    // Ce que ce regard montre : compté comme la liste est lue.
    countConversationItems(db, criteresDe(regard)),
    proposer(db, regard.q),
  ]);

  return (
    <Screen>
      <PollRefresh />
      <header
        className="px-5"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 22px)" }}
      >
        <h1 className="font-heading text-[28px] leading-9 font-extrabold tracking-[-0.02em] text-encre">
          Conversations
        </h1>
        <p className="text-[13px] leading-[18px] text-secondaire">
          Vos échanges, par e-mail et par WhatsApp
        </p>
      </header>

      <ConversationFilters
        regard={regard}
        boites={boites}
        total={total}
        noms={noms}
        propositions={propositions}
      />

      <Suspense fallback={<ConversationsSquelette />}>
        <List regard={regard} total={total} />
      </Suspense>
    </Screen>
  );
}
