import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import { ChannelConfigStatus, ChannelType } from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { assertFound, DomainError } from "./errors";
import { EVENT_TYPES, logEvent } from "./events";
import { ensureAffected } from "./helpers";
import { etapesQuiAttendentLeCanal } from "./etapes-de-liaison";

/**
 * Le nom d'une boîte : « WhatsApp », ou son adresse, écrite EN ENTIER
 * (« rh@lecomptoir.fr ») — jamais le seul début, qui ne dit pas de quelle
 * boîte on parle. Le même partout où un sujet, une conversation ou une tâche
 * dit par où il arrive.
 */
export function nomDeBoite(channel: { type: ChannelType; identifier: string }) {
  return channel.type === ChannelType.email ? channel.identifier : "WhatsApp";
}

// Domaine Channels (M3.6). Un Channel est un point d'entrée côté utilisateur
// (boîte mail, numéro WhatsApp). ChannelConfig (1-1) porte la configuration
// technique de connexion, isolée pour ne pas alourdir Channel.

export const createChannelSchema = z.object({
  name: z.string().trim().min(1, "Nom requis").max(120),
  type: z.enum(ChannelType),
  identifier: z.string().trim().min(1, "Identifiant requis").max(255),
  folderIds: z.array(z.uuid()).optional().default([]),
  isActive: z.boolean().optional(),
});

/**
 * Le FOURNISSEUR derrière un canal (M24.1) : qui lit la boîte et qui envoie.
 * `unipile`, l'agrégateur — WhatsApp et les boîtes qui ne sont pas Gmail ;
 * `gmail`, le relais de Relvo, par l'API Google ; `waha`, le serveur WhatsApp
 * que l'organisation héberge (M51.5) — la messagerie seule. Un contrat par
 * nature de canal dans l'application — le courrier, la messagerie —, une
 * implémentation par fournisseur ; le domaine ne connaît que ce nom. Tenu en
 * base par une contrainte de vérification (`02-modele-donnees.md`).
 */
export const CHANNEL_PROVIDERS = ["unipile", "gmail", "waha"] as const;
export type ChannelProvider = (typeof CHANNEL_PROVIDERS)[number];

/** Dix boîtes e-mail par compte (M24) — l'exigence des testeurs ; un seul WhatsApp. */
export const MAX_EMAIL_CHANNELS = 10;

export const channelConfigSchema = z.object({
  provider: z.enum(CHANNEL_PROVIDERS),
  connectionData: z.record(z.string(), z.unknown()).optional().nullable(),
  status: z.enum(ChannelConfigStatus).optional(),
  lastSyncAt: z.date().optional().nullable(),
});

export type CreateChannelInput = z.input<typeof createChannelSchema>;
export type ChannelConfigInput = z.infer<typeof channelConfigSchema>;

