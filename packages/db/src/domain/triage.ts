import { z } from "zod";
import {
  Actor,
  ConversationStatus,
  IgnoreReason,
  SubjectStatus,
  TriageConfidence,
  TriageNature,
  TriageVerdict,
} from "../generated/prisma/enums";
import type { Prisma } from "../generated/prisma/client";
import type { TenantDb, Tx } from "../tenant";
import { DomainError } from "./errors";
import { loadFolderTree, presentationDe } from "./folders";
import { EVENT_TYPES, logEvent } from "./events";
import { natureATenir } from "./fiche-conversation";

// L'AVIS ET LE COMPTEUR (M7, tranche 4) — ce que Relvo écrit sur une
// conversation quand il l'a lue (son avis : action, nature, confiance, raison),
// ce que la base sait d'un expéditeur sans appel, et le compteur de
// l'inférence. La lecture elle-même (filtre déterministe, appel au modèle,
// décision) vit dans l'application, unique consommateur de l'inférence ; ici
// ne vivent que les lectures et les écritures, testées contre la base.
//
// Deux règles tenues ici, et nulle part ailleurs :
//   1. Les PROJECTIONS poussées au modèle sont explicites, champ par champ —
//      jamais une entité Prisma (même réflexe que les types du module de
//      contexte, côté application). Un champ ajouté en base n'entre pas dans un
//      prompt par accident.
//   2. Le journal est écrit à chaque sous-action (M7.14) et à chaque
//      sollicitation (M7.16), avec les clés de métadonnées posées ici, premier
//      écrivain (02, EventLog).

// L'interrupteur du compte (« l'assistant est-il actif ? ») vit dans
// `./accounts` : il gouverne plus que le tri.

// ─────────────────────────────────────────────────────────────
// Le profil de l'expéditeur — ce que la base sait de lui, sans appel
// ─────────────────────────────────────────────────────────────

/**
 * Le PROFIL DE L'EXPÉDITEUR — miroir structurel d'`ExpediteurContexte`
 * (application). Tout ce que la base sait de lui, SANS appel : c'est notre
 * meilleure information, et elle décide avant le modèle quand elle le peut
 * (05 §9.5), rétrécit ce qu'on lui montre, et pèse dans son avis.
 */
export type TriageSenderProfile = {
  adresse: string | null;
  /** Un contact du carnet porte cette adresse. */
  connu: boolean;
  nom: string | null;
  entreprise: string | null;
  /** Valeur de `ContactRole`, ou null. */
  role: string | null;
  /** Sujets nés de ses fils, tous statuts confondus. */
  sujetsParSesFils: number;
  sujetsValides: number;
  /** Le domaine le plus fréquent de ses sujets. */
  domaineHabituel: string | null;
  /** Ses conversations ignorées, par raison — l'antécédent qui fait taire une source (05 §9.5). */
  antecedentsTri: { raison: IgnoreReason; nombre: number }[];
  /** Ses sujets OUVERTS, avec l'attente : c'est ce qui fait rattacher sans appel. */
  sujetsEnCours: {
    reference: string;
    titre: string;
    enAttente: boolean;
    /** ISO 8601, ou null. */
    derniereActiviteLe: string | null;
  }[];
  /** Ses derniers sujets VALIDÉS — la fiche du contact les montre (05 §10.1). */
  sujetsValidesRecents: { reference: string; titre: string }[];
};

/** Derniers sujets validés d'un expéditeur poussés dans sa fiche. */
export const SENDER_VALIDATED_SUBJECTS_MAX = 5;

function displayContactName(c: {
  firstName: string | null;
  lastName: string;
}): string {
  return [c.firstName, c.lastName].filter(Boolean).join(" ");
}

/** Où-clause « les conversations de cet expéditeur », par contact si connu, sinon par adresse. */
function senderConversationsWhere(
  contactId: string | null,
  adresse: string | null,
): Prisma.ConversationWhereInput | null {
  if (contactId) {
    return { OR: [{ contactId }, { contactIds: { has: contactId } }] };
  }
  const a = adresse?.trim().toLowerCase();
  if (!a) return null;
  return {
    OR: [
      { interlocutorRaw: { equals: a, mode: "insensitive" } },
      { participantsRaw: { has: a } },
    ],
  };
}

/**
 * Le profil de l'expéditeur, en UNE requête sur ses conversations (la
 * courante exclue, quand il y en a une) : sujets nés de ses fils, domaine
 * habituel, ignorances par raison, sujets ouverts avec lui et leur attente,
 * derniers sujets validés. Sert à la lecture (par le fil) et au brouillon
 * (par le contact du sujet).
 */
