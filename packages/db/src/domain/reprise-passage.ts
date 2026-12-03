// LE PASSAGE DE LA REPRISE (M30.7) — ce qui ÉCRIT le plan que `./reprise`
// calcule. Le jour où un compte bascule dans le modèle
// « une conversation par personne », ses conversations e-mail se regroupent :
// les messages changent de conversation, leurs tâches les suivent, les
// conversations d'avant, vidées, disparaissent. Le passé n'est pas relu : aucun
// appel au modèle, les sujets restent tels quels, chaque message garde le sien.
//
//   · `chargerReprise` lit ce qu'il y a à reprendre — la simulation et le
//     passage réel lisent par elle, ils ne peuvent pas voir deux comptes
//     différents ;
//   · `executerReprise` écrit un plan, UNE TRANSACTION PAR CONVERSATION
//     regroupée : un passage interrompu laisse un compte cohérent, et se
//     reprend en le relançant ;
//   · `basculerLeCompte` enchaîne : la reprise, la bascule du compte
//     (`Account.basculeAt`), puis ce qui est arrivé entre les deux ;
//   · `basculerSiBesoin` le fait DE LUI-MÊME pour un compte d'avant, un seul
//     passage à la fois — c'est par elle que tout compte bascule.
//
// RIEN N'EST PERDU, et c'est tenu de deux façons. Une conversation d'avant
// n'est effacée que VIDE : un e-mail arrivé pendant le passage la garde, et le
// passage suivant le reprend. Et tout ce que le passage défait est gardé au
// journal (`reprise_conversation`) : la ligne entière de chaque conversation
// d'avant, ses liens aux sujets, et d'où venait chaque message et chaque
// tâche — de quoi reconstituer ce qui était, s'il le fallait un jour.

import { z } from "zod";
import type { Prisma } from "../generated/prisma/client";
import {
  Actor,
  ChannelType,
  ConversationStatus,
  ConversationType,
  MessageDirection,
  SubjectStatus,
  type TriageNature,
} from "../generated/prisma/enums";
import { prisma } from "../index";
import type { TenantDb, Tx } from "../tenant";
import { contactDisplayName } from "./contacts";
import { DomainError } from "./errors";
import { EVENT_TYPES, logEvent } from "./events";
import {
  ACTUALITE_SUMMARY_MAX,
  ACTUALITE_TITLE_MAX,
  bornerTexte,
} from "./fiche-conversation";
import type { TenantCreate } from "./helpers";
import {
  CLE_FIL,
  CLE_PERSONNE,
  fournisseurDonneLeFil,
  genreDeLaCle,
} from "./identite-email";
import {
  type ConversationAReprendre,
  type ConversationDejaLa,
  type ConversationReprise,
  type DonneesReprise,
  type MessageAReprendre,
  type PlanReprise,
  planifierReprise,
} from "./reprise";

/** Bornes de lecture : au-delà, on s'arrête plutôt que de tronquer en silence. */
export const REPRISE_CONVERSATIONS_MAX = 20_000;
export const REPRISE_MESSAGES_MAX = 100_000;

/** Une liste d'identifiants ne part jamais d'un seul bloc dans une requête. */
const LOT = 5_000;
/** Une conversation regroupée : ses écritures tiennent dans ce délai. */
const DELAI_TRANSACTION = { timeout: 120_000, maxWait: 20_000 };
/** La bascule reprend ce qui est arrivé pendant son passage, ce nombre de fois au plus. */
const PASSES_MAX = 4;

function parLots<T>(liste: readonly T[]): T[][] {
  const lots: T[][] = [];
  for (let i = 0; i < liste.length; i += LOT)
    lots.push(liste.slice(i, i + LOT));
  return lots;
}

type Date3 = { receivedAt: Date | null; sentAt: Date | null; createdAt: Date };
/** La date d'un message, comme la liste la montre : reçu, sinon envoyé, sinon créé. */
const dateDe = (m: Date3) => m.receivedAt ?? m.sentAt ?? m.createdAt;

/** Les conversations e-mail du nouveau modèle. */
const NOUVEAU_MODELE = {
  type: ConversationType.email_subject,
  OR: [{ key: { startsWith: CLE_PERSONNE } }, { key: { startsWith: CLE_FIL } }],
} satisfies Prisma.ConversationWhereInput;

/** Les conversations e-mail d'avant : celles qu'un passage a encore à reprendre. */
const D_AVANT = {
  type: ConversationType.email_subject,
  key: { startsWith: "email:" },
} satisfies Prisma.ConversationWhereInput;

// ─────────────────────────────────────────────────────────────
// Lire ce qu'il y a à reprendre
// ─────────────────────────────────────────────────────────────

export type RepriseChargee = {
  donnees: DonneesReprise;
  /** Les boîtes e-mail du compte, et celles dont le fournisseur donne un fil. */
  boites: number;
  boitesAvecFil: number;
};

