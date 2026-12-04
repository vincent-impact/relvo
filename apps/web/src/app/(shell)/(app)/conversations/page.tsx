import { Suspense } from "react";
import { getConversationRangs, listConversationItems } from "@relvo/db";
import { PollRefresh } from "@/components/shared/poll-refresh";
import { ConversationFilters } from "@/components/conversations/conversation-filters";
import { ConversationList } from "@/components/conversations/conversation-list";
import { RelvoHeader } from "@/components/layout/relvo-header";
import { Screen } from "@/components/layout/screen";
import { RowsSkeleton } from "@/components/shared/screen-skeletons";
import {
  CONVERSATIONS_PAGE_SIZE,
  CONVERSATION_CHANNEL_SLUGS,
  CONVERSATION_FILTER_SLUGS,
  CONVERSATION_NATURE_SLUGS,
  CONVERSATION_SUJET_SLUGS,
  type ConversationChannelSlug,
  type ConversationFilterSlug,
  type ConversationNatureSlug,
  type ConversationSujetSlug,
  parseChannelSlug,
  parseFilterSlug,
  parseNatureSlug,
  parseSujetSlug,
  toConversationRowData,
} from "@/lib/conversation-row";
import { getTenantDb } from "@/server/auth-context";

// Conversations (M32.1) — la liste, par RANG : « à traiter » (la conversation
// porte une tâche ouverte), « à classer » (toutes les autres), « ignorées ».
// Le rang se déduit des tâches, il n'est jugé nulle part ; les trois compteurs
// sont des totaux, ils ne retombent pas à zéro quand on a regardé.
//
// Les filtres vivent dans l'URL (`?filtre=`, `?canal=`, `?nature=`, `?sujet=`) : la page
// est linkable, et c'est la BASE qui filtre — jamais un tri côté navigateur
// sur une liste tronquée par la pagination.
//
// PERF (M9.19) : le hero s'affiche instantanément ; la liste stream dans un
// <Suspense>.

async function List({
  filter,
  channel,
  nature,
  sujet,
}: {
  filter: ConversationFilterSlug;
  channel: ConversationChannelSlug;
  nature: ConversationNatureSlug;
  sujet: ConversationSujetSlug;
}) {
  const db = await getTenantDb();
  const page = await listConversationItems(db, {
    filter: CONVERSATION_FILTER_SLUGS[filter],
    channelType: CONVERSATION_CHANNEL_SLUGS[channel],
    nature: CONVERSATION_NATURE_SLUGS[nature],
    sujet: CONVERSATION_SUJET_SLUGS[sujet],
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
        // La clé force un remontage à chaque changement de filtre/canal : l'état
        // local (scroll infini, retraits optimistes) appartient à la vue affichée.
        key={`${filter}:${channel}:${nature}:${sujet}`}
        filter={filter}
        channel={channel}
        nature={nature}
        sujet={sujet}
        initialItems={page.items.map(toConversationRowData)}
        initialCursor={page.nextCursor}
        noneAtAll={noneAtAll}
      />
    </div>
  );
}

export default async function ConversationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    filtre?: string;
    canal?: string;
    nature?: string;
    sujet?: string;
  }>;
}) {
  const {
    filtre,
    canal,
    nature: natureParam,
    sujet: sujetParam,
  } = await searchParams;
  const filter = parseFilterSlug(filtre);
  const channel = parseChannelSlug(canal);
  const nature = parseNatureSlug(natureParam);
  const sujet = parseSujetSlug(sujetParam);

  const db = await getTenantDb();
  const rangs = await getConversationRangs(db, {
    channelType: CONVERSATION_CHANNEL_SLUGS[channel],
    nature: CONVERSATION_NATURE_SLUGS[nature],
    sujet: CONVERSATION_SUJET_SLUGS[sujet],
  });

  return (
    <Screen>
      <PollRefresh />
      {/* Pas de sous-titre : l'indicateur cerclé, juste dessous, dit déjà
          « 14 à traiter », et l'état vide de la liste dit le reste. */}
      <RelvoHeader title="Conversations" className="pb-[46px]" />

      <ConversationFilters
        filter={filter}
        channel={channel}
        nature={nature}
        sujet={sujet}
        rangs={rangs}
      />

      <Suspense fallback={<RowsSkeleton count={5} />}>
        <List filter={filter} channel={channel} nature={nature} sujet={sujet} />
      </Suspense>
    </Screen>
  );
}
