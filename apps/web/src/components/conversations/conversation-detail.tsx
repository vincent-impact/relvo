"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronDown, ChevronRight, X } from "lucide-react";
import {
  type Picto,
  ChatsCircle,
  Envelope,
  ListChecks,
  Tray,
  Users,
  WhatsappLogo,
} from "@/components/shared/picto";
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
import { RelvoHeader } from "@/components/layout/relvo-header";
import { Screen } from "@/components/layout/screen";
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
import { initialsFor } from "@/lib/display";
import { boutonRepondreA, designer, type RepondreA } from "@/lib/repondre-a";
import { guessContactKind } from "@/lib/contact-avatar";
import { ContactAvatarIcon } from "@/components/contacts/contact-avatar-icon";
import {
  ContactCreateDialog,
  type ContactPrefill,
} from "@/components/contacts/contact-create-dialog";
import {
  type IgnoreData,
  type NatureCle,
  type ThreadMessageData,
  libelleDeNature,
} from "@/lib/conversation-row";
import { AvisDuFil } from "@/components/conversations/avis-badges";
import { TrouARelire } from "@/components/conversations/trou-a-relire";
import type { TrouData } from "@/lib/trou";
import { cn } from "@/lib/utils";

// LA PAGE D'UNE CONVERSATION (M32.3 à M32.5, M32.8 à M32.10) — la fiche d'un
// sujet vue de l'autre côté : un fil, des tâches, des sujets.
//
//   · L'EN-TÊTE dit à qui l'on parle : le contact (un appui ouvre sa fiche),
//     son entreprise, le canal et son identifiant. Un groupe ou un fil à
//     plusieurs déplie ses participants.
//   · LA ZONE DE LECTURE RAPIDE, sur le ciel : le rang et la nature, puis
//     l'actualité — de quoi parlent les derniers échanges.
//   · TROIS ONGLETS : Fil, Tâches, Sujets, chacun avec son pictogramme. L'onglet
//     Sujets est LE SEUL ENDROIT OÙ L'ON AFFECTE : « Ajouter à un sujet » y
//     passe le fil en sélection. Sous eux le corps est blanc : le ciel s'arrête
//     au bord des onglets, il ne reprend pas dans ce qui défile.
//   · LE COMPOSER EST CELUI DU FIL : il est là qu'un sujet porte la
//     conversation ou non, et seulement dans l'onglet Fil — on ne répond pas
//     depuis une liste de tâches ou de sujets. Une conversation ignorée n'en a
//     pas : elle ne reçoit ni n'envoie.

const CHANNEL_ICON: Record<string, Picto> = {
  email: Envelope,
  whatsapp: WhatsappLogo,
};
const CHANNEL_LABEL: Record<string, string> = {
  email: "E-mail",
  whatsapp: "WhatsApp",
};

export type Onglet = "fil" | "taches" | "sujets";