export function listChannels(db: TenantDb) {
  return db.channel.findMany({
    include: { config: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function createChannel(db: TenantDb, input: CreateChannelInput) {
  const data = createChannelSchema.parse(input);
  return db.$transaction(async (tx) => {
    const channel = await tx.channel.create({
      data: {
        name: data.name,
        type: data.type,
        identifier: data.identifier,
        folderIds: data.folderIds,
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      } as Prisma.ChannelUncheckedCreateInput,
    });
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: channel.id,
      eventType: EVENT_TYPES.channelCreated,
      title: `Messagerie « ${channel.name} » reliée`,
      actor: "user",
    });
    return channel;
  });
}

/**
 * Un canal JAMAIS CONNECTÉ chez le fournisseur : pré-créé pour la page de
 * connexion, avec sa configuration mais sans compte externe. C'est l'état
 * d'un canal dont l'utilisateur est revenu en arrière avant la fin — un geste
 * à reprendre, jamais une boîte qui compte (PITFALLS #70). Un canal SANS
 * configuration (le jeu de démonstration) n'a rien à reprendre : il n'en est
 * pas un.
 */
export function isNeverConnected(ch: {
  config: { externalAccountId: string | null } | null;
}): boolean {
  return ch.config != null && !ch.config.externalAccountId;
}

/**
 * Une messagerie À RECONNECTER : reliée un jour, et dont le fournisseur a dit
 * que l'accès ne tient plus (`error`). Ni une boîte en cours de connexion, ni
 * une boîte désactivée exprès. La règle de la page Paramètres et de l'arbre
 * des activités : une seule, pour que les deux écrans disent la même chose.
 */
export function messagerieAReconnecter(ch: {
  config: {
    externalAccountId: string | null;
    status: string;
    connectionData?: unknown;
  } | null;
}): boolean {
  return (
    !!ch.config?.externalAccountId &&
    ch.config.status === ChannelConfigStatus.error &&
    // Un numéro que WhatsApp a bloqué pour un temps n'est PAS à reconnecter :
    // le relier à nouveau ne lève pas le blocage (M51.10).
    !messagerieBloquee(ch.config)
  );
}

export const prepareChannelConnectionSchema = z.object({
  type: z.enum(ChannelType),
  name: z.string().trim().min(1).max(120),
  /** Le fournisseur derrière le canal (M24.1) : l'agrégateur par défaut. */
  provider: z.enum(CHANNEL_PROVIDERS).optional().default("unipile"),
});
export type PrepareChannelConnectionInput = z.input<
  typeof prepareChannelConnectionSchema
>;

/**
 * PRÉPARE la connexion d'un canal avant d'ouvrir la page du fournisseur.
 * Jusqu'à DIX boîtes e-mail par compte (M24), un seul WhatsApp : au-delà,
 * c'est un conflit. S'il existe un canal du type jamais connecté —
 * l'utilisateur est revenu en arrière —, c'est LUI qu'on reprend, sous le nom
 * et le fournisseur choisis cette fois, jamais un second à côté (PITFALLS
 * #70). Sinon, le canal et sa configuration `pending` sont créés, avec le
 * fournisseur derrière le canal. Rend le canal et si c'est une reprise.
 */
export async function prepareChannelConnection(
  db: TenantDb,
  input: PrepareChannelConnectionInput,
): Promise<{ channel: { id: string; name: string }; reprise: boolean }> {
  const data = prepareChannelConnectionSchema.parse(input);
  const existants = await db.channel.findMany({
    where: { type: data.type },
    include: { config: { select: { externalAccountId: true } } },
    orderBy: { createdAt: "asc" },
  });
  const connectes = existants.filter((c) => !isNeverConnected(c)).length;
  const plafond = data.type === ChannelType.whatsapp ? 1 : MAX_EMAIL_CHANNELS;
  if (connectes >= plafond) {
    throw new DomainError(
      "CONFLICT",
      data.type === ChannelType.whatsapp
        ? "WhatsApp est déjà relié. Retirez-le pour en relier un autre."
        : `Dix boîtes e-mail sont déjà reliées à ce compte. Supprimez-en une pour en relier une autre.`,
    );
  }
  const orphelin = existants.find((c) => isNeverConnected(c));
  if (orphelin) {
    await db.channel.updateMany({
      where: { id: orphelin.id },
      data: { name: data.name },
    });
    await upsertChannelConfig(db, orphelin.id, {
      provider: data.provider,
      status: ChannelConfigStatus.pending,
      connectionData: null,
    });
    return { channel: { id: orphelin.id, name: data.name }, reprise: true };
  }
  const channel = await createChannel(db, {
    name: data.name,
    type: data.type,
    identifier: "En attente de connexion…",
  });
  await upsertChannelConfig(db, channel.id, {
    provider: data.provider,
    status: ChannelConfigStatus.pending,
    connectionData: null,
  });
  return { channel: { id: channel.id, name: channel.name }, reprise: false };
}

export const completeChannelConnectionSchema = z.object({
  /** L'identifiant de la boîte chez le fournisseur — l'adresse, pour le relais Gmail. */
  externalAccountId: z.string().trim().min(1).max(255),
  /** Ce que la ligne affiche : l'adresse de la boîte. */
  identifier: z.string().trim().min(1).max(255),
  /** Les données de connexion du fournisseur (jetons chiffrés, échéances) — remplacées entières. */
  connectionData: z.record(z.string(), z.unknown()).optional().nullable(),
});
export type CompleteChannelConnectionInput = z.input<
  typeof completeChannelConnectionSchema
>;

/**
 * FINALISE la connexion d'un canal préparé (`prepareChannelConnection`) quand
 * le fournisseur a dit oui — le retour du consentement Google pour le relais
 * (M24.2) ; l'agrégateur, lui, prévient par son webhook. Le canal prend le
 * compte externe et l'adresse pour nom, sa configuration passe « connectée »
 * et reçoit ses données de connexion. Une boîte déjà reliée ailleurs — le
 * compte externe est unique, tous comptes confondus — est un conflit, et le
 * canal reste à reprendre (#70). Reconnecter la même boîte sur le même canal
 * est le même geste : rien d'autre que les données ne change.
 */
export async function completeChannelConnection(
  db: TenantDb,
  channelId: string,
  input: CompleteChannelConnectionInput,
) {
  const data = completeChannelConnectionSchema.parse(input);
  const channel = assertFound(
    await db.channel.findFirst({
      where: { id: channelId },
      include: { config: true },
    }),
    "Messagerie",
  );
  if (!channel.config) {
    throw new DomainError(
      "INVALID_STATE",
      "Cette messagerie n'a pas été préparée.",
    );
  }
  if (
    channel.config.externalAccountId &&
    channel.config.externalAccountId !== data.externalAccountId
  ) {
    throw new DomainError(
      "CONFLICT",
      `Cette messagerie est reliée à ${channel.identifier} : reconnectez la même boîte, ou reliez l'autre à part.`,
    );
  }
  const autre = await db.channelConfig.findFirst({
    where: { externalAccountId: data.externalAccountId, NOT: { channelId } },
    select: { channelId: true },
  });
  if (autre) {
    throw new DomainError(
      "CONFLICT",
      `La boîte ${data.identifier} est déjà reliée à ce compte.`,
    );
  }
  try {
    return await db.$transaction(async (tx) => {
      const now = new Date();
      const { count } = await tx.channelConfig.updateMany({
        where: { channelId },
        data: {
          externalAccountId: data.externalAccountId,
          status: ChannelConfigStatus.connected,
          lastSyncAt: now,
          connectionData: (data.connectionData ??
            Prisma.DbNull) as Prisma.InputJsonValue,
        },
      });
      ensureAffected(count, "Configuration de messagerie");
      await tx.channel.updateMany({
        where: { id: channelId },
        data: { identifier: data.identifier, name: data.identifier },
      });
      await logEvent(tx as Tx, {
        entityType: "system",
        entityId: channelId,
        eventType: EVENT_TYPES.channelConfigUpdated,
        title: `Boîte ${data.identifier} connectée`,
        actor: "user",
        metadata: { status: ChannelConfigStatus.connected },
      });
      return assertFound(
        await tx.channel.findFirst({
          where: { id: channelId },
          include: { config: true },
        }),
        "Messagerie",
      );
    });
  } catch (err) {
    // Deux comptes qui relient la même boîte au même instant : l'unicité du
    // compte externe tranche, et le second apprend que la boîte est prise.
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      throw new DomainError(
        "CONFLICT",
        `La boîte ${data.identifier} est déjà reliée à Relvo.`,
      );
    }
    throw err;
  }
}

/**
 * Ce qu'on laisse à un retrait pour finir. Des mois de messagerie partent d'un
 * geste : le délai par défaut d'une transaction, cinq secondes, ne les laisse
 * pas finir — et tout serait annulé (PITFALLS #96). Les index des cascades
 * font que ce délai ne sert pas.
 */
const RETRAIT_D_UNE_MESSAGERIE = { timeout: 60_000, maxWait: 10_000 } as const;

/**
 * Supprime un canal (Réglages → Canaux). HARD-DELETE assumé : les messages reçus
 * via ce canal — et leurs pièces jointes (→ trigger R2 → cron) — partent en
 * cascade. Tâches/actions/sujets rattachés survivent (FK en SetNull). Renvoie
 * l'`externalAccountId` (compte chez le fournisseur), le fournisseur et ses
 * données de connexion, pour que l'appelant puisse aussi supprimer ce compte
 * chez lui — le domaine ne connaît pas le transport.
 */
export async function deleteChannel(db: TenantDb, id: string) {
  const channel = assertFound(
    await db.channel.findFirst({ where: { id }, include: { config: true } }),
    "Messagerie",
  );
  const externalAccountId = channel.config?.externalAccountId ?? null;
  const provider = channel.config?.provider ?? null;
  // Les données de connexion partent avec la ligne : le relais Gmail en a
  // besoin pour révoquer l'accès que la boîte lui avait donné.
  const connectionData = channel.config?.connectionData ?? null;
  return db.$transaction(async (tx) => {
    // Journalisé AVANT la suppression (l'event n'a pas de FK vers le canal).
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: id,
      eventType: EVENT_TYPES.channelDeleted,
      title: `Messagerie « ${channel.name} » retirée`,
      actor: "user",
    });
    // La question qui attendait que ce canal soit relié à nouveau — une boîte
    // à passer au relais, un WhatsApp à passer au serveur — part avec lui :
    // elle ne s'écarte pas, et plus rien ne la fermerait.
    await tx.relvoQuestion.deleteMany({
      where: { originStep: { in: etapesQuiAttendentLeCanal(id) } },
    });
    // Une conversation qui TRAVERSE les boîtes (M30.1 : avec une personne,
    // toutes les boîtes du compte sont « vous ») ne part pas avec l'une
    // d'elles : seuls les messages de cette boîte s'en vont. On la confie à la
    // boîte de son dernier message d'ailleurs, AVANT la cascade.
    const partagees = await tx.conversation.findMany({
      where: {
        messages: { some: { channelId: id } },
        AND: { messages: { some: { channelId: { not: id } } } },
      },
      select: { id: true, channelId: true },
    });
    for (const c of partagees) {
      // Le dernier message d'ailleurs : reçu ou envoyé, chacun a sa date.
      const ailleurs = { conversationId: c.id, channelId: { not: id } };
      const select = {
        id: true,
        channelId: true,
        receivedAt: true,
        sentAt: true,
      };
      const [recu, envoye] = await Promise.all([
        tx.message.findFirst({
          where: { ...ailleurs, receivedAt: { not: null } },
          orderBy: { receivedAt: "desc" },
          select,
        }),
        tx.message.findFirst({
          where: { ...ailleurs, sentAt: { not: null } },
          orderBy: { sentAt: "desc" },
          select,
        }),
      ]);
      const quand = (m: typeof recu) =>
        m ? (m.receivedAt ?? m.sentAt ?? new Date(0)).getTime() : -1;
      const dernier = quand(envoye) > quand(recu) ? envoye : recu;
      if (!dernier) continue;
      await tx.conversation.updateMany({
        where: { id: c.id },
        data: {
          ...(c.channelId === id ? { channelId: dernier.channelId } : {}),
          lastMessageId: dernier.id,
          lastMessageAt: new Date(quand(dernier)),
        },
      });
    }
    const { count } = await tx.channel.deleteMany({ where: { id } });
    ensureAffected(count, "Messagerie");
    return { id, externalAccountId, provider, connectionData };
  }, RETRAIT_D_UNE_MESSAGERIE);
}