/**
 * Lit ce qu'il y a à reprendre sur un compte — LECTURE SEULE, par des
 * sélections explicites : la simulation tourne aussi sur une base qui n'a pas
 * encore les colonnes de M30 (`natureTenue: false`), la nature est alors celle
 * du dernier avis de tri.
 */
export async function chargerReprise(
  db: TenantDb,
  opts: {
    /** L'e-mail de connexion du compte : il est « vous », comme ses boîtes. */
    email: string;
    /** La base porte la nature tenue (`Conversation.nature`). Vrai par défaut. */
    natureTenue?: boolean;
  },
): Promise<RepriseChargee> {
  const natureTenue = opts.natureTenue ?? true;
  const [boites, conversations, messages, sujetsOuverts] = await Promise.all([
    db.channel.findMany({
      where: { type: ChannelType.email },
      select: {
        id: true,
        identifier: true,
        config: { select: { provider: true } },
      },
    }),
    db.conversation.findMany({
      where: { type: ConversationType.email_subject },
      take: REPRISE_CONVERSATIONS_MAX + 1,
      select: {
        id: true,
        key: true,
        channelId: true,
        title: true,
        participantsRaw: true,
        interlocutorRaw: true,
        normalizedSubject: true,
        externalThreadId: true,
        status: true,
        triageNature: true,
        contactId: true,
        lastMessageAt: true,
        unimportedLastAt: true,
        createdAt: true,
        ...(natureTenue ? { nature: true } : {}),
      },
    }),
    db.message.findMany({
      where: { conversation: { type: ConversationType.email_subject } },
      take: REPRISE_MESSAGES_MAX + 1,
      select: {
        id: true,
        conversationId: true,
        channelId: true,
        externalThreadId: true,
        direction: true,
        receivedAt: true,
        sentAt: true,
        createdAt: true,
        subjectId: true,
        _count: { select: { tasks: true } },
      },
    }),
    db.subject.findMany({
      where: { status: SubjectStatus.open },
      select: { id: true, title: true, summary: true },
    }),
  ]);
  if (
    conversations.length > REPRISE_CONVERSATIONS_MAX ||
    messages.length > REPRISE_MESSAGES_MAX
  ) {
    throw new DomainError(
      "INVALID_STATE",
      "Ce compte dépasse les bornes de la reprise : à découper avant de la lancer.",
    );
  }

  // Seules les conversations d'AVANT la bascule se reprennent ; celles qui
  // sont déjà du nouveau modèle servent à s'y ranger.
  const aReprendre: ConversationAReprendre[] = [];
  const dejaLa: ConversationDejaLa[] = [];
  for (const c of conversations) {
    const genre = genreDeLaCle(c.key);
    const dernierAt = c.lastMessageAt ?? c.unimportedLastAt ?? c.createdAt;
    if (genre === "ancien") {
      aReprendre.push({
        id: c.id,
        channelId: c.channelId,
        title: c.title,
        participants: c.participantsRaw,
        interlocuteur: c.interlocutorRaw,
        objet: c.normalizedSubject,
        thread: c.externalThreadId,
        ignoree: c.status === ConversationStatus.ignored,
        nature:
          (c as { nature?: TriageNature | null }).nature ?? c.triageNature,
        contactId: c.contactId,
        dernierAt,
      });
    } else if (genre === "personne" || genre === "fil") {
      dejaLa.push({
        key: c.key,
        channelId: c.channelId,
        thread: c.externalThreadId,
        objet: c.normalizedSubject,
        participants: c.participantsRaw,
        dernierAt,
      });
    }
  }
  const connues = new Set(aReprendre.map((c) => c.id));
  const aRanger: MessageAReprendre[] = messages
    .filter((m) => connues.has(m.conversationId))
    .map((m) => ({
      id: m.id,
      conversationId: m.conversationId,
      channelId: m.channelId,
      thread: m.externalThreadId,
      at: dateDe(m),
      recu: m.direction === MessageDirection.incoming,
      sujetId: m.subjectId,
      taches: m._count.tasks,
    }));

  const boitesAvecFil = boites
    .filter((b) => fournisseurDonneLeFil(b.config?.provider))
    .map((b) => b.id);
  return {
    donnees: {
      vous: [
        opts.email,
        ...boites.map((b) => b.identifier).filter((a): a is string => !!a),
      ].map((a) => a.trim().toLowerCase()),
      boitesAvecFil,
      conversations: aReprendre,
      messages: aRanger,
      sujetsOuverts,
      dejaLa,
    },
    boites: boites.length,
    boitesAvecFil: boitesAvecFil.length,
  };
}

// ─────────────────────────────────────────────────────────────
// La trace : ce que le journal garde de chaque conversation reprise
// ─────────────────────────────────────────────────────────────

/** La ligne entière d'une conversation d'avant, telle qu'elle était. */
const instantaneConversationSchema = z.looseObject({
  id: z.uuid(),
  channelId: z.uuid(),
  key: z.string().min(1),
  contactId: z.uuid().nullable(),
  actualiteSubjectId: z.uuid().nullable().optional(),
  lastMessageId: z.uuid().nullable(),
  lastMessageAt: z.string().nullable(),
});