export async function getSenderProfile(
  db: TenantDb,
  args: {
    /** Le fil en cours de tri, exclu du décompte ; null hors tri. */
    conversationId: string | null;
    contactId: string | null;
    adresse: string | null;
    contact?: {
      firstName: string | null;
      lastName: string;
      company: string | null;
      role: string | null;
    } | null;
  },
): Promise<TriageSenderProfile> {
  const where = senderConversationsWhere(args.contactId, args.adresse);
  const base: TriageSenderProfile = {
    adresse: args.adresse,
    connu: args.contactId !== null,
    nom: args.contact ? displayContactName(args.contact) : null,
    entreprise: args.contact?.company ?? null,
    role: args.contact?.role ?? null,
    sujetsParSesFils: 0,
    sujetsValides: 0,
    domaineHabituel: null,
    antecedentsTri: [],
    sujetsEnCours: [],
    sujetsValidesRecents: [],
  };
  if (!where) return base;

  const conversations = await db.conversation.findMany({
    where: args.conversationId
      ? { AND: [where, { id: { not: args.conversationId } }] }
      : where,
    select: {
      status: true,
      ignoreReason: true,
      subjects: {
        select: {
          subject: {
            select: {
              id: true,
              reference: true,
              title: true,
              status: true,
              waitingForReply: true,
              lastActivityAt: true,
              folderId: true,
              activityId: true,
            },
          },
        },
      },
    },
  });
  const tree = await loadFolderTree(db);

  const parRaison = new Map<IgnoreReason, number>();
  const sujets = new Map<
    string,
    (typeof conversations)[number]["subjects"][number]["subject"]
  >();
  for (const c of conversations) {
    if (c.status === ConversationStatus.ignored && c.ignoreReason) {
      parRaison.set(c.ignoreReason, (parRaison.get(c.ignoreReason) ?? 0) + 1);
    }
    for (const l of c.subjects) sujets.set(l.subject.id, l.subject);
  }
  // Le rangement habituel, par son chemin « Activité › Dossier ».
  const parDomaine = new Map<string, number>();
  for (const s of sujets.values()) {
    const chemin = presentationDe(tree, s.folderId, s.activityId)?.path;
    if (chemin) parDomaine.set(chemin, (parDomaine.get(chemin) ?? 0) + 1);
  }
  const domaineHabituel =
    [...parDomaine.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"),
    )[0]?.[0] ?? null;

  return {
    ...base,
    sujetsParSesFils: sujets.size,
    sujetsValides: [...sujets.values()].filter(
      (s) => s.status === SubjectStatus.validated,
    ).length,
    domaineHabituel,
    antecedentsTri: [...parRaison.entries()]
      .map(([raison, nombre]) => ({ raison, nombre }))
      .sort((a, b) => b.nombre - a.nombre || a.raison.localeCompare(b.raison)),
    sujetsEnCours: [...sujets.values()]
      .filter((s) => s.status === SubjectStatus.open)
      .sort((a, b) => a.reference.localeCompare(b.reference))
      .map((s) => ({
        reference: s.reference,
        titre: s.title,
        enAttente: s.waitingForReply,
        derniereActiviteLe: s.lastActivityAt?.toISOString() ?? null,
      })),
    sujetsValidesRecents: [...sujets.values()]
      .filter((s) => s.status === SubjectStatus.validated)
      .sort(
        (a, b) =>
          (b.lastActivityAt?.getTime() ?? 0) -
            (a.lastActivityAt?.getTime() ?? 0) ||
          b.reference.localeCompare(a.reference),
      )
      .slice(0, SENDER_VALIDATED_SUBJECTS_MAX)
      .map((s) => ({ reference: s.reference, titre: s.title })),
  };
}

// ─────────────────────────────────────────────────────────────
// Le verdict — écrit sur la conversation, journalisé (M7.14)
// ─────────────────────────────────────────────────────────────

/** Catégories de bruit que le tri a le droit de poser (contrainte en base : jamais les deux autres). */
/**
 * La raison d'ignorance qui dérive de la NATURE de l'avis, quand c'est Relvo
 * qui fait taire : c'est ce que l'utilisateur lit dans « Ignorées ».
 */
export const IGNORE_REASON_OF_NATURE: Record<TriageNature, IgnoreReason> = {
  advertising: IgnoreReason.advertising,
  automatic: IgnoreReason.automatic,
  personal: IgnoreReason.personal,
  unwanted: IgnoreReason.unwanted,
  professional: IgnoreReason.other,
};

