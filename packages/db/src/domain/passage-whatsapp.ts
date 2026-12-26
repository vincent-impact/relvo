import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import {
  Actor,
  ChannelConfigStatus,
  ChannelType,
  ConversationType,
  QuestionScope,
  QuestionStatus,
} from "../generated/prisma/enums";
import { prisma } from "../index";
import type { TenantDb, Tx } from "../tenant";
import { assertFound, DomainError } from "./errors";
import { EVENT_TYPES, logEvent } from "./events";
import { ensureAffected } from "./helpers";
import {
  askQuestion,
  canalDeLEtapeDePassage,
  ETAPE_PASSAGE_WHATSAPP,
  etapeDePassage,
  REPONSES_DE_PASSAGE,
} from "./questions";

// LE PASSAGE DE WHATSAPP AU SERVEUR DE L'ORGANISATION (M51.15). Une messagerie
// reliée par l'agrégateur y a sa session ; personne ne peut la transférer. Le
// passage se PROPOSE, il ne bascule pas : Relvo pose une question au dirigeant
// — relier son téléphone à nouveau, par un code —, et tant qu'il n'a pas fait
// le geste, l'agrégateur continue de lire, sans coupure. Quand la session du
// serveur est reliée au MÊME numéro, le canal change de fournisseur en gardant
// son identité : ses conversations, ses sujets, son nom.
//
// CE QUI SE RENOMME, en une transaction (`passerWhatsAppAuServeur`) — les
// identifiants en base sont ceux de l'agrégateur, le serveur parle ceux de
// WhatsApp :
//
//   · un GROUPE : son fil et sa clé, avec l'identifiant WhatsApp du groupe,
//     que l'appelant a lu chez l'agrégateur tant que le compte y existe ;
//   · une PERSONNE : son fil, d'après son numéro — sa clé le porte déjà ;
//   · les messages de ces conversations suivent leur fil ;
//   · les messages des DERNIÈRES MINUTES prennent l'identifiant WhatsApp. Les
//     deux fournisseurs voient les mêmes messages : pendant la bascule, l'un
//     peut livrer ce que l'autre a déjà rangé, ou le perdre. La réception du
//     serveur reprend donc un peu AVANT la bascule (`depuis`), et ce qu'elle
//     relit, déjà là sous le même identifiant, n'entre pas deux fois.
//
// RIEN NE SE RELIT au-delà : l'historique ne s'importe pas (M51.12).
//
// Un groupe que l'agrégateur ne sait plus nommer garde son ancien fil : son
// prochain message ouvrira une conversation neuve. Le bilan les compte.

/** Ce que les données de connexion d'une messagerie passée retiennent de son passé. */
export type PassageDeMessagerie = {
  fournisseur: "unipile";
  /** L'identifiant que la messagerie avait chez l'agrégateur, pour la trace et le retrait. */
  compte: string;
  /** ISO : quand elle est passée au serveur. */
  le: string;
  /** L'ancien compte est retiré chez l'agrégateur. Tant que non, un cron le retente. */
  retire: boolean;
};

/** D'où une messagerie vient, si elle est passée — fonction PURE. */
export function passageDe(connectionData: unknown): PassageDeMessagerie | null {
  const brut = (connectionData as { passeDe?: unknown } | null | undefined)
    ?.passeDe as Partial<PassageDeMessagerie> | null | undefined;
  if (!brut || typeof brut !== "object") return null;
  if (typeof brut.compte !== "string" || typeof brut.le !== "string") {
    return null;
  }
  return {
    fournisseur: "unipile",
    compte: brut.compte,
    le: brut.le,
    retire: brut.retire === true,
  };
}

/**
 * Le numéro d'une messagerie, en chiffres seuls, d'après le nom que son canal
 * porte ; `null` si ce nom n'est pas un numéro (l'agrégateur ne le donne pas
 * toujours). Fonction PURE.
 */
export function numeroDeLaMessagerie(
  identifier: string | null | undefined,
): string | null {
  const brut = identifier?.trim() ?? "";
  if (!/^\+?[\d\s().-]+$/.test(brut)) return null;
  const chiffres = brut.replace(/\D/g, "");
  return chiffres.length >= 8 && chiffres.length <= 15 ? chiffres : null;
}

/**
 * Le fil d'une personne chez le serveur, d'après la clé de sa conversation :
 * `wa-direct:+33600000002` → `33600000002@c.us`. `null` quand la clé ne porte
 * pas de numéro — la conversation garde alors son ancien fil. Fonction PURE.
 */