/** Le lien d'une conversation d'avant à un sujet, tel qu'il était. */
const instantaneLienSchema = z.looseObject({
  subjectId: z.uuid(),
  conversationId: z.uuid(),
  anchorMessageId: z.uuid().nullable(),
  closingMessageId: z.uuid().nullable(),
  createdAt: z.string(),
});

/** Ce qui tenait à une conversation sans tenir à aucune (une tâche, parfois). */
const SANS_CONVERSATION = "aucune";

const traceRepriseSchema = z.object({
  version: z.literal(1),
  key: z.string(),
  conversationId: z.uuid(),
  /** La conversation est née du passage — sinon elle existait, il l'a rejointe. */
  creee: z.boolean(),
  anciennes: z.array(instantaneConversationSchema),
  liens: z.array(instantaneLienSchema),
  /** D'où venait chaque message : conversation d'avant → ses messages. */
  messages: z.record(z.string(), z.array(z.uuid())),
  /** D'où venait chaque tâche : conversation d'avant (ou `aucune`) → ses tâches. */
  taches: z.record(z.string(), z.array(z.uuid())),
});

type TraceReprise = z.infer<typeof traceRepriseSchema>;

/** Une ligne telle que le journal la garde : les dates deviennent du texte. */
const enJson = <T>(ligne: T) =>
  JSON.parse(JSON.stringify(ligne)) as Record<string, unknown>;

// ─────────────────────────────────────────────────────────────
// Écrire le plan
// ─────────────────────────────────────────────────────────────

export type BilanReprise = {
  /** Conversations du nouveau modèle écrites : nées du passage, ou rejointes. */
  reprises: number;
  creees: number;
  rejointes: number;
  messages: number;
  taches: number;
  /** Liens aux sujets posés sur les conversations regroupées. */
  liens: number;
  /** Conversations d'avant effacées, une fois vides. */
  effacees: number;
};

const BILAN_VIDE: BilanReprise = {
  reprises: 0,
  creees: 0,
  rejointes: 0,
  messages: 0,
  taches: 0,
  liens: 0,
  effacees: 0,
};

function ajouter(a: BilanReprise, b: BilanReprise): BilanReprise {
  return {
    reprises: a.reprises + b.reprises,
    creees: a.creees + b.creees,
    rejointes: a.rejointes + b.rejointes,
    messages: a.messages + b.messages,
    taches: a.taches + b.taches,
    liens: a.liens + b.liens,
    effacees: a.effacees + b.effacees,
  };
}

/** Le plus récent d'une liste de messages ; à date égale, le dernier créé. */
function plusRecent<M extends Date3 & { id: string }>(
  messages: readonly M[],
): M | null {
  let dernier: M | null = null;
  for (const m of messages) {
    if (
      !dernier ||
      dateDe(m) > dateDe(dernier) ||
      (dateDe(m).getTime() === dateDe(dernier).getTime() &&
        m.createdAt >= dernier.createdAt)
    ) {
      dernier = m;
    }
  }
  return dernier;
}

/** Remet à une conversation son dernier message, d'après ce qu'elle porte. */
async function retrouverLeDernierMessage(tx: Tx, conversationId: string) {
  const messages = await tx.message.findMany({
    where: { conversationId },
    select: { id: true, receivedAt: true, sentAt: true, createdAt: true },
  });
  const dernier = plusRecent(messages);
  await tx.conversation.updateMany({
    where: { id: conversationId },
    data: dernier
      ? { lastMessageId: dernier.id, lastMessageAt: dateDe(dernier) }
      : { lastMessageId: null },
  });
}

/**
 * Écrit un plan de reprise. Une transaction par conversation regroupée : ses
 * messages y passent, leurs tâches les suivent, ses liens aux sujets sont
 * posés, les conversations d'avant qu'elle vide sont effacées, et le journal
 * garde de quoi tout défaire. Une conversation déjà reprise — un passage
 * relancé — est passée sans rien écrire.
 */
export async function executerReprise(
  db: TenantDb,
  donnees: DonneesReprise,
  plan: PlanReprise,
  opts: { surProgres?: (faites: number, total: number) => void } = {},
): Promise<BilanReprise> {
  // Les sujets que portent les messages de chaque conversation d'avant : un
  // lien dont le sujet ne porte AUCUN de ses messages suit sa destination
  // principale — c'est par lui que la fiche du sujet sait par où répondre.
  const sujetsPortes = new Map<string, Set<string>>();
  for (const m of donnees.messages) {
    if (!m.sujetId) continue;
    const vus = sujetsPortes.get(m.conversationId) ?? new Set<string>();
    vus.add(m.sujetId);
    sujetsPortes.set(m.conversationId, vus);
  }

  let bilan = BILAN_VIDE;
  let faites = 0;
  for (const c of plan.conversations) {
    const une = await db.$transaction(
      (tx) => reprendreUneConversation(tx as Tx, c, plan, sujetsPortes),
      DELAI_TRANSACTION,
    );
    if (une) bilan = ajouter(bilan, une);
    faites += 1;
    opts.surProgres?.(faites, plan.conversations.length);
  }
  return bilan;
}