/**
 * Crée ou met à jour la configuration technique (1-1) d'un Channel. Vérifie
 * d'abord l'appartenance tenant du canal, puis upsert manuel (la config est
 * scopée via channelId — on passe par find + create/updateMany).
 */
export async function upsertChannelConfig(
  db: TenantDb,
  channelId: string,
  input: ChannelConfigInput,
) {
  const data = channelConfigSchema.parse(input);
  // Garantit que le canal appartient au compte (sinon NOT_FOUND).
  assertFound(
    await db.channel.findFirst({ where: { id: channelId } }),
    "Messagerie",
  );

  const existing = await db.channelConfig.findFirst({ where: { channelId } });

  return db.$transaction(async (tx) => {
    let config;
    if (existing) {
      const { count } = await tx.channelConfig.updateMany({
        where: { channelId },
        data: {
          provider: data.provider,
          connectionData:
            data.connectionData === undefined
              ? undefined
              : ((data.connectionData ??
                  Prisma.DbNull) as Prisma.InputJsonValue),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.lastSyncAt !== undefined
            ? { lastSyncAt: data.lastSyncAt }
            : {}),
        },
      });
      ensureAffected(count, "Configuration de messagerie");
      config = assertFound(
        await tx.channelConfig.findFirst({ where: { channelId } }),
        "Configuration de messagerie",
      );
    } else {
      config = await tx.channelConfig.create({
        data: {
          channelId,
          provider: data.provider,
          connectionData: (data.connectionData ??
            Prisma.DbNull) as Prisma.InputJsonValue,
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.lastSyncAt !== undefined
            ? { lastSyncAt: data.lastSyncAt }
            : {}),
        } as Prisma.ChannelConfigUncheckedCreateInput,
      });
    }
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: channelId,
      eventType: EVENT_TYPES.channelConfigUpdated,
      title: "Configuration de messagerie mise à jour",
      actor: "system",
      metadata: { status: config.status },
    });
    return config;
  });
}

