"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Eye, EyeSlash, FolderOpen } from "@/components/shared/picto";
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
import { FeuilleDeConfirmation } from "@/components/shared/feuille-de-confirmation";
import type { ConversationRowData } from "@/lib/conversation-row";
import {
  type RegardSurConversations,
  coutDIgnorer,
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
// LES GESTES (M41.6, planches `C-Geste-*`). Vers la gauche = Ignorer — on
// écarte la SOURCE, pas le message ; une feuille ne demande que si un sujet
// s'en nourrit. Quand on affiche les ignorées, le même geste devient
// Réactiver : se dédire doit coûter exactement le même effort que faire taire.
// Les deux s'annoncent dans un bandeau qui les annule. Vers la droite =
// Classer : il ouvre la conversation sur son onglet Sujets, le seul endroit où
// l'on affecte.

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
  onRemettre,
}: {
  data: ConversationRowData;
  /** On regarde les ignorées : le geste rend la source au flux ; ailleurs il l'en sort. */
  reviving: boolean;
  onRemove: (id: string) => void;
  /** Le geste est annulé : la ligne revient où elle était. */
  onRemettre: (id: string) => void;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Des sujets EN COURS s'en nourrissent : l'ignorer n'est pas anodin, la
  // feuille les NOMME avant. Sinon le geste part, et le bandeau l'annule.
  const cout = reviving ? null : coutDIgnorer(data.sujets);

  const href = `/conversations/${data.id}`;

  /** Le bandeau du geste : ce qui vient d'arriver, à qui, et de quoi le défaire. */
  function annoncer(
    titre: string,
    detail: string,
    defaire: () => Promise<{ ok: true } | { ok: false; message: string }>,
  ) {
    toast(titre, {
      description: detail,
      duration: 8000,
      action: {
        label: "Annuler",
        onClick: () => {
          onRemettre(data.id);
          void defaire().then((r) => {
            if (r.ok) return;
            // Le retour n'a pas abouti : la ligne repart, et on le dit.
            onRemove(data.id);
            toast.error(r.message);
          });
        },
      },
    });
  }

  function ignorer() {
    // La ligne quitte la liste aussitôt ; elle y revient si le geste échoue.
    onRemove(data.id);
    startTransition(async () => {
      const res = await ignoreConversationAction(data.id);
      if (!res.ok) {
        onRemettre(data.id);
        toast.error(res.message);
        return;
      }
      annoncer("Conversation ignorée", data.title, () =>
        reactivateConversationAction(data.id),
      );
    });
  }

  function reactiver() {
    onRemove(data.id);
    startTransition(async () => {
      const res = await reactivateConversationAction(data.id);
      if (!res.ok) {
        onRemettre(data.id);
        toast.error(res.message);
        return;
      }
      // Relvo vient de relire ce qu'elle n'avait pas importé, et dit ce qu'il
      // a retrouvé (M25.10) — ou ce qui manque encore.
      const retour = res.data.retour;
      if (retour && !retour.complet) {
        toast.error(`Conversation réactivée. ${phraseDuRetour(retour)}`);
        return;
      }
      annoncer(
        "Conversation réactivée",
        retour ? `${data.title} — ${phraseDuRetour(retour)}` : data.title,
        () => ignoreConversationAction(data.id),
      );
    });
  }

  return (
    <SwipeRow
      verre
      onTap={() => router.push(href)}
      // Vers la gauche : on écarte la SOURCE — rien n'est détruit, donc jamais
      // « Supprimer » (04 §7, ignorer est une pause). Avec un sujet qui s'en
      // nourrit, la ligne revient en place (`keepOnAct`) et la feuille demande.
      left={
        reviving
          ? {
              onAct: reactiver,
              label: "Réactiver",
              icon: Eye,
              tone: "brand" as const,
            }
          : {
              onAct: cout ? () => setConfirmOpen(true) : ignorer,
              label: "Ignorer",
              icon: EyeSlash,
              tone: "neutre" as const,
              keepOnAct: cout !== null,
            }
      }
      // Vers la droite : classer — on n'affecte qu'à un endroit, l'onglet
      // Sujets de la conversation (M32.9) ; le geste y mène, il ne tranche
      // rien d'ici. Une ignorée ne se classe pas tant qu'elle est muette.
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

      {cout ? (
        <FeuilleDeConfirmation
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          question="Ignorer cette conversation ?"
          phrase={cout}
          confirmer="Ignorer"
          garder="Garder la conversation"
          onConfirmer={() => {
            setConfirmOpen(false);
            ignorer();
          }}
        />
      ) : null}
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

  // Ce qu'un geste vient de sortir de la liste : la ligne n'est que masquée,
  // et revient à sa place si le geste est annulé ou n'aboutit pas.
  const [sorties, setSorties] = useState<ReadonlySet<string>>(new Set());
  const remove = useCallback(
    (id: string) => setSorties((prev) => new Set(prev).add(id)),
    [],
  );
  const remettre = useCallback(
    (id: string) =>
      setSorties((prev) => {
        const suite = new Set(prev);
        suite.delete(id);
        return suite;
      }),
    [],
  );
  const visibles = items.filter((c) => !sorties.has(c.id));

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
      {visibles.length === 0 && noneAtAll ? (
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
      ) : visibles.length === 0 ? (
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
            {visibles.map((c) => (
              <ConversationRow
                key={c.id}
                data={c}
                reviving={afficher === "ignorees"}
                onRemove={remove}
                onRemettre={remettre}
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
