import { Suspense } from "react";
import {
  type TenantDb,
  getConversationRangs,
  listActivityTree,
  listBoitesDeConversations,
  listConversationItems,
  matiereDeRecherche,
  nomsDesFiltres,
} from "@relvo/db";
import { PollRefresh } from "@/components/shared/poll-refresh";
import { ConversationFilters } from "@/components/conversations/conversation-filters";
import { ConversationList } from "@/components/conversations/conversation-list";
import { RelvoHeader } from "@/components/layout/relvo-header";
import { Screen } from "@/components/layout/screen";
import { RowsSkeleton } from "@/components/shared/screen-skeletons";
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

// Conversations (M32.1) — la liste, par RANG : « à traiter » (la conversation
// porte une tâche ouverte), « à classer » (toutes les autres), « ignorées ».
// Le rang se déduit des tâches, il n'est jugé nulle part ; les trois compteurs
// sont des totaux, ils ne retombent pas à zéro quand on a regardé.
//
// Ce qu'on regarde vit dans l'adresse (`lib/conversations.ts`) : la page est
// linkable, et c'est la BASE qui filtre — jamais un tri côté navigateur sur
// une liste tronquée par la pagination.
//
// PERF (M9.19) : le hero s'affiche instantanément ; la liste stream dans un
// <Suspense>.

async function List({ regard }: { regard: RegardSurConversations }) {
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
        initialItems={page.items.map(toConversationRowData)}
        initialCursor={page.nextCursor}
        noneAtAll={noneAtAll}
      />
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
  const [rangs, propositions] = await Promise.all([
    // Les totaux des trois rangs, bornés par les mêmes critères que la liste.
    getConversationRangs(db, criteresDe(regard)),
    proposer(db, regard.q),
  ]);

  return (
    <Screen>
      <PollRefresh />
      {/* Pas de sous-titre : l'indicateur cerclé, juste dessous, dit déjà
          « 14 à traiter », et l'état vide de la liste dit le reste. */}
      <RelvoHeader title="Conversations" className="pb-[46px]" />

      <ConversationFilters
        regard={regard}
        boites={boites}
        rangs={rangs}
        noms={noms}
        propositions={propositions}
      />

      <Suspense fallback={<RowsSkeleton count={5} />}>
        <List regard={regard} />
      </Suspense>
    </Screen>
  );
}