/**
 * Un message reçu PROUVE que le canal est connecté (M5.8). Le statut stocké
 * n'est qu'un souvenir de ce que le fournisseur a dit — une reconnexion
 * abandonnée, un webhook d'état perdu, et il ment. Appelée par l'ingestion :
 * un canal « en attente » ou « en erreur » qui livre un message repasse
 * « connecté » (`last_sync_at` daté du message). Un canal désactivé par
 * l'utilisateur, lui, ne se rallume pas tout seul. Une seule requête, sans
 * lecture préalable : à coût constant sur le chemin d'un webhook.
 */
export async function confirmChannelConnected(
  db: TenantDb,
  channelId: string,
  at: Date = new Date(),
): Promise<{ healed: boolean }> {
  const { count } = await db.channelConfig.updateMany({
    where: {
      channelId,
      status: { in: [ChannelConfigStatus.pending, ChannelConfigStatus.error] },
    },
    data: { status: ChannelConfigStatus.connected, lastSyncAt: at },
  });
  // Un message reçu prouve aussi qu'un blocage est fini (M51.10).
  if (count > 0) await leverBlocageDeMessagerie(db, channelId);
  return { healed: count > 0 };
}

// ── Un numéro bloqué par WhatsApp, pour un temps (M51.10) ───────────────────
// WhatsApp bloque parfois un numéro quelques heures ou quelques jours. Ce
// n'est pas la liaison qui a lâché : relier à nouveau n'y change rien, il faut
// attendre. La configuration du canal garde donc le blocage À CÔTÉ de son
// statut — `error`, puisque rien ne se lit —, et c'est lui qui dit aux écrans
// « bloqué » plutôt que « à reconnecter ».

