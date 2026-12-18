"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, X } from "lucide-react";
import { toast } from "sonner";
import type { ConversationParticipant } from "@relvo/db";
import { ConversationThread } from "@/components/conversations/conversation-thread";
import { ConversationTriageDialog } from "@/components/conversations/conversation-triage-dialog";
import {
  DecisionRecord,
  DecisionSheet,
  type SheetTask,
} from "@/components/conversations/decision-sheet";
import {
  OngletSujets,
  OngletTaches,
  type SujetDeConversationData,
} from "@/components/conversations/onglets-conversation";
import {
  SubjectCreateDialog,
  type FolderOption,
} from "@/components/conversations/subject-create-dialog";
import {
  SubjectPickerDialog,
  type SubjectPickerOption,
} from "@/components/messages/subject-picker-dialog";
import {
  FicheDefilante,
  type SousLaBande,
} from "@/components/layout/fiche-defilante";
import {
  EnteteDeConversation,
  EnteteReduit,
  PUCE_D_ENTETE,
} from "@/components/conversations/page-entete";
import { RecipientComposer } from "@/components/shared/recipient-composer";
import { SegTabs } from "@/components/shared/seg-tabs";
import type { TaskItemData } from "@/components/subject/task-item";
import {
  clearDraftAction,
  prepareDraftAction,
} from "@/server/actions/brouillon";
import { sendEmailReplyAction } from "@/server/actions/email";
import { sendWhatsAppReplyAction } from "@/server/actions/whatsapp";
import { attacherMessagesAction } from "@/server/actions/subject-conversations";
import { boutonRepondreA, designer, type RepondreA } from "@/lib/repondre-a";
import {
  ContactCreateDialog,
  type ContactPrefill,
} from "@/components/contacts/contact-create-dialog";
import {
  type IgnoreData,
  type NatureCle,
  type ThreadMessageData,
} from "@/lib/conversation-row";
import {
  type GesteDeConversation,
  type QuiDeLaPage,
  gestesDuMenu,
  motDeRelvo,
} from "@/lib/conversation-page";
import { coutDIgnorer } from "@/lib/conversations";
import { MenuDeConversation } from "@/components/conversations/page-menu";
import { FeuilleDeConfirmation } from "@/components/shared/feuille-de-confirmation";
import { FeuilleDeMenu } from "@/components/shared/feuille-de-menu";
import { User } from "@/components/shared/picto";
import { useSourdine } from "@/hooks/use-sourdine";
import { AvisBadges } from "@/components/conversations/avis-badges";
import { TrouARelire } from "@/components/conversations/trou-a-relire";
import type { TrouData } from "@/lib/trou";
import { cn } from "@/lib/utils";

// LA PAGE D'UNE CONVERSATION (M42, planches `P-*`) — la fiche d'un sujet vue
// de l'autre côté : un fil, des tâches, des sujets. On y lit, on y décide et
// on y répond.
//
//   · L'EN-TÊTE, sans ciel (`page-entete.tsx`) : à qui l'on parle, par quelle
//     boîte c'est arrivé, la nature posée par Relvo, et un mot de Relvo. Il
//     part avec la page ; défilée, elle en garde une bande collée, avec les
//     onglets (`layout/fiche-defilante.tsx`). Le rang n'y est plus.
//   · TROIS ONGLETS : Fil, Tâches, Sujets. L'onglet Sujets est LE SEUL ENDROIT
//     OÙ L'ON AFFECTE : « Ajouter à un sujet » y passe le fil en sélection.
//   · LE COMPOSER EST CELUI DU FIL : il est là qu'un sujet porte la
//     conversation ou non, et seulement dans l'onglet Fil — on ne répond pas
//     depuis une liste de tâches ou de sujets. Une conversation ignorée n'en a
//     pas : elle ne reçoit ni n'envoie.

export type Onglet = "fil" | "taches" | "sujets";

export type FicheData = {
  /** Ignorée : elle ne reçoit ni n'envoie. */
  ignoree: boolean;
  /** Sa boîte, en court : « contact@ », « WhatsApp ». */
  boite: string;
  nature: NatureCle | null;
  actualite: { title: string; summary: string } | null;
  genre: "personne" | "groupe" | "fil";
  contact: { id: string; name: string; company: string | null } | null;
  identifiant: string | null;
  sujets: SujetDeConversationData[];
  sansSujet: { messages: number; taches: number };
  /** E-mail avec une personne : les objets en cours, le dernier reçu en tête (M32.11). */
  objets: { cle: string; libelle: string }[];
};