export function filDUnePersonne(cle: string): string | null {
  const m = /^wa-direct:\+?(\d{6,15})$/.exec(cle.trim());
  return m ? `${m[1]}@c.us` : null;
}

type CanalAPasser = {
  id: string;
  accountId: string;
  identifier: string;
  numero: string;
  compte: string;
};

async function canalAPasser(
  db: TenantDb,
  channelId: string,
): Promise<CanalAPasser> {
  const channel = assertFound(
    await db.channel.findFirst({
      where: { id: channelId },
      select: {
        id: true,
        accountId: true,
        type: true,
        identifier: true,
        config: { select: { provider: true, externalAccountId: true } },
      },
    }),
    "Messagerie",
  );
  if (channel.type !== ChannelType.whatsapp) {
    throw new DomainError(
      "INVALID_STATE",
      "Seul WhatsApp passe au serveur de l'organisation.",
    );
  }
  if (!channel.config?.externalAccountId) {
    throw new DomainError(
      "INVALID_STATE",
      "Ce WhatsApp n'est pas relié : rien à passer.",
    );
  }
  if (channel.config.provider !== "unipile") {
    throw new DomainError(
      "INVALID_STATE",
      "Ce WhatsApp est déjà lu par le serveur de l'organisation.",
    );
  }
  const numero = numeroDeLaMessagerie(channel.identifier);
  if (!numero) {
    throw new DomainError(
      "INVALID_STATE",
      "Le numéro de ce WhatsApp n'est pas connu : le passage ne saurait pas à quel téléphone demander le code.",
    );
  }
  return {
    id: channel.id,
    accountId: channel.accountId,
    identifier: channel.identifier,
    numero,
    compte: channel.config.externalAccountId,
  };
}

/**
 * PROPOSE le passage : la question de Relvo, dans sa voix, qui ouvre le
 * parcours ; la bascule la ferme (`passerWhatsAppAuServeur`). Une question
 * ouverte pour ce canal n'est pas reposée. L'appelant la pousse : elle naît
 * hors écran, par le script.
 */
export async function proposerLePassageWhatsApp(
  db: TenantDb,
  channelId: string,
) {
  const channel = await canalAPasser(db, channelId);
  const step = etapeDePassage(channel.id);
  const deja = await db.relvoQuestion.findFirst({
    where: { originStep: step, status: QuestionStatus.open },
    select: { id: true },
  });
  const question = await askQuestion(db, {
    scope: QuestionScope.account,
    text: "Je lis désormais WhatsApp moi-même, sans intermédiaire. Pour continuer, reliez votre téléphone à nouveau, par un code : vos conversations et vos sujets restent, rien ne se perd.",
    proposedAnswers: REPONSES_DE_PASSAGE,
    originStep: step,
  });
  return { question, deja: deja != null, numero: channel.numero };
}

/**
 * RETIRE la proposition faite à tort : sa question disparaît, la pastille de
 * Relvo avec elle, et l'agrégateur continue de lire, comme avant. C'est qui a
 * proposé qui retire, par le script ; le journal le garde.
 */
export async function retirerLaPropositionDePassage(
  db: TenantDb,
  channelId: string,
): Promise<{ retiree: boolean }> {
  const channel = await canalAPasser(db, channelId);
  const step = etapeDePassage(channel.id);
  return db.$transaction(async (tx) => {
    const { count } = await tx.relvoQuestion.deleteMany({
      where: { originStep: step },
    });
    if (count === 0) return { retiree: false };
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: channel.id,
      eventType: EVENT_TYPES.questionDismissed,
      title: "Proposition retirée : relier WhatsApp à nouveau",
      actor: Actor.system,
      metadata: { originStep: step, outcome: "proposal-withdrawn" },
    });
    return { retiree: true };
  });
}

/** Le passage de ce canal a-t-il été proposé — question posée, quel que soit son état ? */
async function estPropose(db: TenantDb | Tx, channelId: string) {
  const q = await db.relvoQuestion.findFirst({
    where: { originStep: etapeDePassage(channelId) },
    select: { id: true },
  });
  return q != null;
}

/**
 * Le WhatsApp du compte dont le passage est PROPOSÉ et qui passe encore par
 * l'agrégateur — la fiche d'une activité lui montre le geste, pour qui
 * n'ouvre pas l'échange. `null` : rien à passer.
 */
