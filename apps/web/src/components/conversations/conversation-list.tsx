"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";
import {
  type Picto,
  Envelope,
  EyeSlash,
  FolderOpen,
  WhatsappLogo,
} from "@/components/shared/picto";
import { toast } from "sonner";
import { phraseDuRetour } from "@/lib/trou";
import {
  ignoreConversationAction,
  loadConversationsAction,
  reactivateConversationAction,
} from "@/server/actions/conversations";
import {
  RELVO_LINK,
  RelvoBlock,
  RelvoSentence,
} from "@/components/shared/relvo-block";
import { SwipeRow } from "@/components/shared/swipe-row";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  CONVERSATION_CHANNEL_SLUGS,
  CONVERSATION_FILTER_SLUGS,
  CONVERSATION_NATURE_SLUGS,
  CONVERSATION_SUJET_SLUGS,
  type ConversationChannelSlug,
  type ConversationFilterSlug,
  type ConversationNatureSlug,
  type ConversationSujetSlug,
  type ConversationRowData,
} from "@/lib/conversation-row";
import { folderVisual } from "@/lib/folders";
import { initialsFor } from "@/lib/display";
import { guessContactKind } from "@/lib/contact-avatar";
import { ContactAvatarIcon } from "@/components/contacts/contact-avatar-icon";
import { cn } from "@/lib/utils";
import { ListPanel } from "@/components/shared/list-panel";
import Link from "next/link";
import { AvisBadges } from "@/components/conversations/avis-badges";

// Liste /conversations (M32.1, M32.2) — une ligne par conversation : son
// titre (la personne, le groupe, ou l'objet d'un fil d'e-mails à plusieurs),
// son canal et l'aperçu de son dernier message — ou ses participants, pour un
// fil —, et un badge de couleur par SUJET EN COURS. Sans sujet en cours, rien
// ne s'affiche : aucun badge « sans sujet ».
//
// Ne rend QUE les lignes : les filtres vivent dans l'URL et sont rendus par
// `ConversationFilters`, hors du <Suspense> de la liste. Changer de filtre est
// donc une NAVIGATION — la page remonte ce composant (clé), et l'état local
// (scroll infini, retraits optimistes) repart proprement du filtre affiché.
//
// Swipe gauche = Ignorer — on écarte la SOURCE, pas le message. Dans le filtre
// « Ignorées », le même geste devient Réactiver : se dédire doit coûter
// exactement le même effort que faire taire. Swipe droite = Classer : il ouvre
// la conversation sur son onglet Sujets, le seul endroit où l'on affecte.

const CHANNEL: Record<string, { label: string; icon: Picto }> = {
  email: { label: "E-mail", icon: Envelope },
  whatsapp: { label: "WhatsApp", icon: WhatsappLogo },
};

// Canal en tête de la ligne méta : l'icône seule, nommée pour les lecteurs
// d'écran. Ce public vit dans ces deux applications et lit l'enveloppe et le
// logo sans mot ; le mot prenait soixante pixels à l'aperçu.
function ChannelTag({ type }: { type: string }) {
  const c = CHANNEL[type] ?? { label: "Canal", icon: Envelope };
  const Icon = c.icon;
  return (
    <span
      role="img"
      aria-label={c.label}
      className="inline-flex flex-none items-center text-gris"
    >
      <Icon className="size-3.5" />
    </span>
  );
}

// Vides HONNÊTES : « rien à traiter » (le travail est fait) n'est pas « aucune
// conversation » (il n'y a rien du tout). Confondre les deux ferait croire à une
// perte de données le jour où l'ingestion tombe en panne.
const EMPTY: Record<ConversationFilterSlug, { title: string; hint: string }> = {
  "a-traiter": {
    title: "Rien à traiter",
    hint: "Aucune conversation ne porte de tâche à faire.",
  },
  "a-classer": {
    title: "Rien à classer",
    hint: "Les conversations sans tâche à faire apparaîtront ici.",
  },
  ignorees: {
    title: "Aucune conversation ignorée",
    hint: "Les sources que vous faites taire s'accumulent ici, et se réactivent d'un geste.",
  },
};