/** Combien d'objets en cours se montrent d'emblée ; les autres sont derrière « Autres… ». */
const OBJETS_VISIBLES = 3;

export function ConversationDetail({
  conversationId,
  title,
  channelType,
  channelId,
  isGroup,
  participants,
  participantsRaw,
  externalThreadId,
  messages,
  backTo,
  folders,
  subjects,
  fiche,
  taches,
  ignore,
  gap = null,
  draftTaskId = null,
  decisionTasks = [],
  ongletInitial = "fil",
  dernierExpediteur = null,
}: {
  conversationId: string;
  title: string;
  channelType: string;
  /** Canal d'émission — cible d'envoi du composer. */
  channelId: string;
  isGroup: boolean;
  /** Tous les interlocuteurs du fil (≥1 pour un groupe actif). */
  participants: ConversationParticipant[];
  /** SET de destinataires externes (e-mail) — reply-all du composer. */
  participantsRaw: string[];
  /** Fil WhatsApp (chat_id) — cible d'envoi en messagerie. */
  externalThreadId: string | null;
  messages: ThreadMessageData[];
  backTo: string;
  /** Dossiers, pour ouvrir un sujet en attachant des messages. */
  folders: FolderOption[];
  /** Sujets ouverts où attacher des messages. */
  subjects: SubjectPickerOption[];
  fiche: FicheData;
  /** Les tâches de la conversation, ouvertes et faites. */
  taches: (TaskItemData & { subjectId?: string | null })[];
  /** Raison et auteur de l'ignorance, si la conversation est en sourdine. */
  ignore: IgnoreData | null;
  /** Conversation active dont le trou n'a pas été relu (M25.10), sinon null. */
  gap?: TrouData | null;
  /** « Répondre » depuis une tâche (M7.7) : Relvo rédige le brouillon pour cette tâche à l'ouverture. */
  draftTaskId?: string | null;
  /** Les tâches du fil qui portent des décisions (05 §3.1) : le formulaire sous le message qui les pose, ce qui a été décidé ensuite. */
  decisionTasks?: (SheetTask & { messageId: string | null })[];
  ongletInitial?: Onglet;
  /** Fil à plusieurs : celui qui a écrit en dernier — « Répondre à … » (M32.12). */
  dernierExpediteur?: RepondreA | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [onglet, setOnglet] = useState<Onglet>(ongletInitial);
  const [contactPrefill, setContactPrefill] = useState<ContactPrefill | null>(
    null,
  );

  const isEmail = channelType === "email";
  const ignoree = fiche.ignoree;
  const aPlusieurs = fiche.genre !== "personne";

  // ── Le sujet que porte un envoi ──
  // Depuis une tâche : le sien. Sinon AUCUN — la lecture range la réponse
  // comme tout message.
  const tacheDuBrouillon = draftTaskId
    ? (taches.find((t) => t.id === draftTaskId) ?? null)
    : null;
  const sujetDEnvoi = tacheDuBrouillon?.subjectId ?? null;

  // ── Le brouillon de Relvo (M7.7) ──
  // Rédigé à l'ouverture quand on arrive d'une tâche, réutilisé s'il existe,
  // régénérable, effaçable. Jamais envoyé seul : il se pose dans le composer.
  // Une tâche qui porte une décision sans réponse ne se rédige pas à
  // l'ouverture : son formulaire la pose d'abord, et lui seul demande le
  // brouillon. L'état compte À L'ARRIVÉE : figé une fois.
  const [redigerALArrivee] = useState(
    () =>
      Boolean(draftTaskId) &&
      !ignoree &&
      !decisionTasks.some(
        (t) =>
          t.id === draftTaskId &&
          t.status === "open" &&
          t.decisions.some((d) => d.reponse === null),
      ),
  );
  const [draft, setDraft] = useState<{
    loading: boolean;
    text: string | null;
    actionId: string | null;
    /** « Basé sur : … » — les sources citées par Relvo (05 §10.4). */
    sources: string[];
  }>({ loading: redigerALArrivee, text: null, actionId: null, sources: [] });
  const [draftFor, setDraftFor] = useState<string | null>(draftTaskId);
  const draftRequested = useRef(false);
  useEffect(() => {
    if (!draftTaskId || !redigerALArrivee || draftRequested.current) return;
    draftRequested.current = true;
    void prepareDraftAction(draftTaskId).then((res) => {
      if (res.ok) {
        setDraft({
          loading: false,
          text: res.data.contenu,
          actionId: res.data.actionId,
          sources: res.data.sources,
        });
      } else {
        setDraft({ loading: false, text: null, actionId: null, sources: [] });
        setDraftFor(null);
        toast.error(res.message);
      }
    });
  }, [draftTaskId, redigerALArrivee]);
  function regenerateDraft() {
    if (!draftFor) return;
    setDraft((d) => ({ ...d, loading: true }));
    void prepareDraftAction(draftFor, { regenerer: true }).then((res) => {
      if (res.ok) {
        setDraft({
          loading: false,
          text: res.data.contenu,
          actionId: res.data.actionId,
          sources: res.data.sources,
        });
      } else {
        setDraft((d) => ({ ...d, loading: false }));
        toast.error(res.message);
      }
    });
  }
  function clearDraft() {
    const id = draft.actionId;
    setDraft({ loading: false, text: null, actionId: null, sources: [] });
    if (id) void clearDraftAction(id);
  }

  // ── Répondre par e-mail (M32.11, M32.12) ──
  // Avec UNE PERSONNE, plusieurs objets s'enchaînent dans la conversation : le
  // composer est d'abord un bouton « Répondre », qui fait choisir DANS QUEL
  // OBJET — les objets en cours, le dernier reçu choisi d'avance, ou un nouvel
  // objet à taper. Depuis une tâche, l'objet du message qui l'a créée est
  // choisi d'avance. Dans un FIL À PLUSIEURS, l'objet est celui du fil : on
  // choisit seulement « à tous » ou « à l'expéditeur ».
  const emailPersonne = isEmail && fiche.genre === "personne";
  const emailFil = isEmail && fiche.genre === "fil";
  const objetDeLaTache = tacheDuBrouillon?.sourceMessageId
    ? (messages.find((m) => m.id === tacheDuBrouillon.sourceMessageId)?.objet ??
      null)
    : null;
  const [repondre, setRepondre] = useState(
    Boolean(draftTaskId) || !(emailPersonne || emailFil),
  );
  const [objet, setObjet] = useState<string | "nouveau">(() => {
    const cle = objetDeLaTache?.trim().toLowerCase();
    return (
      fiche.objets.find((o) => o.cle === cle)?.cle ??
      fiche.objets[0]?.cle ??
      "nouveau"
    );
  });
  const [nouvelObjet, setNouvelObjet] = useState("");
  const [tousLesObjets, setTousLesObjets] = useState(false);
  const [aQui, setAQui] = useState<"tous" | "expediteur">("tous");
  const objetChoisi = fiche.objets.find((o) => o.cle === objet) ?? null;

  const composerPlaceholder = isGroup
    ? "Répondre au groupe…"
    : emailFil
      ? aQui === "expediteur" && dernierExpediteur
        ? `Répondre à ${designer(dernierExpediteur)}…`
        : "Répondre à tous…"
      : emailPersonne
        ? objetChoisi
          ? `Re: ${objetChoisi.libelle}…`
          : "Votre message…"
        : `Répondre à ${fiche.contact?.name ?? participants[0]?.name ?? title}…`;

  // ── L'interlocuteur ──
  function openCreateForParticipant(p: ConversationParticipant) {
    const raw = p.raw?.trim() ?? null;
    setContactPrefill({
      name: p.name,
      email: isEmail ? raw : null,
      phone: isEmail ? null : (raw?.split("@")[0] ?? null),
    });
  }
  // Un appui : sa fiche s'il est connu, sinon la création pré-remplie.
  function tapParticipant(p: ConversationParticipant) {
    if (p.contactId) {
      const from = encodeURIComponent(`/conversations/${conversationId}`);
      router.push(`/contacts/${p.contactId}?from=${from}`);
      return;
    }
    openCreateForParticipant(p);
  }
  // ── L'envoi ──
  // E-mail : à tous les destinataires du fil ; messagerie : dans le fil.
  async function handleSend(text: string) {
    const subjectId = sujetDEnvoi;
    if (isEmail) {
      const set =
        participantsRaw.length > 0
          ? participantsRaw
          : participants.map((p) => p.raw).filter((r): r is string => !!r);
      // Dans un fil à plusieurs : à tous, ou à celui qui vient d'écrire — la
      // réponse reste dans le fil, et le dit.
      const aUnSeul = emailFil && aQui === "expediteur" && dernierExpediteur;
      const destinataires = aUnSeul ? [dernierExpediteur.adresse] : set;
      if (destinataires.length === 0) {
        toast.error("Aucun destinataire pour répondre.");
        return false;
      }
      const neuf = emailPersonne && objet === "nouveau";
      if (neuf && !nouvelObjet.trim()) {
        toast.error("Donnez un objet à cet e-mail.");
        return false;
      }
      // L'objet de la réponse vient du FIL (« Re: <objet> »), jamais du titre
      // du sujet (PITFALLS.md #50) ; avec une personne, de l'objet choisi.
      const res = await sendEmailReplyAction({
        subjectId,
        channelId,
        conversationId,
        to: destinataires.map((identifier) => ({ identifier })),
        body: text,
        ...(neuf
          ? { nouvelObjet: nouvelObjet.trim() }
          : emailPersonne && objetChoisi
            ? { objet: objetChoisi.cle }
            : {}),
      });
      if (!res.ok) {
        toast.error(res.message);
        return false;
      }
      toast.success(
        aUnSeul
          ? `E-mail envoyé à ${designer(dernierExpediteur)} seulement`
          : aPlusieurs
            ? "E-mail envoyé à tous"
            : "E-mail envoyé",
      );
      if (neuf) {
        setNouvelObjet("");
        setRepondre(false);
      }
    } else {
      if (!externalThreadId) {
        toast.error("Fil de messagerie introuvable.");
        return false;
      }
      const res = await sendWhatsAppReplyAction({
        subjectId,
        channelId,
        chatId: externalThreadId,
        // La conversation ouverte reçoit la réponse — pas « la première du
        // fil », qui peut être un fantôme (PITFALLS #75).
        conversationId,
        body: text,
      });
      if (!res.ok) {
        toast.error(res.message);
        return false;
      }
      toast.success(isGroup ? "Message envoyé au groupe" : "Message envoyé");
    }
    router.refresh();
    return true;
  }

  // ── Attacher des messages (M32.9) ──
  // Depuis l'onglet Sujets : le fil passe en sélection, les messages sans sujet
  // des derniers échanges cochés d'avance ; puis un sujet existant, ou nouveau.
  const [selection, setSelection] = useState<Set<string> | null>(null);
  const [choisirLeSujet, setChoisirLeSujet] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  function commencerLAttache() {
    // Ce que l'actualité n'a pas encore rangé : les messages sans sujet de la
    // fin du fil, en remontant jusqu'au premier message qui en porte un.
    const coches = new Set<string>();
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i]!.subject) break;
      coches.add(messages[i]!.id);
    }
    setSelection(coches);
    setOnglet("fil");
  }
  function basculer(id: string) {
    setSelection((s) => {
      if (!s) return s;
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  function attacher(
    cible:
      | { subjectId: string }
      | { nouveau: { title: string; folderId: string | null } },
  ) {
    if (!selection || selection.size === 0) return;
    startTransition(async () => {
      const res = await attacherMessagesAction({
        conversationId,
        messageIds: [...selection],
        ...cible,
      });
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      setShowCreate(false);
      setShowPicker(false);
      setSelection(null);
      setOnglet("sujets");
      toast.success(
        res.data.cree
          ? `Sujet ouvert — « ${res.data.title} »`
          : `Attaché à « ${res.data.title} »`,
      );
      router.refresh();
    });
  }

  // L'onglet demandé par l'URL (`?onglet=sujets`, le glissé de la liste) est
  // consommé une fois : un rafraîchissement ne le rejoue pas.
  const claimed = useRef(false);
  useEffect(() => {
    if (claimed.current || !searchParams.get("onglet")) return;
    claimed.current = true;
    router.replace(`/conversations/${conversationId}`, { scroll: false });
  }, [searchParams, conversationId, router]);

  // ── Le composer, ancré par-dessus le fil ──
  // Il grandit avec le brouillon : on mesure sa hauteur et le fil se réserve la
  // place, pour que les messages restent lisibles derrière.
  // On mesure SA BOÎTE ENTIÈRE, marges intérieures comprises : la barre
  // « Répondre » porte la réserve du bas de l'écran dans son padding, et la
  // mesure du seul contenu laissait le composer recouvrir la fin du fil.
  const composerLa = !ignoree && selection === null && onglet === "fil";
  const composerRef = useRef<HTMLDivElement>(null);
  const barreRef = useRef<HTMLDivElement>(null);
  const [composerHeight, setComposerHeight] = useState<number | null>(null);
  useEffect(() => {
    const el = composerRef.current ?? barreRef.current;
    if (!el) {
      setComposerHeight(null);
      return;
    }
    const mesurer = () => setComposerHeight(Math.ceil(el.offsetHeight));
    mesurer();
    const ro = new ResizeObserver(mesurer);
    ro.observe(el);
    return () => ro.disconnect();
  }, [composerLa, selection, repondre]);

  // Le fil s'ouvre EN BAS, sur le dernier message. Sauf quand on vient d'une
  // TÂCHE (« Voir le message ») : il s'ouvre sur le message qui l'a fait
  // naître, surligné le temps de le trouver.
  const messageDemande = searchParams.get("message");
  const finDuFil = useRef<HTMLDivElement>(null);
  const scrolled = useRef(false);
  useEffect(() => {
    if (scrolled.current || onglet !== "fil") return;
    if (composerLa && composerHeight === null) return;
    scrolled.current = true;
    const cible = messageDemande
      ? document.getElementById(`message-${messageDemande}`)
      : null;
    if (cible) {
      cible.scrollIntoView({ block: "center" });
      cible.classList.add("surligne");
      return;
    }
    const scroller = finDuFil.current?.closest("main");
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }, [composerLa, composerHeight, messageDemande, onglet]);

  // Ce que Relvo pose DANS le fil, sous la TÂCHE qu'il concerne (M32.7) : le
  // formulaire d'une décision à prendre, ce qui a été décidé pour une tâche
  // close, ou — pour une réponse sans décision — « Rédiger la réponse ».
  function rediger(taskId: string) {
    setDraftFor(taskId);
    setDraft({ loading: true, text: null, actionId: null, sources: [] });
    void prepareDraftAction(taskId).then((res) => {
      if (res.ok) {
        setDraft({
          loading: false,
          text: res.data.contenu,
          actionId: res.data.actionId,
          sources: res.data.sources,
        });
      } else {
        setDraft({ loading: false, text: null, actionId: null, sources: [] });
        setDraftFor(null);
        toast.error(res.message);
      }
    });
  }
  const duFil = new Set(taches.map((t) => t.id));
  const sous: Record<string, React.ReactNode> = {};
  const relvoTrailing: React.ReactNode[] = [];
  const relvoInset = isEmail ? "" : "mx-[18px] my-1";
  for (const t of decisionTasks) {
    const dansLeFil = duFil.has(t.id);
    const node =
      t.status === "done" ? (
        <DecisionRecord
          key={t.id}
          task={t}
          className={dansLeFil ? "" : relvoInset}
        />
      ) : (
        <DecisionSheet
          key={t.id}
          task={t}
          className={dansLeFil ? "" : relvoInset}
          onDraft={({ actionId, contenu, sources }) => {
            setDraftFor(t.id);
            setDraft({ loading: false, text: contenu, actionId, sources });
          }}
        />
      );
    if (dansLeFil) sous[t.id] = node;
    else relvoTrailing.push(node);
  }
  for (const t of taches) {
    // Une réponse attendue, sans décision à prendre : Relvo la rédige à la demande.
    if (
      sous[t.id] ||
      ignoree ||
      t.status === "done" ||
      t.replyConversationId !== conversationId
    ) {
      continue;
    }
    sous[t.id] = (
      <button
        key={t.id}
        type="button"
        onClick={() => rediger(t.id)}
        disabled={draft.loading}
        className="pressable inline-flex h-8 items-center self-start rounded-(--rayon-pilule) bg-relvo-pale px-3 text-[12px] font-medium text-relvo disabled:opacity-50"
      >
        Rédiger la réponse
      </button>
    );
  }

  // Un fil à plusieurs : ceux qui ont écrit, puis les destinataires qui n'ont
  // encore rien écrit.
  const connus = new Set(
    participants.map((p) => p.raw?.trim().toLowerCase()).filter(Boolean),
  );
  const tous: ConversationParticipant[] = isGroup
    ? participants
    : [
        ...participants,
        ...participantsRaw
          .filter((r) => !connus.has(r.trim().toLowerCase()))
          .map((r) => ({ name: r, contactId: null, raw: r })),
      ];
  const ouvertes = taches.filter((t) => t.status !== "done").length;

  // ── L'en-tête, et ce que la page en garde une fois défilée ──
  const qui: QuiDeLaPage = {
    genre: fiche.genre,
    titre: title,
    contact: fiche.contact,
    identifiant: fiche.identifiant,
    participants: isGroup ? participants.length : tous.length,
  };
  // Une conversation ignorée dit sa nature elle-même, avec qui l'a fait taire.
  const nature = ignoree ? null : fiche.nature;
  // ── Le menu (M42.9) : qui c'est, ranger, faire taire ──
  // L'interlocuteur d'une conversation avec une personne : sa fiche, sinon
  // celui que le fil nomme — de quoi l'enregistrer.
  const interlocuteur: ConversationParticipant | null = fiche.contact
    ? { name: fiche.contact.name, contactId: fiche.contact.id, raw: null }
    : (participants[0] ?? null);
  const gestes = gestesDuMenu({
    genre: fiche.genre,
    connu: Boolean(fiche.contact),
    ignoree,
  }).filter((g) => g !== "enregistrer" || interlocuteur !== null);
  const [participantsOuverts, setParticipantsOuverts] = useState(false);
  // Ignorer et réactiver sont les gestes de la liste (`useSourdine`) : même
  // bandeau, même « Annuler », même confirmation — seulement si un sujet en
  // cours s'en nourrit, et elle le nomme. On reste sur la page, qui dit son état.
  const sourdine = useSourdine(conversationId, title, {
    apres: () => router.refresh(),
  });
  const cout = coutDIgnorer(fiche.sujets.filter((s) => s.status === "open"));
  const [confirmeIgnorer, setConfirmeIgnorer] = useState(false);
  function geste(g: GesteDeConversation) {
    if (g === "contact" || g === "enregistrer") {
      if (interlocuteur) tapParticipant(interlocuteur);
    } else if (g === "participants") setParticipantsOuverts(true);
    else if (g === "ajouter") commencerLAttache();
    else if (g === "reactiver") sourdine.reactiver();
    else if (cout) setConfirmeIgnorer(true);
    else sourdine.ignorer();
  }
  // Un menu par place : l'en-tête, et la bande qui le remplace une fois défilé.
  const menu = () => (
    <MenuDeConversation titre={title} gestes={gestes} onGeste={geste} />
  );

  // Ouvrir un onglet ; depuis la bande collée, son volet commence juste sous
  // elle — que le geste vienne des onglets ou d'une étiquette du fil.
  const sousLaBandeRef = useRef<SousLaBande | null>(null);
  function ouvrir(v: Onglet) {
    sousLaBandeRef.current?.();
    setOnglet(v);
    if (v !== "fil") setSelection(null);
  }
  const rangee = (className: string) => (
    <SegTabs
      libelle="Contenu de la conversation"
      className={className}
      value={onglet}
      onValueChange={(v) => ouvrir(v as Onglet)}
      options={[
        { value: "fil", label: "Fil" },
        { value: "taches", label: "Tâches", count: ouvertes || undefined },
        {
          value: "sujets",
          label: "Sujets",
          count: fiche.sujets.length || undefined,
        },
      ]}
    />
  );
  // Ce que le bas de l'écran réserve : la zone de réponse (ou la barre de
  // sélection), mesurée — le fil reste lisible jusqu'à son dernier message.
  const reserve =
    composerLa || selection
      ? `${(composerHeight ?? 64) + 12}px`
      : "calc(24px + env(safe-area-inset-bottom))";

  return (
    <>
      <FicheDefilante
        sousLaBandeRef={sousLaBandeRef}
        // Le fond de la page suit l'onglet ouvert.
        motif={
          onglet === "fil"
            ? "conversations"
            : onglet === "taches"
              ? "taches"
              : "sujets"
        }
        entete={
          <EnteteDeConversation
            retour={backTo}
            action={menu()}
            qui={qui}
            boite={fiche.boite}
            canal={channelType}
            nature={nature}
            mot={ignoree ? null : motDeRelvo(fiche.actualite)}
            participants={
              // Un fil à plusieurs nomme ceux qui y parlent : un appui ouvre
              // la fiche, ou la crée.
              fiche.genre === "fil"
                ? tous.map((p, i) => (
                    <button
                      key={`${p.contactId ?? p.raw ?? p.name}-${i}`}
                      type="button"
                      onClick={() => tapParticipant(p)}
                      className={cn(PUCE_D_ENTETE, "px-3")}
                    >
                      <span className="truncate">{p.name}</span>
                    </button>
                  ))
                : null
            }
          >
            {ignoree ? (
              <div className="verre space-y-1.5 rounded-(--rayon-ligne) px-3.5 py-3 text-[13px] leading-[18px] text-encre">
                <AvisBadges ignore={ignore} canal={channelType} />
                {ignore?.note ? <p>{ignore.note}</p> : null}
              </div>
            ) : gap ? (
              // Le trou (M25.10) : rendue au travail, mais ce qu'elle a reçu
              // pendant qu'elle était ignorée n'a pas pu être relu.
              <TrouARelire conversationId={conversationId} trou={gap} />
            ) : null}
          </EnteteDeConversation>
        }
        reduit={
          <EnteteReduit
            retour={backTo}
            action={menu()}
            qui={qui}
            boite={fiche.boite}
            canal={channelType}
            nature={nature}
          />
        }
        rangee={rangee}
        reserve={reserve}
        voletClassName="pt-1"
      >
        {onglet === "fil" ? (
          <div>
            <ConversationThread
              messages={messages}
              channelType={channelType}
              genre={fiche.genre}
              taches={taches}
              selection={selection}
              onToggle={basculer}
              onSujets={() => ouvrir("sujets")}
              sous={sous}
              trailing={relvoTrailing}
            />
            <div ref={finDuFil} aria-hidden />
          </div>
        ) : onglet === "taches" ? (
          <OngletTaches taches={taches} />
        ) : (
          <OngletSujets
            conversationId={conversationId}
            sujets={fiche.sujets}
            sansSujet={fiche.sansSujet}
            ignoree={ignoree}
            onAttacher={commencerLAttache}
          />
        )}
      </FicheDefilante>

      {/* En bas, dans le fil : le composer — ou la barre de sélection pendant
          qu'on choisit les messages à attacher. Rien dans les onglets Tâches et
          Sujets, rien si la conversation est ignorée. */}
      {selection ? (
        <div
          ref={barreRef}
          className="absolute inset-x-0 bottom-0 z-30 bg-white px-4 pt-3 shadow-haut"
          style={{ paddingBottom: "max(env(safe-area-inset-bottom), 14px)" }}
        >
          <div className="flex items-center gap-2">
            <span className="flex-1 text-[13px] font-normal text-noir">
              {selection.size === 0
                ? "Cochez des messages"
                : `${selection.size} choisi${selection.size > 1 ? "s" : ""}`}
            </span>
            <button
              type="button"
              onClick={() => setSelection(null)}
              className="inline-flex items-center gap-1 rounded-(--rayon-pilule) border border-(--filet) px-3 py-2 text-[12.5px] font-medium text-noir active:bg-(--fond-puce)"
            >
              <X className="size-4" strokeWidth={2.4} />
              Annuler
            </button>
            <button
              type="button"
              disabled={selection.size === 0 || pending}
              onClick={() => setChoisirLeSujet(true)}
              className="inline-flex items-center gap-1.5 rounded-(--rayon-pilule) px-4 py-2 text-[13px] font-medium text-white active:opacity-90 disabled:opacity-40"
              style={{ background: "var(--degrade-relvo)" }}
            >
              <Check className="size-[17px]" strokeWidth={2.6} />
              Choisir le sujet
            </button>
          </div>
        </div>
      ) : composerLa && !repondre ? (
        // E-mail : on dit d'abord qu'on répond, et à qui — puis on écrit.
        <div
          ref={composerRef}
          className="absolute inset-x-0 bottom-0 z-30 flex gap-2 bg-white px-4 pt-3 shadow-haut"
          style={{ paddingBottom: "max(env(safe-area-inset-bottom), 14px)" }}
        >
          {emailFil ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setAQui("tous");
                  setRepondre(true);
                }}
                // À sa largeur : la place va à l'autre bouton, qui porte une adresse.
                className="pressable h-11 flex-none rounded-(--rayon-pilule) bg-relvo px-5 text-[14px] font-medium text-white"
              >
                Répondre à tous
              </button>
              {dernierExpediteur ? (
                <button
                  type="button"
                  onClick={() => {
                    setAQui("expediteur");
                    setRepondre(true);
                  }}
                  className="pressable flex h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-(--rayon-pilule) border border-relvo px-3 text-relvo"
                >
                  <span className="max-w-full truncate text-[14px] leading-[1.2] font-medium">
                    {boutonRepondreA(dernierExpediteur)}
                  </span>
                  {/* L'adresse sous le nom : c'est elle qui dit à qui ça part. */}
                  <span className="max-w-full truncate text-[11px] leading-[1.2] font-normal text-relvo/80">
                    {dernierExpediteur.adresse}
                  </span>
                </button>
              ) : null}
            </>
          ) : (
            <button
              type="button"
              onClick={() => setRepondre(true)}
              className="pressable h-11 flex-1 rounded-(--rayon-pilule) bg-relvo-pale text-[14px] font-medium text-relvo"
            >
              Répondre
            </button>
          )}
        </div>
      ) : composerLa ? (
        <div ref={composerRef} className="absolute inset-x-0 bottom-0 z-30">
          {emailPersonne ? (
            <div className="border-t border-(--filet) bg-white px-4 pt-2.5 pb-1">
              <div className="text-[12px] text-gris">Dans quel objet ?</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(tousLesObjets
                  ? fiche.objets
                  : fiche.objets.slice(0, OBJETS_VISIBLES)
                ).map((o) => (
                  <button
                    key={o.cle}
                    type="button"
                    aria-pressed={objet === o.cle}
                    onClick={() => setObjet(o.cle)}
                    className={cn(
                      "inline-flex h-8 max-w-full items-center rounded-(--rayon-pilule) border px-3 text-[12.5px]",
                      objet === o.cle
                        ? "border-relvo bg-relvo font-medium text-white"
                        : "border-(--filet) bg-white text-relvo",
                    )}
                  >
                    <span className="truncate">{o.libelle}</span>
                  </button>
                ))}
                {!tousLesObjets && fiche.objets.length > OBJETS_VISIBLES ? (
                  <button
                    type="button"
                    onClick={() => setTousLesObjets(true)}
                    className="inline-flex h-8 items-center rounded-(--rayon-pilule) border border-dashed border-(--gris-clair) px-3 text-[12.5px] text-relvo"
                  >
                    Autres…
                  </button>
                ) : null}
                <button
                  type="button"
                  aria-pressed={objet === "nouveau"}
                  onClick={() => setObjet("nouveau")}
                  className={cn(
                    "inline-flex h-8 items-center rounded-(--rayon-pilule) border px-3 text-[12.5px]",
                    objet === "nouveau"
                      ? "border-relvo bg-relvo font-medium text-white"
                      : "border-(--filet) bg-white text-relvo",
                  )}
                >
                  + Nouvel objet
                </button>
              </div>
              {objet === "nouveau" ? (
                <input
                  value={nouvelObjet}
                  onChange={(e) => setNouvelObjet(e.target.value)}
                  placeholder="Objet du nouvel e-mail"
                  aria-label="Objet du nouvel e-mail"
                  maxLength={200}
                  className="mt-2 w-full rounded-xl bg-(--fond-puce) px-3 py-2 text-[14px] outline-none"
                />
              ) : null}
            </div>
          ) : null}
          <RecipientComposer
            placeholder={composerPlaceholder}
            onSend={handleSend}
            draft={
              draftFor
                ? {
                    loading: draft.loading,
                    text: draft.text,
                    sources: draft.sources,
                    onRegenerate: regenerateDraft,
                    onClear: clearDraft,
                  }
                : null
            }
          />
        </div>
      ) : null}

      <ConversationTriageDialog
        open={choisirLeSujet}
        onOpenChange={setChoisirLeSujet}
        hasSubjects={subjects.length > 0}
        onCreate={() => {
          setChoisirLeSujet(false);
          setShowCreate(true);
        }}
        onLink={() => {
          setChoisirLeSujet(false);
          if (subjects.length === 0) {
            toast.info("Aucun sujet en cours où attacher ces messages.");
            return;
          }
          setShowPicker(true);
        }}
      />

      <SubjectCreateDialog
        open={showCreate}
        onOpenChange={setShowCreate}
        defaultTitle={fiche.actualite?.title ?? (aPlusieurs ? title : "")}
        folders={folders}
        pending={pending}
        onCreate={(input) =>
          attacher({
            nouveau: { title: input.title, folderId: input.folderId },
          })
        }
      />

      <SubjectPickerDialog
        open={showPicker}
        onOpenChange={setShowPicker}
        subjects={subjects}
        pending={pending}
        onSelect={(subjectId) => attacher({ subjectId })}
      />

      {/* Les participants d'un groupe : un appui ouvre la fiche, ou la crée. */}
      {participantsOuverts ? (
        <FeuilleDeMenu
          open
          onOpenChange={setParticipantsOuverts}
          titre="Participants"
          description="Ceux qui parlent dans cette conversation."
          lignes={participants.map((p, i) => ({
            cle: `${p.contactId ?? p.raw ?? p.name}-${i}`,
            mot: p.name,
            picto: User,
            onChoisir: () => {
              setParticipantsOuverts(false);
              tapParticipant(p);
            },
          }))}
        />
      ) : null}

      {cout ? (
        <FeuilleDeConfirmation
          open={confirmeIgnorer}
          onOpenChange={setConfirmeIgnorer}
          question="Ignorer cette conversation ?"
          phrase={cout}
          confirmer="Ignorer"
          garder="Garder la conversation"
          onConfirmer={() => {
            setConfirmeIgnorer(false);
            sourdine.ignorer();
          }}
        />
      ) : null}

      <ContactCreateDialog
        open={contactPrefill != null}
        onOpenChange={(o) => {
          if (!o) setContactPrefill(null);
        }}
        prefill={contactPrefill ?? {}}
      />
    </>
  );
}