/** Jusqu'à quand un numéro est bloqué ; `jusqua` nul quand WhatsApp ne l'a pas dit. */
export type BlocageDeMessagerie = { jusqua: Date | null };

/** Le blocage que des données de connexion gardent, s'il y en a un — fonction PURE. */
export function blocageDe(connectionData: unknown): BlocageDeMessagerie | null {
  const brut = (connectionData as { blocage?: unknown } | null | undefined)
    ?.blocage;
  if (!brut || typeof brut !== "object") return null;
  const jusqua = (brut as { jusqua?: unknown }).jusqua;
  if (jusqua == null) return { jusqua: null };
  const date = new Date(String(jusqua));
  return Number.isNaN(date.getTime()) ? { jusqua: null } : { jusqua: date };
}

/**
 * Cette messagerie est-elle BLOQUÉE par WhatsApp, à l'instant ? Seulement
 * tant que rien ne s'y lit (`error`) et que l'échéance, si elle est connue,
 * n'est pas passée : après elle, c'est une messagerie à reconnecter comme une
 * autre. Fonction PURE.
 */
export function messagerieBloquee(
  config: { status: string; connectionData?: unknown } | null | undefined,
  now: Date = new Date(),
): BlocageDeMessagerie | null {
  if (!config || config.status !== ChannelConfigStatus.error) return null;
  const blocage = blocageDe(config.connectionData);
  if (!blocage) return null;
  return blocage.jusqua && blocage.jusqua <= now ? null : blocage;
}