export async function whatsappAPasser(
  db: TenantDb | Tx,
): Promise<string | null> {
  const questions = await db.relvoQuestion.findMany({
    where: { originStep: { startsWith: `${ETAPE_PASSAGE_WHATSAPP}/` } },
    select: { originStep: true },
  });
  const vises = questions
    .map((q) => canalDeLEtapeDePassage(q.originStep))
    .filter((id): id is string => id != null);
  if (vises.length === 0) return null;
  const canal = await db.channel.findFirst({
    where: {
      id: { in: vises },
      type: ChannelType.whatsapp,
      config: { provider: "unipile", externalAccountId: { not: null } },
    },
    select: { id: true },
  });
  return canal?.id ?? null;
}

/** Un WhatsApp, vu du parcours qui le passe au serveur. */
export type WhatsAppAuPassage = {
  id: string;
  /** Son numéro, en chiffres seuls : c'est à lui que le code est demandé. */
  numero: string;
  /**
   * `a-relier` : proposé, et encore lu par l'agrégateur. `relie` : passé — ses
   * conversations et ses sujets n'ont pas bougé.
   */
  etat: "a-relier" | "relie";
};

/**
 * Ce que le parcours lit d'un WhatsApp à passer. `null` : il n'existe pas, ou
 * rien ne le concerne — ni proposé, ni passé.
 */
export async function whatsappAuPassage(
  db: TenantDb,
  channelId: string,
): Promise<WhatsAppAuPassage | null> {
  if (!z.uuid().safeParse(channelId).success) return null;
  const canal = await db.channel.findFirst({
    where: { id: channelId, type: ChannelType.whatsapp },
    select: {
      id: true,
      identifier: true,
      config: {
        select: {
          provider: true,
          status: true,
          externalAccountId: true,
          connectionData: true,
        },
      },
    },
  });
  const numero = numeroDeLaMessagerie(canal?.identifier);
  if (!canal?.config || !numero) return null;
  if (
    canal.config.provider === "waha" &&
    passageDe(canal.config.connectionData)
  ) {
    return { id: canal.id, numero, etat: "relie" };
  }
  if (
    canal.config.provider === "unipile" &&
    canal.config.externalAccountId &&
    (await estPropose(db, canal.id))
  ) {
    return { id: canal.id, numero, etat: "a-relier" };
  }
  return null;
}

const renommage = z.object({
  ancien: z.string().trim().min(1).max(255),
  neuf: z.string().trim().min(1).max(255),
});

export const passerWhatsAppAuServeurSchema = z.object({
  /** La session du serveur : elle porte le nom du canal, et devient son compte. */
  session: z.string().trim().min(1).max(255),
  /** Le numéro que la session a relié, en chiffres seuls : le même, ou rien. */
  numero: z
    .string()
    .trim()
    .regex(/^\d{8,15}$/),
  /** Les groupes : le fil de l'agrégateur → l'identifiant WhatsApp du groupe. */
  groupes: z.array(renommage).max(5000),
  /** Les messages récents : l'identifiant de l'agrégateur → celui de WhatsApp. */
  messages: z.array(renommage).max(5000),
  /** D'où la réception du serveur reprend : un peu avant la bascule. */
  depuis: z.date(),
});
export type PasserWhatsAppAuServeurInput = z.input<
  typeof passerWhatsAppAuServeurSchema
>;

export type BilanDuPassageWhatsApp = {
  channelId: string;
  /** Le compte à retirer chez l'agrégateur — par l'appelant. */
  ancienCompte: string;
  groupes: { renommes: number; laisses: number };
  personnes: { renommees: number; laissees: number };
  messages: number;
};

/**
 * BASCULE le WhatsApp d'un compte de l'agrégateur au serveur de
 * l'organisation. Le canal garde son identité ; seule sa configuration change
 * — le fournisseur, le compte (la session), la trace de son passé —, et ses
 * fils prennent les identifiants de WhatsApp. Le numéro doit être le même :
 * un autre est refusé, rien ne bouge. Le passage doit avoir été PROPOSÉ. La
 * question encore ouverte se ferme, répondue par la liaison elle-même. Rend
 * l'ancien compte, que l'appelant retire chez l'agrégateur.
 */