export const recordTriageVerdictSchema = z.object({
  conversationId: z.uuid(),
  /** Le message qui a déclenché le tri — porte l'entrée de journal. */
  messageId: z.uuid(),
  /** L'ACTION : à traiter (matter), à considérer (uncertain), rien à faire (noise). */
  verdict: z.enum(TriageVerdict),
  /** La NATURE, toujours posée par le modèle ; le filtre déterministe ne connaît que la publicité. */
  nature: z.enum(TriageNature).optional().nullable(),
  confidence: z.enum(TriageConfidence),
  /** Une phrase, visible dans la liste à trier. */
  reason: z.string().trim().min(1).max(1000),
  /** D'où vient le verdict : du modèle, ou du filtre déterministe (zéro jeton). */
  source: z.enum(["model", "deterministic"]),
  /** La proposition d'origine, intégrale, conservée pour la boucle d'apprentissage (05 §9.1). */
  proposal: z.record(z.string(), z.unknown()).optional().nullable(),
  /** Nom de la règle déterministe qui a conclu, le cas échéant. */
  rule: z.string().trim().max(200).optional().nullable(),
});

export type RecordTriageVerdictInput = z.input<
  typeof recordTriageVerdictSchema
>;

const VERDICT_LABELS: Record<TriageVerdict, string> = {
  noise: "rien à faire",
  matter: "à traiter",
  uncertain: "à considérer",
};
const CONFIDENCE_LABELS: Record<TriageConfidence, string> = {
  high: "haute",
  medium: "moyenne",
  low: "basse",
};
const NATURE_LABELS: Record<TriageNature, string> = {
  professional: "professionnel",
  advertising: "publicité",
  automatic: "automatique",
  personal: "personnel",
  unwanted: "indésirable",
};

/**
 * Dépose l'avis de tri sur la conversation (le DERNIER avis, 02) et journalise
 * la proposition. L'avis ne conditionne rien : la conversation est rangée et
 * lisible quel qu'il soit. Tient aussi la SÉRIE de « rien à faire » sûrs
 * (M25.11) et la rend : un avis « rien à faire » en confiance haute l'allonge,
 * tout autre la remet à zéro. Et la NATURE TENUE de la conversation (M30.3) :
 * elle prend celle de l'avis, et reste ce qu'elle était quand il n'en porte pas.
 */
export async function recordTriageVerdict(
  db: TenantDb,
  input: RecordTriageVerdictInput,
) {
  const data = recordTriageVerdictSchema.parse(input);
  const nature = data.nature ?? null;
  const now = new Date();
  const rienASur =
    data.verdict === TriageVerdict.noise &&
    data.confidence === TriageConfidence.high;
  return db.$transaction(async (tx) => {
    const { count } = await tx.conversation.updateMany({
      where: { id: data.conversationId },
      data: {
        triageVerdict: data.verdict,
        triageNature: nature,
        triageConfidence: data.confidence,
        triageReason: data.reason,
        triagedAt: now,
        noiseStreak: rienASur ? { increment: 1 } : 0,
        // La nature TENUE suit celle de l'avis, sauf quand il n'en porte pas (M30.3).
        ...natureATenir(nature),
      },
    });
    if (count === 0)
      throw new DomainError("NOT_FOUND", "Conversation introuvable.");
    const label = nature
      ? `${VERDICT_LABELS[data.verdict]} · ${NATURE_LABELS[nature]}`
      : VERDICT_LABELS[data.verdict];
    await logEvent(tx as Tx, {
      entityType: "message",
      entityId: data.messageId,
      messageId: data.messageId,
      eventType: EVENT_TYPES.triageVerdict,
      title:
        data.source === "deterministic"
          ? `Tri : ${label} (règle, sans appel)`
          : `Tri : ${label} (confiance ${CONFIDENCE_LABELS[data.confidence]})`,
      description: data.reason,
      actor: Actor.ai,
      metadata: {
        conversationId: data.conversationId,
        verdict: data.verdict,
        nature,
        confidence: data.confidence,
        reason: data.reason,
        source: data.source,
        rule: data.rule ?? null,
        proposal: data.proposal ?? null,
      },
    });
    const apres = await tx.conversation.findFirst({
      where: { id: data.conversationId },
      select: { noiseStreak: true },
    });
    return { triagedAt: now, noiseStreak: apres?.noiseStreak ?? 0 };
  });
}