/** Les données de connexion, en objet — vide pour tout ce qui n'en est pas un. */
function donneesDeConnexion(brut: unknown): Record<string, unknown> {
  return brut && typeof brut === "object" && !Array.isArray(brut)
    ? { ...(brut as Record<string, unknown>) }
    : {};
}

/**
 * NOTE qu'un numéro est bloqué par WhatsApp : plus rien ne se lit (`error`),
 * et la configuration garde jusqu'à quand — À CÔTÉ de ce qu'elle gardait déjà
 * (d'où la messagerie vient, M51.15).
 */
export async function noterBlocageDeMessagerie(
  db: TenantDb,
  channelId: string,
  blocage: BlocageDeMessagerie,
) {
  const config = await db.channelConfig.findFirst({
    where: { channelId },
    select: { connectionData: true },
  });
  const { count } = await db.channelConfig.updateMany({
    where: { channelId },
    data: {
      status: ChannelConfigStatus.error,
      connectionData: {
        ...donneesDeConnexion(config?.connectionData),
        blocage: { jusqua: blocage.jusqua?.toISOString() ?? null },
      } as Prisma.InputJsonValue,
    },
  });
  ensureAffected(count, "Configuration de messagerie");
  return { channelId, status: ChannelConfigStatus.error };
}

/** LÈVE le blocage noté : la session a dit autre chose. Sans effet s'il n'y en avait pas. */
export async function leverBlocageDeMessagerie(
  db: TenantDb,
  channelId: string,
): Promise<{ leve: boolean }> {
  const config = await db.channelConfig.findFirst({
    where: { channelId },
    select: { connectionData: true },
  });
  if (!blocageDe(config?.connectionData)) return { leve: false };
  // Seul le blocage s'en va : le reste des données de connexion est gardé.
  const { blocage: _blocage, ...reste } = donneesDeConnexion(
    config?.connectionData,
  );
  await db.channelConfig.updateMany({
    where: { channelId },
    data: {
      connectionData:
        Object.keys(reste).length > 0
          ? (reste as Prisma.InputJsonValue)
          : Prisma.DbNull,
    },
  });
  return { leve: true };
}

/** Met à jour le statut de connexion d'un canal (last_sync_at, erreurs). */
export async function setChannelConfigStatus(
  db: TenantDb,
  channelId: string,
  status: ChannelConfigStatus,
  lastSyncAt?: Date,
) {
  const { count } = await db.channelConfig.updateMany({
    where: { channelId },
    data: { status, ...(lastSyncAt ? { lastSyncAt } : {}) },
  });
  ensureAffected(count, "Configuration de messagerie");
  // Reliée : un blocage noté ne tient plus (M51.10).
  if (status === ChannelConfigStatus.connected) {
    await leverBlocageDeMessagerie(db, channelId);
  }
  return { channelId, status };
}