export async function passerWhatsAppAuServeur(
  db: TenantDb,
  channelId: string,
  input: PasserWhatsAppAuServeurInput,
): Promise<BilanDuPassageWhatsApp> {
  const data = passerWhatsAppAuServeurSchema.parse(input);
  const canal = await canalAPasser(db, channelId);
  if (!(await estPropose(db, canal.id))) {
    throw new DomainError(
      "INVALID_STATE",
      "Rien ne demande de relier ce WhatsApp à nouveau.",
    );
  }
  if (canal.numero !== data.numero) {
    throw new DomainError(
      "CONFLICT",
      "Ce n'est pas le même numéro : ce WhatsApp continue d'être lu comme avant.",
    );
  }

  // Ce qui se renomme, calculé AVANT la transaction — elle n'écrit que des lots.
  const conversations = await db.conversation.findMany({
    where: {
      channelId,
      type: {
        in: [ConversationType.whatsapp_group, ConversationType.whatsapp_direct],
      },
    },
    select: { id: true, type: true, key: true, externalThreadId: true },
  });
  const jid = new Map(data.groupes.map((g) => [g.ancien, g.neuf]));
  // Une clé est unique par compte : deux conversations ne prennent jamais le
  // même identifiant, et aucune n'en prend un qu'une autre porte déjà.
  const prises = new Set(conversations.map((c) => c.key));
  const ids: string[] = [];
  const fils: string[] = [];
  const cles: (string | null)[] = [];
  const bilan = {
    groupes: { renommes: 0, laisses: 0 },
    personnes: { renommees: 0, laissees: 0 },
  };
  for (const c of conversations) {
    if (c.type === ConversationType.whatsapp_group) {
      // Déjà nommé par WhatsApp : rien à faire, et rien à compter.
      if (c.externalThreadId?.endsWith("@g.us")) continue;
      const neuf = c.externalThreadId ? jid.get(c.externalThreadId) : null;
      const cle = neuf ? `wa-group:${neuf}` : null;
      if (!neuf || !cle || !neuf.endsWith("@g.us") || prises.has(cle)) {
        bilan.groupes.laisses += 1;
        continue;
      }
      prises.add(cle);
      ids.push(c.id);
      fils.push(neuf);
      cles.push(cle);
      bilan.groupes.renommes += 1;
      continue;
    }
    const neuf = filDUnePersonne(c.key);
    if (!neuf) {
      bilan.personnes.laissees += 1;
      continue;
    }
    if (c.externalThreadId === neuf) continue;
    ids.push(c.id);
    fils.push(neuf);
    cles.push(null);
    bilan.personnes.renommees += 1;
  }
  const anciens = data.messages.map((m) => m.ancien);
  const neufs = data.messages.map((m) => m.neuf);

  const now = new Date();
  const passeDe: PassageDeMessagerie = {
    fournisseur: "unipile",
    compte: canal.compte,
    le: now.toISOString(),
    retire: false,
  };
  try {
    return await db.$transaction(
      async (tx) => {
        const { count } = await tx.channelConfig.updateMany({
          where: { channelId, provider: "unipile" },
          data: {
            provider: "waha",
            externalAccountId: data.session,
            status: ChannelConfigStatus.connected,
            // La date de la liaison, pour la réception du serveur : elle ne
            // remonte jamais plus haut.
            lastSyncAt: data.depuis,
            connectionData: { passeDe } as Prisma.InputJsonValue,
          },
        });
        ensureAffected(count, "Configuration de messagerie");
        if (ids.length > 0) {
          await tx.$executeRaw`
            UPDATE conversations c
            SET external_thread_id = v.fil, key = COALESCE(v.cle, c.key)
            FROM unnest(${ids}::uuid[], ${fils}::text[], ${cles}::text[]) AS v(id, fil, cle)
            WHERE c.account_id = ${canal.accountId}::uuid
              AND c.channel_id = ${channelId}::uuid
              AND c.id = v.id
          `;
          await tx.$executeRaw`
            UPDATE messages m
            SET external_thread_id = v.fil
            FROM unnest(${ids}::uuid[], ${fils}::text[]) AS v(id, fil)
            WHERE m.account_id = ${canal.accountId}::uuid
              AND m.channel_id = ${channelId}::uuid
              AND m.conversation_id = v.id
              AND m.external_thread_id IS NOT NULL
          `;
        }
        const messages =
          anciens.length > 0
            ? await tx.$executeRaw`
                UPDATE messages m
                SET external_id = v.neuf
                FROM unnest(${anciens}::text[], ${neufs}::text[]) AS v(ancien, neuf)
                WHERE m.account_id = ${canal.accountId}::uuid
                  AND m.channel_id = ${channelId}::uuid
                  AND m.external_id = v.ancien
              `
            : 0;
        await logEvent(tx as Tx, {
          entityType: "system",
          entityId: channelId,
          eventType: EVENT_TYPES.channelConfigUpdated,
          title: "WhatsApp passé au serveur de l'organisation",
          actor: Actor.user,
          metadata: {
            status: ChannelConfigStatus.connected,
            passage: { de: "unipile", vers: "waha", compte: canal.compte },
            ...bilan,
            messages,
          },
        });
        // La liaison vaut réponse à la question de passage, jamais le clic.
        const q = await tx.relvoQuestion.findFirst({
          where: {
            originStep: etapeDePassage(channelId),
            status: QuestionStatus.open,
          },
          select: { id: true, text: true },
        });
        if (q) {
          const answer = "WhatsApp relié à nouveau";
          await tx.relvoQuestion.update({
            where: { id: q.id },
            data: {
              status: QuestionStatus.answered,
              answer,
              answeredAt: now,
            },
          });
          await logEvent(tx as Tx, {
            entityType: "system",
            entityId: q.id,
            eventType: EVENT_TYPES.questionAnswered,
            title: `Réponse à Relvo : ${q.text}`,
            description: answer,
            actor: Actor.system,
            metadata: {
              outcome: "whatsapp-passed",
              originStep: etapeDePassage(channelId),
            },
          });
        }
        return {
          channelId,
          ancienCompte: canal.compte,
          ...bilan,
          messages,
        };
      },
      { timeout: 60_000, maxWait: 10_000 },
    );
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      throw new DomainError(
        "CONFLICT",
        "Ce WhatsApp est déjà relié à Relvo par ce serveur.",
      );
    }
    throw err;
  }
}