// ─────────────────────────────────────────────────────────────
// Le compteur — une entrée par sollicitation (M7.16), l'échec (M7.15)
// ─────────────────────────────────────────────────────────────

export const AI_SOLICITATION_METADATA_VERSION = 1;

export const logAiSolicitationSchema = z.object({
  sollicitation: z.string().trim().min(1).max(40),
  tier: z.string().trim().min(1).max(40),
  modele: z.string().trim().min(1).max(120),
  niveau: z.string().trim().min(1).max(20),
  jetons: z.object({
    entree: z.number().int().nonnegative(),
    cacheLecture: z.number().int().nonnegative(),
    cacheEcriture: z.number().int().nonnegative(),
    sortie: z.number().int().nonnegative(),
    raisonnement: z.number().int().nonnegative(),
  }),
  cout: z.object({
    eur: z.number().nonnegative(),
    usd: z.number().nonnegative(),
    version: z.string(),
  }),
  dureeMs: z.number().int().nonnegative(),
  reponseId: z.string().optional().nullable(),
  /**
   * Jetons estimés du préfixe stable poussé — ce que le cache aurait dû
   * relire (M7.13). Null quand le site d'appel ne l'a pas mesuré.
   */
  prefixeStable: z.number().int().nonnegative().optional().nullable(),
  /** Appel en lot (rattrapage, M7.19) : niveau de service « flex », coût remisé. */
  lot: z.boolean().optional(),
  /** Secondes d'audio transcrites (tier « transcription », M22) ; absent sur les autres tiers. */
  audioSecondes: z.number().nonnegative().optional().nullable(),
  /** Le message qui a déclenché l'appel — clé de l'idempotence. */
  messageId: z.uuid().optional().nullable(),
  conversationId: z.uuid().optional().nullable(),
  subjectId: z.uuid().optional().nullable(),
});

export type LogAiSolicitationInput = z.input<typeof logAiSolicitationSchema>;

/**
 * Consigne un appel au modèle : sollicitation, tier, niveau de raisonnement,
 * jetons d'entrée / cache / sortie / raisonnement, coût converti en euros par la
 * table de tarifs versionnée (05 §10.6). C'est ce compteur qui alimentera le
 * disjoncteur (M14.5), pas la facture du fournisseur.
 */
export async function logAiSolicitation(
  db: TenantDb,
  input: LogAiSolicitationInput,
) {
  const data = logAiSolicitationSchema.parse(input);
  return logEvent(db as Tx, {
    entityType: "system",
    entityId: data.conversationId ?? data.subjectId ?? data.messageId ?? null,
    messageId: data.messageId ?? null,
    subjectId: data.subjectId ?? null,
    eventType: EVENT_TYPES.iaSollicitation,
    title: `Sollicitation « ${data.sollicitation} » — ${data.modele}`,
    description: `${data.cout.eur.toFixed(5)} € · ${data.dureeMs} ms`,
    actor: Actor.ai,
    metadata: {
      version: AI_SOLICITATION_METADATA_VERSION,
      sollicitation: data.sollicitation,
      tier: data.tier,
      modele: data.modele,
      niveau: data.niveau,
      jetons: data.jetons,
      cout: data.cout,
      dureeMs: data.dureeMs,
      reponseId: data.reponseId ?? null,
      prefixeStable: data.prefixeStable ?? null,
      lot: data.lot ?? false,
      ...(data.audioSecondes != null
        ? { audioSecondes: data.audioSecondes }
        : {}),
      conversationId: data.conversationId ?? null,
    },
  });
}

// ─────────────────────────────────────────────────────────────
// Les échecs — un appel qui n'a pas rendu sa réponse (M21.3)
// ─────────────────────────────────────────────────────────────

export const logAiFailureSchema = z.object({
  sollicitation: z.string().trim().min(1).max(40),
  /** Le motif prévu (`entree-trop-longue`, `plafond-sortie`, …) ou `inconnu`. */
  motif: z.string().trim().min(1).max(40),
  detail: z.string().trim().max(500),
  tier: z.string().trim().max(40).optional().nullable(),
  messageId: z.uuid().optional().nullable(),
  conversationId: z.uuid().optional().nullable(),
  subjectId: z.uuid().optional().nullable(),
});

export type LogAiFailureInput = z.input<typeof logAiFailureSchema>;