async function reprendreUneConversation(
  tx: Tx,
  c: ConversationReprise,
  plan: PlanReprise,
  sujetsPortes: Map<string, Set<string>>,
): Promise<BilanReprise | null> {
  const anciennes = (
    await tx.conversation.findMany({ where: { id: { in: c.anciennes } } })
  ).sort(
    (a, b) =>
      (a.lastMessageAt ?? a.unimportedLastAt ?? a.createdAt).getTime() -
      (b.lastMessageAt ?? b.unimportedLastAt ?? b.createdAt).getTime(),
  );
  if (anciennes.length === 0) return null;
  const ids = anciennes.map((a) => a.id);
  const principales = ids.filter((id) => plan.principale.get(id) === c.key);

  // Ce qui part : les messages du plan encore dans une conversation d'avant,
  // leurs tâches, et les tâches sans message des conversations dont celle-ci
  // est la destination principale.
  const aDeplacer: { id: string; conversationId: string }[] = [];
  for (const lot of parLots(c.messages)) {
    aDeplacer.push(
      ...(await tx.message.findMany({
        where: { id: { in: lot }, conversationId: { in: ids } },
        select: { id: true, conversationId: true },
      })),
    );
  }
  const taches = new Map<string, string | null>();
  for (const lot of parLots(aDeplacer.map((m) => m.id))) {
    for (const t of await tx.task.findMany({
      where: { messageId: { in: lot } },
      select: { id: true, conversationId: true },
    })) {
      taches.set(t.id, t.conversationId);
    }
  }
  if (principales.length > 0) {
    for (const t of await tx.task.findMany({
      where: { conversationId: { in: principales }, messageId: null },
      select: { id: true, conversationId: true },
    })) {
      taches.set(t.id, t.conversationId);
    }
  }
  const liens = await tx.subjectConversation.findMany({
    where: { conversationId: { in: ids } },
  });

  // ── La conversation regroupée : elle naît, ou elle existe et on la rejoint ──
  const toutesIgnorees =
    c.ignoree &&
    anciennes.every((a) => a.status === ConversationStatus.ignored);
  const derniereIgnoree = [...anciennes]
    .reverse()
    .find((a) => a.status === ConversationStatus.ignored);
  const dernierAvis = anciennes.reduce<(typeof anciennes)[number] | null>(
    (d, a) =>
      a.triagedAt && (!d?.triagedAt || a.triagedAt > d.triagedAt) ? a : d,
    null,
  );
  // Ce qui n'a pas été importé reste à relire chez le fournisseur : le compte
  // s'additionne, que la conversation regroupée soit ignorée ou non.
  const nonImportes = anciennes.filter((a) => a.unimportedCount > 0);
  const dernierNonImporte = nonImportes.reduce<
    (typeof anciennes)[number] | null
  >(
    (d, a) =>
      !d ||
      (a.unimportedLastAt ?? a.createdAt) > (d.unimportedLastAt ?? d.createdAt)
        ? a
        : d,
    null,
  );
  const trou = {
    count: nonImportes.reduce((n, a) => n + a.unimportedCount, 0),
    since: nonImportes.reduce<Date | null>(
      (d, a) =>
        a.unimportedSince && (!d || a.unimportedSince < d)
          ? a.unimportedSince
          : d,
      null,
    ),
    lastAt: dernierNonImporte?.unimportedLastAt ?? null,
    lastExternalId: dernierNonImporte?.unimportedLastExternalId ?? null,
  };
  const personne = c.genre === "personne";
  // La conversation où il n'y a que le dirigeant (ses boîtes entre elles) n'a
  // pas d'interlocuteur : aucune fiche ne s'y attache.
  const contactId =
    personne && c.participants.length > 0
      ? (anciennes.find((a) => a.contactId)?.contactId ?? null)
      : null;
  const creeLe = anciennes.reduce(
    (d, a) => (a.createdAt < d ? a.createdAt : d),
    anciennes[0]!.createdAt,
  );
  // L'actualité de départ ne vaut que si son sujet est toujours là.
  const actualite =
    c.actualite &&
    (await tx.subject.findFirst({
      where: { id: c.actualite.subjectId },
      select: { id: true },
    }))
      ? c.actualite
      : null;

  let cible = await tx.conversation.findFirst({ where: { key: c.key } });
  const creee = !cible;
  if (!cible) {
    const adresse = personne
      ? (c.participants[0] ?? null)
      : (anciennes[0]!.interlocutorRaw ?? c.participants[0] ?? null);
    cible = await tx.conversation.create({
      data: {
        channelId: c.channelId,
        type: ConversationType.email_subject,
        key: c.key,
        title: personne ? (adresse ?? "Vous") : c.title,
        contactId,
        interlocutorRaw: adresse,
        participantsRaw: c.participants,
        contactIds: personne
          ? contactId
            ? [contactId]
            : []
          : Array.from(new Set(anciennes.flatMap((a) => a.contactIds))),
        externalThreadId: c.thread,
        normalizedSubject: personne ? null : (c.objet ?? ""),
        status: toutesIgnorees
          ? ConversationStatus.ignored
          : ConversationStatus.active,
        ignoreReason: toutesIgnorees
          ? (derniereIgnoree?.ignoreReason ?? null)
          : null,
        ignoreNote: toutesIgnorees
          ? (derniereIgnoree?.ignoreNote ?? null)
          : null,
        ignoredByActor: toutesIgnorees
          ? (derniereIgnoree?.ignoredByActor ?? null)
          : null,
        unimportedCount: trou.count,
        unimportedSince: trou.since,
        unimportedLastAt: trou.lastAt,
        unimportedLastExternalId: trou.lastExternalId,
        triageVerdict: dernierAvis?.triageVerdict ?? null,
        triageNature: dernierAvis?.triageNature ?? null,
        triageConfidence: dernierAvis?.triageConfidence ?? null,
        triageReason: dernierAvis?.triageReason ?? null,
        triagedAt: dernierAvis?.triagedAt ?? null,
        nature: (c.nature as TriageNature | null) ?? null,
        actualiteTitle: actualite?.title ?? null,
        actualiteSummary: actualite?.summary ?? null,
        actualiteSubjectId: actualite?.subjectId ?? null,
        actualiteAt: actualite?.at ?? null,
        actualiteSince: actualite?.at ?? null,
        createdAt: creeLe,
      } satisfies TenantCreate<Prisma.ConversationUncheckedCreateInput> & {
        createdAt: Date;
      } as Prisma.ConversationUncheckedCreateInput,
    });
  } else {
    // Elle existe : un passage relancé, ou du courrier arrivé depuis. Ce
    // qu'elle sait déjà reste — on ne complète que ce qui lui manque.
    const patch: Prisma.ConversationUncheckedUpdateManyInput = {};
    if (!personne) {
      const venus = c.participants.filter(
        (p) => !cible!.participantsRaw.includes(p),
      );
      if (venus.length > 0) {
        patch.participantsRaw = [...cible.participantsRaw, ...venus].sort();
      }
    }
    if (!cible.contactId && contactId) {
      patch.contactId = contactId;
      if (!cible.contactIds.includes(contactId)) {
        patch.contactIds = [...cible.contactIds, contactId];
      }
    }
    // Ignorée seulement si TOUTES l'étaient : elle aussi.
    if (cible.status === ConversationStatus.ignored && !toutesIgnorees) {
      patch.status = ConversationStatus.active;
      patch.ignoreReason = null;
      patch.ignoreNote = null;
      patch.ignoredByActor = null;
    }
    if (trou.count > 0) {
      patch.unimportedCount = cible.unimportedCount + trou.count;
      patch.unimportedSince =
        cible.unimportedSince &&
        trou.since &&
        cible.unimportedSince < trou.since
          ? cible.unimportedSince
          : (trou.since ?? cible.unimportedSince);
      if (
        trou.lastAt &&
        (!cible.unimportedLastAt || trou.lastAt > cible.unimportedLastAt)
      ) {
        patch.unimportedLastAt = trou.lastAt;
        patch.unimportedLastExternalId = trou.lastExternalId;
      }
    }
    if (!cible.triagedAt && dernierAvis) {
      patch.triageVerdict = dernierAvis.triageVerdict;
      patch.triageNature = dernierAvis.triageNature;
      patch.triageConfidence = dernierAvis.triageConfidence;
      patch.triageReason = dernierAvis.triageReason;
      patch.triagedAt = dernierAvis.triagedAt;
    }
    if (!cible.nature && c.nature) patch.nature = c.nature as TriageNature;
    if (!cible.actualiteTitle && actualite) {
      patch.actualiteTitle = actualite.title;
      patch.actualiteSummary = actualite.summary;
      patch.actualiteSubjectId = actualite.subjectId;
      patch.actualiteAt = actualite.at;
      patch.actualiteSince = actualite.at;
    }
    if (creeLe < cible.createdAt) patch.createdAt = creeLe;
    if (Object.keys(patch).length > 0) {
      await tx.conversation.updateMany({
        where: { id: cible.id },
        data: patch,
      });
    }
  }
  const cibleId = cible.id;

  // ── Les messages passent, leurs tâches les suivent ──
  // `lastMessageId` est unique : les conversations d'avant le lâchent d'abord.
  await tx.conversation.updateMany({
    where: { id: { in: ids } },
    data: { lastMessageId: null },
  });
  for (const lot of parLots(aDeplacer.map((m) => m.id))) {
    await tx.message.updateMany({
      where: { id: { in: lot } },
      data: { conversationId: cibleId },
    });
  }
  for (const lot of parLots([...taches.keys()])) {
    await tx.task.updateMany({
      where: { id: { in: lot } },
      data: { conversationId: cibleId },
    });
  }

  // ── Ce qu'elle porte maintenant : son dernier message, ses sujets ──
  const portes = await tx.message.findMany({
    where: { conversationId: cibleId },
    select: {
      id: true,
      subjectId: true,
      direction: true,
      senderName: true,
      receivedAt: true,
      sentAt: true,
      createdAt: true,
    },
  });
  const dernier = plusRecent(portes);
  const premierDuSujet = new Map<string, (typeof portes)[number]>();
  for (const m of portes) {
    if (!m.subjectId) continue;
    const vu = premierDuSujet.get(m.subjectId);
    if (!vu || dateDe(m) < dateDe(vu)) premierDuSujet.set(m.subjectId, m);
  }
  const dejaLies = new Set(
    (
      await tx.subjectConversation.findMany({
        where: { conversationId: cibleId },
        select: { subjectId: true },
      })
    ).map((l) => l.subjectId),
  );
  // Un lien par sujet porté, ancré à son premier message ici ; et le lien
  // d'avant dont le sujet ne porte aucun message, sans ancre.
  const aLier = new Map<string, string | null>();
  for (const [sujetId, premier] of premierDuSujet) {
    if (!dejaLies.has(sujetId)) aLier.set(sujetId, premier.id);
  }
  for (const l of liens) {
    if (
      plan.principale.get(l.conversationId) !== c.key ||
      sujetsPortes.get(l.conversationId)?.has(l.subjectId) ||
      dejaLies.has(l.subjectId) ||
      aLier.has(l.subjectId)
    ) {
      continue;
    }
    aLier.set(l.subjectId, null);
  }
  if (aLier.size > 0) {
    await tx.subjectConversation.createMany({
      data: [...aLier].map(([subjectId, anchorMessageId]) => ({
        subjectId,
        conversationId: cibleId,
        anchorMessageId,
      })) as Prisma.SubjectConversationCreateManyInput[],
    });
  }

  // Le nom lisible d'une personne : sa fiche, sinon le nom sous lequel elle
  // écrit — jamais à la place d'un titre déjà là.
  let titre: string | null = null;
  if (creee && personne && c.participants.length > 0) {
    const contact = contactId
      ? await tx.contact.findFirst({
          where: { id: contactId },
          select: { firstName: true, lastName: true },
        })
      : null;
    titre =
      (contact ? contactDisplayName(contact).trim() : "") ||
      [...portes]
        .filter(
          (m) =>
            m.direction === MessageDirection.incoming && m.senderName?.trim(),
        )
        .sort((a, b) => dateDe(b).getTime() - dateDe(a).getTime())[0]
        ?.senderName?.trim() ||
      null;
  }
  const dernierAt = dernier
    ? dateDe(dernier)
    : [
        cible.lastMessageAt,
        ...anciennes.map((a) => a.lastMessageAt),
      ].reduce<Date | null>((d, a) => (a && (!d || a > d) ? a : d), null);
  await tx.conversation.updateMany({
    where: { id: cibleId },
    data: {
      lastMessageId: dernier?.id ?? null,
      lastMessageAt: dernierAt,
      ...(titre ? { title: titre.slice(0, 200) } : {}),
    },
  });

  // ── Les conversations d'avant : effacées une fois VIDES, jamais autrement ──
  const { count: effacees } = await tx.conversation.deleteMany({
    where: { id: { in: ids }, messages: { none: {} } },
  });
  if (effacees < ids.length) {
    // Celle qui garde des messages — elle se répartit sur plusieurs
    // conversations, ou du courrier lui est arrivé depuis le plan — retrouve
    // son dernier message : un passage suivant la reprendra.
    const restantes = await tx.conversation.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    for (const r of restantes) await retrouverLeDernierMessage(tx, r.id);
  }

  // ── Le journal : de quoi tout défaire ──
  const origineDesMessages: Record<string, string[]> = {};
  for (const m of aDeplacer) {
    (origineDesMessages[m.conversationId] ??= []).push(m.id);
  }
  const origineDesTaches: Record<string, string[]> = {};
  for (const [id, conversationId] of taches) {
    (origineDesTaches[conversationId ?? SANS_CONVERSATION] ??= []).push(id);
  }
  await logEvent(tx, {
    entityType: "system",
    entityId: cibleId,
    eventType: EVENT_TYPES.repriseConversation,
    title: `Conversation reprise — ${titre ?? cible.title}`,
    description: `${anciennes.length} conversation(s) d'avant, ${aDeplacer.length} message(s).`,
    actor: Actor.system,
    metadata: {
      version: 1,
      key: c.key,
      conversationId: cibleId,
      creee,
      anciennes: anciennes.map(enJson) as TraceReprise["anciennes"],
      liens: liens.map(enJson) as TraceReprise["liens"],
      messages: origineDesMessages,
      taches: origineDesTaches,
    } satisfies TraceReprise,
  });

  return {
    reprises: 1,
    creees: creee ? 1 : 0,
    rejointes: creee ? 0 : 1,
    messages: aDeplacer.length,
    taches: taches.size,
    liens: aLier.size,
    effacees,
  };
}

