"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";
import { EyeSlash, FolderOpen } from "@/components/shared/picto";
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
import type { ConversationRowData } from "@/lib/conversation-row";
import {
  type RegardSurConversations,
  listeRestreinte,
  phraseDuCompte,
} from "@/lib/conversations";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { LigneDeConversation } from "@/components/conversations/ligne-de-conversation";

// Liste /conversations — une ligne en verre par conversation
// (`LigneDeConversation`, M41.2) : à qui l'on parle, par quelle boîte, le
// dernier message, la tâche qui attend et les sujets qu'elle nourrit.
//
// Ne rend QUE la ligne de compte et les lignes : les filtres vivent dans l'URL et sont rendus par
// `ConversationFilters`, hors du <Suspense> de la liste. Changer de filtre est
// donc une NAVIGATION — la page remonte ce composant (clé), et l'état local
// (scroll infini, retraits optimistes) repart proprement du filtre affiché.
//
// Swipe gauche = Ignorer — on écarte la SOURCE, pas le message. Quand on
// affiche les ignorées, le même geste devient Réactiver : se dédire doit coûter
// exactement le même effort que faire taire. Swipe droite = Classer : il ouvre
// la conversation sur son onglet Sujets, le seul endroit où l'on affecte.

// Vides HONNÊTES : « rien à traiter » (le travail est fait) n'est pas « aucune
// conversation » (il n'y a rien du tout), ni « aucune ne correspond » (un
// filtre de trop). Confondre ferait croire à une perte de données le jour où
// l'ingestion tombe en panne.
const EMPTY = {
  tout: {
    title: "Aucune conversation",
    hint: "Vos échanges apparaîtront ici dès leur arrivée.",
  },
  "a-traiter": {
    title: "Rien à traiter",
    hint: "Aucune conversation ne porte de tâche à faire.",
  },
  ignorees: {
    title: "Aucune conversation ignorée",
    hint: "Les sources que vous faites taire s'accumulent ici, et se réactivent d'un geste.",
  },
  filtre: {
    title: "Aucune conversation ne correspond",
    hint: "Retirez un filtre pour en voir davantage.",
  },
} as const;

function ConversationRow({
  data,
  reviving,
  onRemove,
}: {
  data: ConversationRowData;
  /** On regarde les ignorées : le geste rend la source au flux ; ailleurs il l'en sort. */
  reviving: boolean;
  onRemove: (id: string) => void;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Une conversation où des sujets sont EN COURS : l'ignorer n'est pas anodin,
  // on NOMME les sujets avant (invariant n°8). Jamais « un ou plusieurs sujets ».
  const enCours = !reviving && data.sujets.length > 0;

  const href = `/conversations/${data.id}`;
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
  // Un sujet en cours → le geste ouvre d'abord la confirmation (la ligne revient en
  // place, `keepOnAct`) ; sinon il écarte directement.
  // Swipe DROITE = classer : on n'affecte qu'à un endroit, l'onglet Sujets
  // de la conversation (M32.9) — le geste y mène, il ne tranche rien d'ici.
  const onLeft = enCours ? () => setConfirmOpen(true) : swipeLeft;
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
        keepOnAct: enCours,
      };

  return (
    <SwipeRow
      verre
      onTap={() => router.push(href)}
      left={leftAction}
      // Dans « Ignorées », classer n'a pas de sens tant que la source est muette :
      // le seul geste offert reste « Réactiver » (swipe gauche).
      right={
        reviving
          ? undefined
          : {
              onAct: () => router.push(`${href}?onglet=sujets`),
              label: "Classer",
              icon: FolderOpen,
              tone: "brand" as const,
            }
      }
    >
      <Link
        href={href}
        data-list-row
        // Sous le doigt, c'est le balayage qui décide : un toucher franc ouvre
        // (`onTap`), et le lien reste là pour le clavier.
        onClick={(e) => e.preventDefault()}
        draggable={false}
        className="block rounded-(--rayon-ligne) active:[&>span]:bg-white/70"
      >
        <LigneDeConversation data={data} />
      </Link>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ignorer ce fil ?</AlertDialogTitle>
            <AlertDialogDescription>
              {data.sujets.length === 1 ? (
                <>
                  Le sujet{" "}
                  <span className="font-semibold text-(--text-primary)">
                    « {data.sujets[0]!.title} »
                  </span>{" "}
                  est en cours dans cette conversation. Il n’en recevra plus
                  rien. Aucune donnée n’est supprimée.
                </>
              ) : (
                <>
                  Ces sujets sont en cours dans cette conversation et n’en
                  recevront plus rien :
                  <span className="mt-1.5 block font-semibold text-(--text-primary)">
                    {data.sujets.map((s) => `« ${s.title} »`).join(", ")}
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
  regard,
  total,
  initialItems,
  initialCursor,
  noneAtAll = false,
}: {
  /** Ce qu'on regarde : le défilement charge la suite de la même liste. */
  regard: RegardSurConversations;
  /** Combien de conversations ce regard montre — le total, pas ce qui est chargé. */
  total: number;
  initialItems: ConversationRowData[];
  initialCursor: string | null;
  /** Le compte n'a AUCUNE conversation : rien n'est encore arrivé (compte neuf). */
  noneAtAll?: boolean;
}) {
  const { afficher } = regard.filtres;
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
    const res = await loadConversationsAction(regard, cursor);
    if (res.ok) {
      paged.current = true;
      setItems((prev) => [...prev, ...res.data.items]);
      setCursor(res.data.nextCursor);
    } else {
      toast.error(res.message);
    }
    setLoading(false);
    loadingRef.current = false;
  }, [cursor, regard]);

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

  // Un seul filtre — « Afficher » — et rien de tapé : la liste dit son état.
  // Tout autre regard qui ne trouve rien est un filtre de trop.
  const autreFiltre = listeRestreinte({
    ...regard,
    filtres: { ...regard.filtres, afficher: null },
  });
  const empty = EMPTY[autreFiltre ? "filtre" : (afficher ?? "tout")];
  const compte = phraseDuCompte(total, afficher);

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
        <>
          {compte ? (
            <p className="px-5 pt-3.5 pb-2.5 text-[12px] leading-[18px] text-secondaire">
              {compte}
            </p>
          ) : null}
          <div
            className={cn("flex flex-col gap-1.5 px-4", !compte && "pt-3.5")}
          >
            {items.map((c) => (
              <ConversationRow
                key={c.id}
                data={c}
                reviving={afficher === "ignorees"}
                onRemove={remove}
              />
            ))}
          </div>
        </>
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