export type FicheData = {
  rang: "a_traiter" | "a_classer" | "ignoree";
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

const RANG: Record<FicheData["rang"], string> = {
  a_traiter: "À traiter",
  a_classer: "À classer",
  ignoree: "Ignorée",
};

const PUCE_CIEL =
  "inline-flex h-6 items-center rounded-(--rayon-pilule) px-2.5 text-[12px] font-medium";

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
  const ChannelIcon = CHANNEL_ICON[channelType] ?? Envelope;
  const channelLabel = CHANNEL_LABEL[channelType] ?? "Messagerie";
  const ignoree = fiche.rang === "ignoree";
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
  const premier: ConversationParticipant | null = fiche.contact
    ? { name: fiche.contact.name, contactId: fiche.contact.id, raw: null }
    : (participants[0] ?? null);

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

  // Les participants d'un groupe ou d'un fil à plusieurs sont REPLIÉS : vingt
  // personnes surchargeraient le ciel. Un appui sur le sélecteur les déplie.
  const [membersOpen, setMembersOpen] = useState(false);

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
  // La zone de lecture n'a de cadre que si elle a quelque chose à dire.
  const aLire = ignoree || fiche.actualite !== null;
  const kind = guessContactKind({
    isGroup,
    name: premier?.name ?? title,
    raw: premier?.raw ?? null,
  });

  return (
    <>
      {/* Le ciel reste VISIBLE, hors du défilement : le retour, l'interlocuteur
          et les onglets sont toujours à portée. */}
      <div className="relative z-20 flex-none">
        <RelvoHeader
          back={backTo}
          titleFull
          title={title}
          tail={false}
          className="pb-[42px]"
        >
          <div className="space-y-2 pt-1">
            {/* À qui l'on parle : le contact, son entreprise, le canal. */}
            {aPlusieurs ? (
              <button
                type="button"
                onClick={() => setMembersOpen((o) => !o)}
                aria-expanded={membersOpen}
                className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white/12 px-2.5 text-[12.5px] font-medium text-white active:bg-white/25"
              >
                {isGroup ? (
                  <Users className="size-[13px]" />
                ) : (
                  <ChannelIcon className="size-[13px]" />
                )}
                {isGroup
                  ? `${participants.length} membre${participants.length > 1 ? "s" : ""}`
                  : `${tous.length} participant${tous.length > 1 ? "s" : ""}`}
                <ChevronDown
                  className={cn(
                    "size-3.5 text-white/70 transition-transform",
                    membersOpen && "rotate-180",
                  )}
                  strokeWidth={2.4}
                  aria-hidden
                />
              </button>
            ) : (
              <div className="flex items-center gap-2.5">
                {premier ? (
                  <button
                    type="button"
                    onClick={() => tapParticipant(premier)}
                    aria-label={
                      premier.contactId
                        ? "Voir le contact"
                        : "Enregistrer ce contact"
                    }
                    className="chiffre relative grid size-9 flex-none place-items-center rounded-full bg-white text-[13px] text-relvo before:absolute before:-inset-1 before:content-[''] active:opacity-80"
                  >
                    {premier.contactId ? (
                      (initialsFor(premier.name) ?? "?")
                    ) : (
                      <ContactAvatarIcon kind={kind} className="size-[17px]" />
                    )}
                  </button>
                ) : null}
                <div className="min-w-0 flex-1 text-[12.5px] leading-4 text-white/90">
                  {fiche.contact?.company ? (
                    <div className="truncate font-medium text-white">
                      {fiche.contact.company}
                    </div>
                  ) : null}
                  <div className="flex items-center gap-1.5">
                    <ChannelIcon
                      className="size-[13px] flex-none"
                      aria-label={channelLabel}
                    />
                    <span className="truncate">
                      {fiche.identifiant ?? channelLabel}
                    </span>
                  </div>
                </div>
                {premier && !premier.contactId ? (
                  <button
                    type="button"
                    onClick={() => openCreateForParticipant(premier)}
                    className="h-7 flex-none rounded-full border border-white/35 px-2.5 text-[12px] font-medium whitespace-nowrap text-white active:bg-white/10"
                  >
                    Enregistrer
                  </button>
                ) : null}
              </div>
            )}

            {aPlusieurs && membersOpen ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {tous.map((p, i) => (
                  <button
                    key={`${p.contactId ?? p.raw ?? p.name}-${i}`}
                    type="button"
                    onClick={() => tapParticipant(p)}
                    className="inline-flex h-7 max-w-full min-w-0 items-center gap-1.5 rounded-full bg-white/12 pr-2 pl-1 text-[12.5px] font-medium text-white active:bg-white/20"
                  >
                    <span className="chiffre grid size-5 flex-none place-items-center rounded-full bg-white/25 text-[11px]">
                      {p.contactId ? (
                        (initialsFor(p.name) ?? "?")
                      ) : (
                        <ContactAvatarIcon
                          kind={guessContactKind({ name: p.name, raw: p.raw })}
                          className="size-[12px]"
                        />
                      )}
                    </span>
                    <span className="truncate">{p.name}</span>
                    {p.contactId ? (
                      <ChevronRight
                        className="size-3.5 flex-none text-white/55"
                        strokeWidth={2.2}
                        aria-hidden
                      />
                    ) : null}
                  </button>
                ))}
              </div>
            ) : null}

            {/* LA ZONE DE LECTURE RAPIDE : le rang et la nature, puis
                l'actualité. Ignorée : qui l'a fait taire, et ce qu'elle
                n'importe plus. */}
            <div
              className={cn(
                aLire &&
                  "rounded-xl border border-white/15 bg-white/10 px-3 py-2.5",
              )}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={cn(
                    PUCE_CIEL,
                    fiche.rang === "a_traiter"
                      ? "bg-white text-relvo"
                      : "bg-white/20 text-white",
                  )}
                >
                  {RANG[fiche.rang]}
                </span>
                {fiche.nature ? (
                  <span className={cn(PUCE_CIEL, "bg-white/20 text-white")}>
                    {libelleDeNature(fiche.nature, channelType)}
                  </span>
                ) : null}
              </div>
              {ignoree ? (
                <div className="mt-2">
                  <AvisDuFil ignore={ignore} canal={channelType} />
                </div>
              ) : fiche.actualite ? (
                <>
                  <div className="mt-2 text-[15px] leading-5 font-medium text-white">
                    {fiche.actualite.title}
                  </div>
                  {fiche.actualite.summary ? (
                    <p className="mt-1 text-[13px] leading-[18px] text-white/90">
                      {fiche.actualite.summary}
                    </p>
                  ) : null}
                </>
              ) : null}
            </div>

            {/* Le trou (M25.10) : rendue au travail, mais ce qu'elle a reçu
                pendant qu'elle était ignorée n'a pas pu être relu. */}
            {gap ? (
              <TrouARelire conversationId={conversationId} trou={gap} />
            ) : null}
          </div>
        </RelvoHeader>
        <SegTabs
          overlap
          fort
          value={onglet}
          onValueChange={(v) => {
            setOnglet(v as Onglet);
            if (v !== "fil") setSelection(null);
          }}
          options={[
            { value: "fil", label: "Fil", icon: ChatsCircle },
            {
              value: "taches",
              label: "Tâches",
              icon: ListChecks,
              count: ouvertes || undefined,
            },
            {
              value: "sujets",
              label: "Sujets",
              icon: Tray,
              count: fiche.sujets.length || undefined,
            },
          ]}
        />
      </div>

      <Screen
        entree
        // Le fond de la page suit l'onglet ouvert.
        motif={
          onglet === "fil"
            ? "conversations"
            : onglet === "taches"
              ? "taches"
              : "sujets"
        }
        bottomInset={
          composerLa || selection ? composerHeight : onglet === "fil" ? 64 : 24
        }
      >
        {onglet === "fil" ? (
          <>
            <ConversationThread
              messages={messages}
              channelType={channelType}
              genre={fiche.genre}
              taches={taches}
              selection={selection}
              onToggle={basculer}
              onSujets={() => setOnglet("sujets")}
              sous={sous}
              trailing={relvoTrailing}
            />
            <div ref={finDuFil} aria-hidden />
          </>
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
      </Screen>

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