// ─────────────────────────────────────────────────────────────
// L'état d'un compte : ce qui reste à reprendre, ce qu'il porte
// ─────────────────────────────────────────────────────────────

export type EtatReprise = {
  /** Conversations e-mail encore dans le modèle d'avant. */
  anciennes: number;
  /** Conversations e-mail du nouveau modèle. */
  nouvelles: number;
  /** E-mails du compte, et ceux qui portent un sujet. */
  messages: number;
  messagesAvecSujet: number;
  /** Tâches qui tiennent à une conversation e-mail. */
  taches: number;
};

/** Ce que le compte porte, en cinq comptes — à comparer avant et après un passage. */
export async function etatDeLaReprise(db: TenantDb): Promise<EtatReprise> {
  const email = { type: ConversationType.email_subject };
  const [anciennes, nouvelles, messages, messagesAvecSujet, taches] =
    await Promise.all([
      db.conversation.count({ where: D_AVANT }),
      db.conversation.count({ where: NOUVEAU_MODELE }),
      db.message.count({ where: { conversation: email } }),
      db.message.count({
        where: { conversation: email, subjectId: { not: null } },
      }),
      db.task.count({ where: { conversation: email } }),
    ]);
  return { anciennes, nouvelles, messages, messagesAvecSujet, taches };
}