/**
 * NOTE que l'ancien compte est retiré chez l'agrégateur : plus rien ne le
 * retentera. Garde le reste des données de connexion.
 */
export async function noterLAncienCompteRetire(
  db: TenantDb,
  channelId: string,
): Promise<{ note: boolean }> {
  const config = await db.channelConfig.findFirst({
    where: { channelId },
    select: { connectionData: true },
  });
  const passe = passageDe(config?.connectionData);
  if (!passe || passe.retire) return { note: false };
  await db.channelConfig.updateMany({
    where: { channelId },
    data: {
      connectionData: {
        ...(config!.connectionData as Record<string, unknown>),
        passeDe: { ...passe, retire: true },
      } as Prisma.InputJsonValue,
    },
  });
  return { note: true };
}

/** Un passage que les crons reprennent : proposé et pas encore basculé, ou basculé sans que l'ancien compte soit retiré. */
export type PassageEnRoute = {
  accountId: string;
  channelId: string;
  /** `a-basculer` : encore chez l'agrégateur. `a-retirer` : passé, l'ancien compte reste. */
  reste: "a-basculer" | "a-retirer";
  /** Le compte chez l'agrégateur. */
  compte: string;
};

/**
 * Les passages que rien n'a finis, TOUS COMPTES CONFONDUS — pour les crons :
 * une session reliée dont la bascule a échoué se rebascule, un ancien compte
 * qui n'a pas pu être retiré se retire.
 */
export async function passagesEnRoute(): Promise<PassageEnRoute[]> {
  const [questions, passes] = await Promise.all([
    prisma.relvoQuestion.findMany({
      where: { originStep: { startsWith: `${ETAPE_PASSAGE_WHATSAPP}/` } },
      select: { originStep: true },
    }),
    prisma.channelConfig.findMany({
      where: {
        provider: "waha",
        connectionData: { path: ["passeDe", "fournisseur"], equals: "unipile" },
      },
      select: { accountId: true, channelId: true, connectionData: true },
    }),
  ]);
  const vises = questions
    .map((q) => canalDeLEtapeDePassage(q.originStep))
    .filter((id): id is string => id != null);
  const aBasculer =
    vises.length > 0
      ? await prisma.channelConfig.findMany({
          where: {
            channelId: { in: vises },
            provider: "unipile",
            externalAccountId: { not: null },
            channel: { type: ChannelType.whatsapp },
          },
          select: { accountId: true, channelId: true, externalAccountId: true },
        })
      : [];
  return [
    ...aBasculer.map((c) => ({
      accountId: c.accountId,
      channelId: c.channelId,
      reste: "a-basculer" as const,
      compte: c.externalAccountId!,
    })),
    ...passes.flatMap((c) => {
      const passe = passageDe(c.connectionData);
      return passe && !passe.retire
        ? [
            {
              accountId: c.accountId,
              channelId: c.channelId,
              reste: "a-retirer" as const,
              compte: passe.compte,
            },
          ]
        : [];
    }),
  ];
}
