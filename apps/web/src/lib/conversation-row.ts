import type {
  ChannelType,
  ConversationFilter,
  ConversationListItem,
  ConversationMessageItem,
  ConversationTriage,
  PresenceDeSujet,
  UnimportedGap,
} from "@relvo/db";
import type { EtatPiece } from "@/lib/pieces";
import type { TrouData } from "@/lib/trou";
import { formatRelative } from "@/lib/display";

// ── Ce que Relvo a conclu sur un fil (M7) ───────────────────────────────────
// La NATURE : de quoi il s'agit (professionnel, publicité…). Les mots sont ceux
// de l'utilisateur, en un seul endroit, jamais ceux du modèle ni de la base :
// « bruit » ne s'affiche nulle part.

export const SANS_AVIS = "Sans avis";

/** La nature que Relvo pose sur une conversation — miroir de `TriageNature`. */
export type NatureCle = NonNullable<ConversationTriage["nature"]>;

export const NATURE_LABELS: Record<NatureCle, string> = {
  professional: "Professionnel",
  personal: "Personnel",
  advertising: "Publicité",
  automatic: "E-mail automatique",
  unwanted: "Indésirable",
};

/**
 * La nature, dite pour le canal de la conversation. « Automatique » tout seul
 * ne disait pas quoi : sur un e-mail c'est un « E-mail automatique » ; sur un
 * fil de messagerie — une notification de livraison, un code de connexion —
 * un « Message automatique ». Les autres natures se disent pareil partout.
 */
export function libelleDeNature(nature: NatureCle, canal: string): string {
  if (nature === "automatic" && canal !== "email") return "Message automatique";
  return NATURE_LABELS[nature];
}

/**
 * L'ignorance, prête à afficher : QUI a ignoré, et la nature que Relvo avait
 * posée — elle reste vraie quand c'est l'utilisateur qui a ignoré.
 */
export type IgnoreData = {
  byRelvo: boolean;
  nature: NatureCle | null;
  note: string | null;
  /** Ce que la conversation n'importe plus depuis qu'elle est ignorée (M25.10) — dit en tête du fil. */
  unimported: TrouData | null;
};

/** Le compte de ce qui n'a pas été importé, la date prête à lire. */
export function toTrouData(u: UnimportedGap | null): TrouData | null {
  if (!u) return null;
  return {
    count: u.count,
    since:
      u.since?.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
        timeZone: "Europe/Paris",
      }) ?? null,
  };
}

export function toIgnoreData(
  i: ConversationListItem["ignore"],
  triage: ConversationTriage | null,
  unimported: UnimportedGap | null = null,
): IgnoreData | null {
  if (!i) return null;
  return {
    byRelvo: i.by === "ai",
    nature: triage?.nature ?? null,
    note: i.note,
    unimported: toTrouData(unimported),
  };
}

/** Taille de page de la liste Conversations (scroll infini). */
export const CONVERSATIONS_PAGE_SIZE = 50;

// Donnée d'affichage d'une ligne de /conversations — entièrement SÉRIALISABLE
// (aucune Date), pour traverser la frontière Server Action → client lors du
// scroll infini. Le temps est préformaté côté serveur ; le client reste
// purement présentationnel. Même contrat que `message-row.ts`.

export type ConversationRowData = {
  id: string;
  title: string;
  preview: string;
  /** Horodatage relatif préformaté (« 35 min », « hier », « 12 juin »). */
  time: string;
  channelType: string;
  /** Sa boîte, en court : « WhatsApp », « rh@ ». */
  boite: string;
  type: string;
  /** Contact rattaché (null = non enregistré → avatar icône + création). */
  contactId: string | null;
  interlocutorName: string | null;
  interlocutorRaw: string | null;
  unreadCount: number;
  /** Le dirigeant y est mentionné dans un message non lu (M29.2). */
  mentioned: boolean;
  ignored: boolean;
  /** Les sujets en cours de la conversation : un badge de couleur chacun
   *  (M32.2), et ils nomment la confirmation avant d'ignorer. */
  sujets: {
    id: string;
    title: string;
    folderSlug: string | null;
    folderColor: string | null;
  }[];
  /** La tâche qui attend, par son intitulé — la plus pressante de la conversation. */
  tache: string | null;
  /** Avec une personne, un groupe de messagerie, ou un fil d'e-mails à plusieurs. */
  genre: "personne" | "groupe" | "fil";
  /** Fil à plusieurs : ses participants, par leur nom. */
  participants: string[];
  /** Raison et auteur de l'ignorance (filtre « Ignorées »), sinon null. */
  ignore: IgnoreData | null;
};