/**
 * Consigne un appel au modèle qui a échoué (M21.3) : avant de partir ou
 * pendant la réponse. La lecture a déjà son entrée (`lecture_echouee`) ;
 * celle-ci est pour ce qui n'en avait pas — l'échange en tête —
 * et pour la fiche d'un compte, qui compte les tours en échec. La mesure d'un
 * appel parti et coûté se consigne À PART, par `logAiSolicitation`.
 */
export async function logAiFailure(db: TenantDb, input: LogAiFailureInput) {
  const data = logAiFailureSchema.parse(input);
  return logEvent(db as Tx, {
    entityType: "system",
    entityId: data.conversationId ?? data.subjectId ?? data.messageId ?? null,
    messageId: data.messageId ?? null,
    subjectId: data.subjectId ?? null,
    eventType: EVENT_TYPES.iaEchec,
    title: `Échec « ${data.sollicitation} » — ${data.motif}`,
    description: data.detail || null,
    actor: Actor.ai,
    metadata: {
      sollicitation: data.sollicitation,
      motif: data.motif,
      tier: data.tier ?? null,
      conversationId: data.conversationId ?? null,
    },
  });
}

export type AiFailureRow = {
  at: Date;
  sollicitation: string;
  motif: string;
  detail: string | null;
  tier: string | null;
  subjectId: string | null;
};

/** Les échecs d'un compte depuis une date, les plus récents d'abord. */
export async function listAiFailures(
  db: TenantDb,
  opts: { since: Date; limit?: number },
): Promise<AiFailureRow[]> {
  const rows = await db.eventLog.findMany({
    where: { eventType: EVENT_TYPES.iaEchec, createdAt: { gte: opts.since } },
    orderBy: { createdAt: "desc" },
    take: opts.limit ?? 50,
    select: {
      createdAt: true,
      description: true,
      metadata: true,
      subjectId: true,
    },
  });
  return rows.map((e) => {
    const m = (e.metadata ?? {}) as Record<string, unknown>;
    return {
      at: e.createdAt,
      sollicitation: typeof m.sollicitation === "string" ? m.sollicitation : "",
      motif: typeof m.motif === "string" ? m.motif : "inconnu",
      detail: e.description,
      tier: typeof m.tier === "string" ? m.tier : null,
      subjectId: e.subjectId,
    };
  });
}

// ─────────────────────────────────────────────────────────────
// La synthèse des sollicitations — le compteur relu (M7.13, M7.16)
// ─────────────────────────────────────────────────────────────

/**
 * Fenêtre pendant laquelle un appel du même compte est censé retrouver son
 * préfixe en cache : au-delà, un cache vide est normal, pas un silence.
 */
export const AI_CACHE_WINDOW_MS = 60 * 60 * 1000;
/**
 * Part du préfixe stable en deçà de laquelle un appel est un « silencieux » :
 * le cache aurait dû jouer, il n'a pas joué — ou pas assez. La moitié tolère
 * l'estimation grossière (~3,5 caractères par jeton) et la granularité du
 * cache du fournisseur.
 */
export const AI_CACHE_SILENT_RATIO = 0.5;

export type AiSolicitationRow = {
  at: Date;
  sollicitation: string;
  tier: string;
  modele: string;
  niveau: string;
  jetons: {
    entree: number;
    cacheLecture: number;
    cacheEcriture: number;
    sortie: number;
    raisonnement: number;
  };
  coutEur: number;
  dureeMs: number;
  prefixeStable: number | null;
  lot: boolean;
  /** Secondes d'audio (tier « transcription », M22) ; null sur les autres tiers. */
  audioSecondes: number | null;
  reponseId: string | null;
  subjectId: string | null;
  messageId: string | null;
};

export type AiSolicitationSummary = {
  sollicitation: string;
  appels: number;
  coutEur: number;
  entree: number;
  cacheLecture: number;
  sortie: number;
  raisonnement: number;
  dureeMsMoyenne: number;
  /** Secondes d'audio transcrites — ce qu'une dictée coûte réellement (M22). */
  audioSecondes: number;
  /** Appels qui portaient un préfixe stable mesuré. */
  mesures: number;
  /** Somme des préfixes stables attendus, sur les appels mesurés. */
  prefixeStable: number;
  /** Cache lu sur les appels mesurés. */
  cacheLectureMesuree: number;
  /** Appels dont le cache aurait dû jouer et n'a pas joué. */
  silencieux: AiSolicitationRow[];
};