// ─────────────────────────────────────────────────────────────
// La bascule d'un compte
// ─────────────────────────────────────────────────────────────

/**
 * L'actualité de départ des conversations de MESSAGERIE en tête-à-tête : elles
 * ne changent pas d'identité, mais la lecture y cherche la même mémoire courte.
 * Celle dont un sujet ouvert porte des messages reçoit son titre et son résumé
 * — le sujet dont le message est le plus récent. Un groupe garde son écoute.
 */
async function poserLesActualitesDeMessagerie(db: TenantDb): Promise<number> {
  const portes = await db.message.groupBy({
    by: ["conversationId", "subjectId"],
    where: {
      conversation: {
        type: ConversationType.whatsapp_direct,
        actualiteTitle: null,
      },
      subject: { status: SubjectStatus.open },
    },
    _max: { createdAt: true },
  });
  const parConversation = new Map<string, { subjectId: string; at: Date }>();
  for (const p of portes) {
    const at = p._max.createdAt;
    if (!p.subjectId || !at) continue;
    const vu = parConversation.get(p.conversationId);
    if (!vu || at > vu.at) {
      parConversation.set(p.conversationId, { subjectId: p.subjectId, at });
    }
  }
  if (parConversation.size === 0) return 0;
  const sujets = new Map(
    (
      await db.subject.findMany({
        where: {
          id: { in: [...parConversation.values()].map((p) => p.subjectId) },
        },
        select: { id: true, title: true, summary: true },
      })
    ).map((s) => [s.id, s]),
  );
  let posees = 0;
  for (const [conversationId, p] of parConversation) {
    const sujet = sujets.get(p.subjectId);
    if (!sujet) continue;
    const { count } = await db.conversation.updateMany({
      where: { id: conversationId, actualiteTitle: null },
      data: {
        actualiteTitle: bornerTexte(sujet.title, ACTUALITE_TITLE_MAX),
        actualiteSummary: bornerTexte(
          sujet.summary ?? "",
          ACTUALITE_SUMMARY_MAX,
        ),
        actualiteSubjectId: sujet.id,
        actualiteAt: p.at,
        actualiteSince: p.at,
      },
    });
    posees += count;
  }
  return posees;
}