function ConversationRow({
  data,
  filter,
  onRemove,
}: {
  data: ConversationRowData;
  filter: ConversationFilterSlug;
  onRemove: (id: string) => void;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const unread = data.unreadCount > 0;
  // Dans « Ignorées », le geste rend la source au flux ; ailleurs il l'en sort.
  const reviving = filter === "ignorees";
  // Un fil ÉCOUTÉ par un ou des sujets ouverts : écarter n'est pas anodin, on
  // NOMME les sujets avant (invariant n°8). Jamais « un ou plusieurs sujets ».
  const listened = !reviving && data.listeningSubjects.length > 0;

  // Avatar de l'interlocuteur : initiales si contact enregistré ; sinon icône
  // selon le type deviné (personne / société / groupe). Tap → fiche (enregistré)
  // ou pop-up de création pré-remplie (non enregistré).
  const isGroup = data.type === "whatsapp_group";
  const registered = data.contactId != null;
  const avatarKind = guessContactKind({
    isGroup,
    name: data.interlocutorName ?? data.title,
    raw: data.interlocutorRaw,
  });
  function swipeLeft() {
    startTransition(async () => {
      const res = reviving
        ? await reactivateConversationAction(data.id)
        : await ignoreConversationAction(data.id);
      if (res.ok) {
        // Réactivée : Relvo vient de relire ce qu'elle n'avait pas importé, et
        // dit ce qu'il a retrouvé (M25.10).
        const retour =
          reviving && res.data && "retour" in res.data ? res.data.retour : null;
        if (retour && !retour.complet) {
          toast.error(`Conversation réactivée. ${phraseDuRetour(retour)}`);
        } else {
          toast.success(
            reviving
              ? retour
                ? `Conversation réactivée — ${phraseDuRetour(retour)}`
                : "Conversation réactivée"
              : "Conversation ignorée",
          );
        }
        // Retrait optimiste : la ligne quitte le filtre courant dans les deux
        // sens (elle n'est plus ignorée / elle l'est devenue).
        onRemove(data.id);
      } else {
        toast.error(res.message);
      }
    });
  }

  // Habillage du swipe gauche par canal : « Supprimer »/rouge (email),
  // « Ignorer »/orange (WhatsApp) — même `ignoreConversation` dessous, AUCUNE
  // donnée supprimée. Réactivation (filtre Ignorées) : vert dans les deux cas.
  // Fil écouté → le geste ouvre d'abord la confirmation (la ligne revient en
  // place, `keepOnAct`) ; sinon il écarte directement.
  // Swipe DROITE = classer : on n'affecte qu'à un endroit, l'onglet Sujets
  // de la conversation (M32.9) — le geste y mène, il ne tranche rien d'ici.
  const onLeft = listened ? () => setConfirmOpen(true) : swipeLeft;
  const leftAction = reviving
    ? {
        onAct: swipeLeft,
        label: "Réactiver",
        icon: RotateCcw,
        tone: "success" as const,
      }
    : {
        // Un seul mot sur les deux canaux : rien n'est détruit, donc jamais
        // « Supprimer » (02-composants, 04 §7 — ignorer est une pause).
        onAct: onLeft,
        label: "Ignorer",
        icon: EyeSlash,
        tone: "warning" as const,
        keepOnAct: listened,
      };

  return (
    <SwipeRow
      onTap={() => router.push(`/conversations/${data.id}`)}
      left={leftAction}
      // Dans « Ignorées », classer n'a pas de sens tant que la source est muette :
      // le seul geste offert reste « Réactiver » (swipe gauche).
      right={
        reviving
          ? undefined
          : {
              onAct: () =>
                router.push(`/conversations/${data.id}?onglet=sujets`),
              label: "Classer",
              icon: FolderOpen,
              tone: "brand" as const,
            }
      }
    >
      <div
        data-list-row
        className={cn(
          "flex items-center gap-3 border-b border-(--filet) px-3.5 py-2.5",
          unread ? "bg-white" : "bg-(--fond-enfonce)",
        )}
      >
        {(() => {
          const avatarClass = cn(
            "chiffre grid size-10 flex-none place-items-center rounded-full text-[14px]",
            unread
              ? "bg-actor-ext-fond text-actor-ext"
              : "bg-(--fond-puce) text-gris",
          );
          const inner = registered ? (
            (initialsFor(data.interlocutorName) ?? "?")
          ) : (
            <ContactAvatarIcon kind={avatarKind} className="size-[18px]" />
          );
          // L'avatar dit l'acteur, il n'est pas une porte : la fiche du contact
          // (ou son enregistrement) se gagne depuis le fil, où le geste est
          // libellé. Un bouton caché de 40 px au bord gauche d'une ligne qu'on
          // balaie au pouce était un piège, pas un raccourci.
          return <span className={avatarClass}>{inner}</span>;
        })()}

        <div className="min-w-0 flex-1">
          {/* Titre sur 2 lignes max — lisible EN ENTIER (souvent = l'objet d'un
              email) ; l'heure se cale en haut à droite. */}
          <div className="flex items-start gap-2">
            <span
              className={cn(
                "min-w-0 flex-1 truncate text-[14.5px] leading-[18px]",
                unread ? "font-medium text-noir" : "font-normal text-noir",
              )}
            >
              {data.title}
            </span>
            {/* L'heure reste grise : le violet est la voix de Relvo, pas un état.
                Le non-lu se lit à la graisse du titre et à la pastille. */}
            <span className="chiffre flex-none text-[13px] leading-[18px] text-gris">
              {data.time}
            </span>
          </div>

          {/* Ligne méta : icône du canal + aperçu (une ligne) + pastille. */}
          <div className="mt-0.5 flex items-center gap-2">
            <ChannelTag type={data.channelType} />
            <p className="line-clamp-1 min-w-0 flex-1 text-[12px] leading-4 font-normal text-gris">
              {data.genre === "fil" && data.participants.length > 0
                ? [...data.participants, "vous"].join(", ")
                : data.preview}
            </p>
            {/* Pastille de non-lus façon messagerie — le nombre, pas un point :
                sur une SOURCE, savoir « 14 » plutôt que « des messages » change
                la décision de l'ouvrir ou de l'ignorer. Même pastille que sur
                une ligne de sujet (22 px). */}
            {/* On vous y mentionne, dans un message que vous n'avez pas lu
                (M29.2) : l'arobase, cerclée, à gauche du compte. */}
            {data.mentioned ? (
              <span
                role="img"
                aria-label="Vous êtes mentionné"
                className="inline-flex size-[22px] flex-none items-center justify-center rounded-full border border-relvo bg-white text-[13px] leading-none font-semibold text-relvo"
              >
                @
              </span>
            ) : null}
            {unread ? (
              <span className="chiffre inline-flex h-[22px] min-w-[22px] flex-none items-center justify-center rounded-full bg-relvo px-1.5 text-[12px] text-white">
                {data.unreadCount}
              </span>
            ) : null}
          </div>

          {/* Les sujets en cours (M32.2) : un badge de couleur chacun. Dans
              « Ignorées », à la place : qui a ignoré, et la nature. */}
          {data.ignored ? (
            <AvisBadges
              relvo={null}
              ignore={data.ignore}
              canal={data.channelType}
              className="mt-1.5"
            />
          ) : data.sujets.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {data.sujets.slice(0, 3).map((s) => {
                const v = folderVisual({
                  slug: s.folderSlug,
                  color: s.folderColor,
                });
                return (
                  <span
                    key={s.id}
                    className="inline-flex h-[22px] max-w-full items-center gap-1.5 rounded-(--rayon-pilule) bg-(--fond-puce) px-2 text-[11.5px] font-medium text-noir"
                  >
                    <i
                      aria-hidden
                      className="size-2 flex-none rounded-full"
                      style={{ background: v.color }}
                    />
                    <span className="truncate">{s.title}</span>
                  </span>
                );
              })}
              {data.sujets.length > 3 ? (
                <span className="inline-flex h-[22px] items-center text-[11.5px] text-gris">
                  +{data.sujets.length - 3}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ignorer ce fil ?</AlertDialogTitle>
            <AlertDialogDescription>
              {data.listeningSubjects.length === 1 ? (
                <>
                  Le sujet{" "}
                  <span className="font-semibold text-(--text-primary)">
                    « {data.listeningSubjects[0]!.title} »
                  </span>{" "}
                  écoute encore ce fil. Elle ne sera plus alimentée par ces
                  messages. Aucune donnée n’est supprimée.
                </>
              ) : (
                <>
                  Ces sujets écoutent encore ce fil et ne seront plus alimentées
                  :
                  <span className="mt-1.5 block font-semibold text-(--text-primary)">
                    {data.listeningSubjects
                      .map((s) => `« ${s.title} »`)
                      .join(", ")}
                  </span>
                  <span className="mt-1.5 block">
                    Aucune donnée n’est supprimée.
                  </span>
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmOpen(false);
                swipeLeft();
              }}
            >
              Ignorer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SwipeRow>
  );
}

export function ConversationList({
  filter,
  channel,
  nature,
  sujet,
  initialItems,
  initialCursor,
  noneAtAll = false,
}: {
  filter: ConversationFilterSlug;
  channel: ConversationChannelSlug;
  nature: ConversationNatureSlug;
  sujet: ConversationSujetSlug;
  initialItems: ConversationRowData[];
  initialCursor: string | null;
  /** Le compte n'a AUCUNE conversation : rien n'est encore arrivé (compte neuf). */
  noneAtAll?: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  // Une page suivante a-t-elle été chargée ? (cf. resynchronisation ci-dessous)
  const paged = useRef(false);

  // Le polling 30 s (PollRefresh) rejoue le rendu serveur : sans cela, un
  // message ARRIVÉ pendant qu'on trie n'apparaîtrait jamais, ce qui est
  // rédhibitoire sur une surface de tri. On ne resynchronise QUE tant qu'aucune
  // page suivante n'a été chargée — sinon le poll écraserait le scroll infini
  // et ferait « remonter » l'utilisateur sans qu'il ait rien demandé.
  useEffect(() => {
    if (paged.current) return;
    setItems(initialItems);
    setCursor(initialCursor);
  }, [initialItems, initialCursor]);

  const remove = useCallback(
    (id: string) => setItems((prev) => prev.filter((c) => c.id !== id)),
    [],
  );

  const loadMore = useCallback(async () => {
    if (loadingRef.current || !cursor) return;
    loadingRef.current = true;
    setLoading(true);
    const res = await loadConversationsAction(
      CONVERSATION_FILTER_SLUGS[filter],
      CONVERSATION_CHANNEL_SLUGS[channel],
      cursor,
      CONVERSATION_NATURE_SLUGS[nature],
      CONVERSATION_SUJET_SLUGS[sujet],
    );
    if (res.ok) {
      paged.current = true;
      setItems((prev) => [...prev, ...res.data.items]);
      setCursor(res.data.nextCursor);
    } else {
      toast.error(res.message);
    }
    setLoading(false);
    loadingRef.current = false;
  }, [cursor, filter, channel, nature, sujet]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !cursor) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadMore();
      },
      { rootMargin: "240px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [cursor, loadMore]);

  const empty = EMPTY[filter];

  return (
    <div>
      {items.length === 0 && noneAtAll ? (
        // Rien n'est jamais arrivé : Relvo guide vers la première boîte, dans
        // son bloc — « Rien à traiter » laisserait croire que le travail est fait.
        <RelvoBlock className="mx-4 mt-3">
          <RelvoSentence>
            Je n’ai encore reçu aucun message. Reliez la boîte où arrivent vos
            fournisseurs et vos clients : je lis le courrier des dernières
            semaines et vos conversations apparaissent ici.
          </RelvoSentence>
          <Link href="/canaux" className={RELVO_LINK}>
            → Relier ma boîte e-mail
          </Link>
        </RelvoBlock>
      ) : items.length === 0 ? (
        <div className="px-[22px] py-12 text-center">
          <p className="text-[14.5px] font-medium text-noir">{empty.title}</p>
          <p className="mt-1.5 text-[14px] font-light text-gris">
            {empty.hint}
          </p>
        </div>
      ) : (
        <ListPanel className="mt-2">
          {items.map((c) => (
            <ConversationRow
              key={c.id}
              data={c}
              filter={filter}
              onRemove={remove}
            />
          ))}
        </ListPanel>
      )}

      {cursor ? (
        <div
          ref={sentinelRef}
          className="flex items-center justify-center py-5 text-(--text-tertiary)"
        >
          {loading ? (
            <Loader2 className="size-5 animate-spin" strokeWidth={2} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