/** Une étiquette de la ligne d'une conversation ignorée. */
export type EtiquetteDIgnoree = {
  mot: string;
  ton: "moi" | "relvo" | "neutre";
};

/**
 * Ce qu'une conversation ignorée dit d'elle (M41.2, planche `C-Formes`) :
 * ignorée par l'utilisateur, elle le dit, puis la nature que Relvo lui avait
 * donnée s'il y en a une ; ignorée par Relvo, sa nature seule — c'est elle
 * qui l'a fait taire —, et « Sans avis » quand il n'en a posé aucune.
 */
export function etiquettesDIgnoree(
  ignore: IgnoreData,
  canal: string,
): EtiquetteDIgnoree[] {
  const nature: EtiquetteDIgnoree | null = ignore.nature
    ? { mot: libelleDeNature(ignore.nature, canal), ton: "relvo" }
    : null;
  if (!ignore.byRelvo) {
    return [
      { mot: "Ignorée par vous", ton: "moi" },
      ...(nature ? [nature] : []),
    ];
  }
  return [nature ?? { mot: SANS_AVIS, ton: "neutre" }];
}

/** Ce que la seconde ligne dit après la boîte : les participants d'un fil, sinon le dernier message. */
export const apercuDeLigne = (
  row: Pick<ConversationRowData, "genre" | "participants" | "preview">,
) =>
  row.genre === "fil" && row.participants.length > 0
    ? row.participants.join(", ")
    : row.preview;

/** Combien de sujets une ligne nomme avant de compter le reste. */
export const SUJETS_NOMMES = 3;

export function toConversationRowData(
  item: ConversationListItem,
): ConversationRowData {
  return {
    id: item.id,
    title: item.title,
    preview: item.preview,
    time: formatRelative(item.lastMessageAt) ?? "",
    channelType: item.channelType,
    boite: item.boite,
    type: item.type,
    contactId: item.contactId,
    interlocutorName: item.interlocutorName,
    interlocutorRaw: item.interlocutorRaw,
    unreadCount: item.unreadCount,
    mentioned: item.mentioned,
    ignored: item.status === "ignored",
    sujets: item.sujets,
    tache: item.tache?.title ?? null,
    genre: item.genre,
    participants: item.participants,
    ignore: toIgnoreData(item.ignore, item.triage, item.unimported),
  };
}

// ── Fil d'une conversation ──────────────────────────────────────────────────

export type ThreadMessageData = {
  id: string;
  direction: "incoming" | "outgoing";
  senderName: string;
  content: string;
  /** Corps HTML d'un e-mail (rendu isolé), ou null → repli texte. */
  contentHtml: string | null;
  time: string;
  /** L'objet de l'e-mail, sans ses « Re: » — il coiffe l'e-mail dans la conversation d'une personne. */
  objet: string | null;
  /** Reçu et pas encore lu à l'ouverture : il s'ouvre déplié. */
  nonLu: boolean;
  /** Dans un fil à plusieurs : « à Julie seulement », quand il n'est pas parti à tous. */
  aQui: string | null;
  /** Sujet couvrant ce message — porte AUSSI la matière du cordon (domaine). */
  subject: {
    id: string;
    reference: string;
    title: string;
    folder: { slug: string; color: string | null; icon: string | null } | null;
  } | null;
  /** TOUTES les pièces du message, dans l'ordre où elles sont arrivées. */
  attachments: {
    id: string;
    name: string;
    label: string | null;
    mimeType: string | null;
    /** Où en est la pièce (M25.3) : stockée, gardée en référence, trace… */
    etat: EtatPiece;
    vignette: string | null;
    taille: number | null;
  }[];
};

export function toThreadMessageData(
  m: ConversationMessageItem,
): ThreadMessageData {
  return {
    id: m.id,
    direction: m.direction,
    senderName: m.senderName,
    content: m.content ?? "",
    contentHtml: m.contentHtml,
    time: formatRelative(m.sentAt) ?? "",
    objet:
      m.subjectLine
        ?.replace(
          /^(\s*(re|ré|rep|rép|fw|fwd|tr|aw|rv)\s*(\[\d+\])?\s*[:：]\s*)+/i,
          "",
        )
        .trim() || null,
    nonLu: m.direction === "incoming" && !m.read,
    aQui: null,
    subject: m.subject,
    // Toutes : la conversation est la seule surface où un message se lit, une
    // pièce qui n'y paraît pas n'existe nulle part pour le dirigeant.
    attachments: m.attachments,
  };
}