export type BilanBascule = BilanReprise & {
  /** Le nombre de passages : un, plus ceux qui ont repris le courrier arrivé entre-temps. */
  passes: number;
  /** Conversations de messagerie qui reçoivent une actualité de départ. */
  actualitesDeMessagerie: number;
  avant: EtatReprise;
  apres: EtatReprise;
  basculeAt: Date;
};

/**
 * Bascule un compte dans le modèle « une conversation par personne » : ses
 * conversations e-mail se regroupent, PUIS le compte bascule — la lecture ne
 * tourne jamais sur un compte à moitié repris —, puis ce qui est arrivé
 * pendant le passage est repris à son tour. Se relance sans dommage : un
 * compte déjà basculé ne fait que finir ce qui reste.
 */
export async function basculerLeCompte(
  db: TenantDb,
  compte: { id: string; email: string },
  opts: { surProgres?: (faites: number, total: number) => void } = {},
): Promise<BilanBascule> {
  const avant = await etatDeLaReprise(db);
  let bilan = BILAN_VIDE;
  let passes = 0;
  let basculeAt =
    (
      await db.account.findFirst({
        where: { id: compte.id },
        select: { basculeAt: true },
      })
    )?.basculeAt ?? null;

  for (;;) {
    const { donnees } = await chargerReprise(db, { email: compte.email });
    if (donnees.conversations.length > 0) {
      if (passes >= PASSES_MAX) {
        throw new DomainError(
          "INVALID_STATE",
          "La reprise ne se termine pas : des conversations d'avant restent après plusieurs passages. Le compte est cohérent ; relancer, ou défaire.",
        );
      }
      passes += 1;
      bilan = ajouter(
        bilan,
        await executerReprise(db, donnees, planifierReprise(donnees), opts),
      );
    }
    if (!basculeAt) {
      // Le compte bascule une fois le gros du passage fait : à partir d'ici,
      // tout e-mail qui arrive se range dans le nouveau modèle. Un tour de
      // plus reprend ce qui est arrivé juste avant.
      basculeAt = new Date();
      await db.account.updateMany({
        where: { id: compte.id },
        data: { basculeAt },
      });
      continue;
    }
    if (donnees.conversations.length === 0) break;
  }

  const actualitesDeMessagerie = await poserLesActualitesDeMessagerie(db);
  const apres = await etatDeLaReprise(db);
  await logEvent(db as Tx, {
    entityType: "system",
    entityId: compte.id,
    eventType: EVENT_TYPES.compteBascule,
    title: "Compte basculé — une conversation par personne",
    description: `${bilan.reprises} conversation(s) regroupée(s), ${bilan.messages} message(s) déplacé(s).`,
    actor: Actor.system,
    metadata: { ...bilan, passes, actualitesDeMessagerie, avant, apres },
  });
  return { ...bilan, passes, actualitesDeMessagerie, avant, apres, basculeAt };
}