function lireLigne(e: {
  createdAt: Date;
  metadata: unknown;
  subjectId: string | null;
  messageId: string | null;
}): AiSolicitationRow | null {
  const m = e.metadata as Record<string, unknown> | null;
  if (!m || typeof m.sollicitation !== "string") return null;
  const jetons = (m.jetons ?? {}) as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === "number" ? v : 0);
  const cout = (m.cout ?? {}) as Record<string, unknown>;
  return {
    at: e.createdAt,
    sollicitation: m.sollicitation,
    tier: typeof m.tier === "string" ? m.tier : "",
    modele: typeof m.modele === "string" ? m.modele : "",
    niveau: typeof m.niveau === "string" ? m.niveau : "",
    jetons: {
      entree: n(jetons.entree),
      cacheLecture: n(jetons.cacheLecture),
      cacheEcriture: n(jetons.cacheEcriture),
      sortie: n(jetons.sortie),
      raisonnement: n(jetons.raisonnement),
    },
    coutEur: n(cout.eur),
    dureeMs: n(m.dureeMs),
    prefixeStable: typeof m.prefixeStable === "number" ? m.prefixeStable : null,
    lot: m.lot === true,
    audioSecondes: typeof m.audioSecondes === "number" ? m.audioSecondes : null,
    reponseId: typeof m.reponseId === "string" ? m.reponseId : null,
    subjectId: e.subjectId,
    messageId: e.messageId,
  };
}

/** Les sollicitations d'un compte depuis une date, dans l'ordre chronologique. */
export async function listAiSolicitations(
  db: TenantDb,
  opts: { since: Date },
): Promise<AiSolicitationRow[]> {
  const rows = await db.eventLog.findMany({
    where: {
      eventType: EVENT_TYPES.iaSollicitation,
      createdAt: { gte: opts.since },
    },
    orderBy: { createdAt: "asc" },
    select: {
      createdAt: true,
      metadata: true,
      subjectId: true,
      messageId: true,
    },
  });
  return rows.map(lireLigne).filter((r): r is AiSolicitationRow => r !== null);
}

/**
 * Le compteur relu, par sollicitation (M7.16), et le cache confronté à ce qu'il
 * aurait dû relire (M7.13) : un appel est « silencieux » quand il porte un
 * préfixe stable, qu'un appel du même compte l'a précédé dans la fenêtre du
 * cache, et que les jetons relus n'atteignent pas la part attendue du préfixe.
 * Le premier appel d'une fenêtre paie plein tarif : c'est normal, pas compté.
 * Lecture seule ; c'est le rapport `ia:journal` et, plus tard, le disjoncteur
 * (M14.5) qui consomment cette synthèse.
 */
export function summarizeAiSolicitations(
  rows: readonly AiSolicitationRow[],
): AiSolicitationSummary[] {
  const parSollicitation = new Map<string, AiSolicitationSummary>();
  let precedent: Date | null = null;
  for (const r of rows) {
    const s = parSollicitation.get(r.sollicitation) ?? {
      sollicitation: r.sollicitation,
      appels: 0,
      coutEur: 0,
      entree: 0,
      cacheLecture: 0,
      sortie: 0,
      raisonnement: 0,
      dureeMsMoyenne: 0,
      audioSecondes: 0,
      mesures: 0,
      prefixeStable: 0,
      cacheLectureMesuree: 0,
      silencieux: [],
    };
    s.appels += 1;
    s.coutEur += r.coutEur;
    s.entree +=
      r.jetons.entree + r.jetons.cacheLecture + r.jetons.cacheEcriture;
    s.cacheLecture += r.jetons.cacheLecture;
    s.sortie += r.jetons.sortie;
    s.raisonnement += r.jetons.raisonnement;
    s.dureeMsMoyenne += r.dureeMs;
    s.audioSecondes += r.audioSecondes ?? 0;
    if (r.prefixeStable !== null && r.prefixeStable > 0) {
      s.mesures += 1;
      s.prefixeStable += r.prefixeStable;
      s.cacheLectureMesuree += r.jetons.cacheLecture;
      const chaud =
        precedent !== null &&
        r.at.getTime() - precedent.getTime() <= AI_CACHE_WINDOW_MS;
      if (
        chaud &&
        r.jetons.cacheLecture < r.prefixeStable * AI_CACHE_SILENT_RATIO
      ) {
        s.silencieux.push(r);
      }
    }
    parSollicitation.set(r.sollicitation, s);
    precedent = r.at;
  }
  return [...parSollicitation.values()]
    .map((s) => ({
      ...s,
      dureeMsMoyenne: s.appels ? Math.round(s.dureeMsMoyenne / s.appels) : 0,
    }))
    .sort((a, b) => b.coutEur - a.coutEur);
}