// ── Filtres portés par l'URL ────────────────────────────────────────────────
// L'URL est la source de vérité : la page reste LINKABLE, le retour arrière
// retrouve le bon onglet, et c'est la base qui filtre — pas le navigateur.
//
// LE GRAND SÉLECTEUR (M32.1) a trois positions : À TRAITER (la conversation
// porte une tâche ouverte), À CLASSER (toutes les autres), IGNORÉES. Les
// anciens liens `?filtre=sans-sujet` et `?filtre=suivies` mènent à « à classer ».

export const CONVERSATION_FILTER_SLUGS = {
  "a-traiter": "a_traiter",
  "a-classer": "a_classer",
  ignorees: "ignored",
} as const satisfies Record<string, ConversationFilter>;

export type ConversationFilterSlug = keyof typeof CONVERSATION_FILTER_SLUGS;

const ANCIENS_FILTRES: Record<string, ConversationFilterSlug> = {
  "sans-sujet": "a-classer",
  suivies: "a-classer",
};

export function parseFilterSlug(raw?: string | null): ConversationFilterSlug {
  if (raw && raw in CONVERSATION_FILTER_SLUGS)
    return raw as ConversationFilterSlug;
  return (raw && ANCIENS_FILTRES[raw]) || "a-traiter";
}

// LE SÉLECTEUR FIN croise le canal (`?canal=`), la nature (`?nature=`) et la
// présence d'un sujet en cours (`?sujet=`).
export const CONVERSATION_CHANNEL_SLUGS = {
  tous: undefined,
  email: "email",
  whatsapp: "whatsapp",
} as const satisfies Record<string, ChannelType | undefined>;

export type ConversationChannelSlug = keyof typeof CONVERSATION_CHANNEL_SLUGS;

export function parseChannelSlug(raw?: string | null): ConversationChannelSlug {
  return raw && raw in CONVERSATION_CHANNEL_SLUGS
    ? (raw as ConversationChannelSlug)
    : "tous";
}

export const CONVERSATION_NATURE_SLUGS = {
  toutes: undefined,
  professionnel: "professional",
  personnel: "personal",
  publicite: "advertising",
  automatique: "automatic",
  indesirable: "unwanted",
} as const satisfies Record<string, NatureCle | undefined>;

export type ConversationNatureSlug = keyof typeof CONVERSATION_NATURE_SLUGS;

export function parseNatureSlug(raw?: string | null): ConversationNatureSlug {
  return raw && raw in CONVERSATION_NATURE_SLUGS
    ? (raw as ConversationNatureSlug)
    : "toutes";
}

export const CONVERSATION_SUJET_SLUGS = {
  tous: undefined,
  avec: "avec",
  sans: "sans",
} as const satisfies Record<string, PresenceDeSujet | undefined>;

export type ConversationSujetSlug = keyof typeof CONVERSATION_SUJET_SLUGS;

export function parseSujetSlug(raw?: string | null): ConversationSujetSlug {
  return raw && raw in CONVERSATION_SUJET_SLUGS
    ? (raw as ConversationSujetSlug)
    : "tous";
}

/**
 * « À qui » est parti chaque e-mail d'un FIL À PLUSIEURS (M32.6) : rien quand
 * il est parti à tous, « à Julie seulement » sinon. Un message dont les
 * destinataires n'ont pas été gardés ne dit rien — on ne devine pas.
 */
export function avecDestinataires(
  messages: ThreadMessageData[],
  source: readonly ConversationMessageItem[],
  participants: readonly string[],
  nomDe: (adresse: string) => string,
): ThreadMessageData[] {
  if (participants.length < 2) return messages;
  const tous = participants.map((p) => p.trim().toLowerCase());
  return messages.map((m, i) => {
    const s = source[i]!;
    if (s.recipients.length === 0) return m;
    const expediteur = s.senderRaw?.trim().toLowerCase() ?? null;
    const vus = new Set(s.recipients.map((r) => r.trim().toLowerCase()));
    const atteints = tous.filter((p) => vus.has(p));
    const presents = tous.filter((p) => vus.has(p) || p === expediteur);
    if (presents.length >= tous.length) return m;
    return {
      ...m,
      aQui:
        atteints.length === 0
          ? "à vous seulement"
          : `à ${atteints.map(nomDe).join(", ")} seulement`,
    };
  });
}