// ─────────────────────────────────────────────────────────────
// La bascule se fait d'elle-même
// ─────────────────────────────────────────────────────────────

/** Passé ce délai, un passage commencé ne retient plus le compte : il a été interrompu. */
export const BASCULE_VERROU_MS = 10 * 60_000;

/**
 * Les comptes qu'il reste à basculer — et ceux, déjà basculés, où une
 * conversation d'avant serait restée (`finir`). Lecture hors tenant, comme
 * `listPushAccounts` : le cron ouvre ensuite un client tenant par compte.
 */
export async function listComptesABasculer(): Promise<
  { id: string; finir: boolean }[]
> {
  const rows = await prisma.account.findMany({
    where: {
      OR: [{ basculeAt: null }, { conversations: { some: D_AVANT } }],
    },
    select: { id: true, basculeAt: true },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((r) => ({ id: r.id, finir: r.basculeAt !== null }));
}

export type IssueBascule =
  /** Le compte était déjà basculé : rien à faire. */
  | "deja"
  /** Ce passage a basculé le compte. */
  | "faite"
  /** Un autre passage est en cours sur ce compte. */
  | "en-cours"
  /** Le passage a échoué : journalisé, le compte reste cohérent et se reprendra. */
  | "echec";

/**
 * BASCULE UN COMPTE D'AVANT, S'IL RESTE À BASCULER — ce que tout appelle sans
 * se poser de question : la réception d'un message, l'ouverture de
 * l'application, les crons. Un seul passage à la fois par compte, tenu par
 * `Account.basculeStartedAt` ; un échec est journalisé et ne remonte pas — le
 * passage est fait d'une transaction par conversation, le compte reste
 * cohérent, et l'appel suivant reprend où il s'est arrêté.
 *
 * `finir` reprend aussi un compte DÉJÀ basculé où des conversations d'avant
 * seraient restées (un e-mail rangé par l'ancienne règle à l'instant même du
 * passage).
 */
export async function basculerSiBesoin(
  db: TenantDb,
  accountId: string,
  opts: { now?: Date; finir?: boolean } = {},
): Promise<IssueBascule> {
  const compte = await db.account.findFirst({
    where: { id: accountId },
    select: { id: true, email: true, basculeAt: true },
  });
  if (!compte) return "deja";
  if (compte.basculeAt && !opts.finir) return "deja";
  if (compte.basculeAt) {
    const reste = await db.conversation.count({ where: D_AVANT });
    if (reste === 0) return "deja";
  }

  const now = opts.now ?? new Date();
  const pris = await db.account.updateMany({
    where: {
      id: accountId,
      ...(opts.finir ? {} : { basculeAt: null }),
      OR: [
        { basculeStartedAt: null },
        {
          basculeStartedAt: { lt: new Date(now.getTime() - BASCULE_VERROU_MS) },
        },
      ],
    },
    data: { basculeStartedAt: now },
  });
  if (pris.count === 0) {
    // Entre la lecture et le verrou, un autre passage a pu finir.
    const relu = await db.account.findFirst({
      where: { id: accountId },
      select: { basculeAt: true },
    });
    return relu?.basculeAt && !opts.finir ? "deja" : "en-cours";
  }

  try {
    await basculerLeCompte(db, { id: compte.id, email: compte.email });
    return "faite";
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await logEvent(db as Tx, {
      entityType: "system",
      entityId: compte.id,
      eventType: EVENT_TYPES.compteBasculeEchec,
      title: "La bascule du compte s'est interrompue",
      description: message.slice(0, 500),
      actor: Actor.system,
    }).catch(() => {});
    return "echec";
  } finally {
    await db.account
      .updateMany({
        where: { id: accountId, basculeStartedAt: now },
        data: { basculeStartedAt: null },
      })
      .catch(() => {});
  }
}
