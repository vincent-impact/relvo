import type { Prisma } from "../generated/prisma/client";
import {
  Actor,
  ConversationStatus,
  ConversationType,
  SubjectStatus,
  TaskStatus,
} from "../generated/prisma/enums";
import { prisma } from "../index";
import type { TenantDb } from "../tenant";
import { EVENT_TYPES, logEvent } from "./events";

// LE NETTOYAGE (`ecarts`, « Le nettoyage : ce qui n'a pas de sujet ne reste
// pas ») — ce qui tient la mémoire de Relvo à ce qui sert. Quatre règles, dont
// trois vivent ici :
//
//   1. LA SUPPRESSION. Supprimer un canal ou un compte efface aussitôt tout ce
//      qui en dépend (les cascades de la base, puis la file de suppression pour
//      les fichiers). Supprimer un SUJET ne supprime pas ses conversations :
//      seule l'attache message-sujet et conversation-sujet disparaît. Un
//      dossier, lui, ne détruit rien : son contenu remonte chez son père.
//
//   2. L'EXPIRATION. Rattacher un message à un sujet, c'est dire qu'il compte.
//      Un message qu'AUCUN sujet ne porte, vieux de plus de trente jours, n'a
//      plus de raison de rester : il est effacé, texte et pièces, que sa
//      conversation soit active ou ignorée. Ce qu'un sujet porte reste tant
//      que le sujet existe.
//        · Une conversation E-MAIL dont il ne reste aucun message disparaît
//          avec eux : un objet vide ne veut rien dire.
//        · Une conversation de MESSAGERIE reste, même vide : c'est un fil
//          continu, sans début ni fin — et c'est elle qui retient qu'un fil est
//          ignoré, ou comment un groupe a été jugé.
//        · Une conversation e-mail IGNORÉE qui refuse encore du courrier reste
//          le temps qu'elle en refuse : c'est sa sourdine qui travaille.
//
//   3. L'EFFACEMENT DES SUJETS FERMÉS. Fermer un sujet, c'est le sortir de la
//      zone d'intérêt sans le valider. Trente jours après sa fermeture il est
//      effacé pour de bon — tâches et journal compris ; ses messages
//      redeviennent ordinaires et expirent par la règle 2. Un sujet VALIDÉ ne
//      s'efface jamais ; rouvrir un sujet fermé annule le compte à rebours.
//
//   4. L'IGNORANCE n'efface rien : elle empêche d'accumuler (`./reception`).
//
//   5. LES TÂCHES (M30.6). Une tâche naît d'un message : tant qu'elle est
//      OUVERTE, son message ne s'efface pas, sujet ou non — elle perdrait ce
//      qui la justifie. Une tâche SANS DATE que personne n'a faite se retire
//      d'elle-même deux mois après sa création : passé ce délai, on peut
//      espérer que l'interlocuteur a relancé. Elle quitte les listes, rien
//      n'est effacé en base, le journal le dit ; son message suit alors la
//      règle 2.
//
// Les règles 2 et 3 tournent ensemble, une fois par jour, compte par compte
// (`nettoyerLeCompte`), et disent d'abord ce qu'elles feraient
// (`simulerLeNettoyage`) — les deux lisent LES MÊMES filtres, écrits une fois
// ci-dessous. La garde de la réception (`estTropAncienPourEntrer`) empêche un
// message expiré de revenir quand un fournisseur le rejoue.
//
// Aucun fichier n'est touché ici : effacer la ligne d'une pièce met sa clé dans
// la file de suppression (le déclencheur de M4.6), que le drainage vide.

/** Au-delà de ce délai, ce qu'aucun sujet ne porte n'est plus gardé — ni importé. */
export const RETENTION_SANS_SUJET_JOURS = 30;

/** La date avant laquelle un message sans sujet a expiré. */
export function horizonDuNettoyage(now: Date = new Date()): Date {
  return new Date(now.getTime() - RETENTION_SANS_SUJET_JOURS * 86_400_000);
}

/**
 * Un message daté d'avant l'horizon ne s'importe plus : il aurait expiré
 * aussitôt. C'est ce qui empêche un fournisseur qui rejoue son historique de
 * ramener ce que le nettoyage a effacé — et de le faire trier une seconde fois.
 */
export function estTropAncienPourEntrer(
  date: Date | null | undefined,
  now: Date = new Date(),
): boolean {
  return !!date && date.getTime() < horizonDuNettoyage(now).getTime();
}

/** Une tâche sans date qui n'est pas faite se retire au bout de ce délai. */
export const RETRAIT_TACHE_SANS_DATE_JOURS = 60;

/** La date avant laquelle une tâche sans date, toujours ouverte, se retire. */
export function horizonDesTaches(now: Date = new Date()): Date {
  return new Date(now.getTime() - RETRAIT_TACHE_SANS_DATE_JOURS * 86_400_000);
}

/** Une tâche OUVERTE, sans date, créée avant l'horizon des tâches : elle se retire. */
function tacheARetirer(horizonTaches: Date): Prisma.TaskWhereInput {
  return {
    status: TaskStatus.open,
    startDate: null,
    createdAt: { lt: horizonTaches },
  };
}

/** Une tâche ouverte qui RESTE après le passage : elle retient son message. */
function tacheQuiRetient(horizonTaches: Date): Prisma.TaskWhereInput {
  return { status: TaskStatus.open, NOT: tacheARetirer(horizonTaches) };
}

/** Un sujet FERMÉ depuis plus longtemps que l'horizon : il s'efface. */
function sujetAEffacer(horizon: Date): Prisma.SubjectWhereInput {
  return { status: SubjectStatus.closed, closedAt: { lt: horizon } };
}

/**
 * QUAND un sujet à la corbeille s'effacera : trente jours après y être entré —
 * le passage du matin qui suit l'emporte. Rien pour un sujet en cours ou
 * terminé, qui ne s'efface jamais. C'est la même borne que `sujetAEffacer` :
 * ce que l'écran annonce est ce que le nettoyage fera.
 */
export function effacementDuSujet(sujet: {
  status: SubjectStatus;
  closedAt: Date | null;
}): Date | null {
  if (sujet.status !== SubjectStatus.closed || !sujet.closedAt) return null;
  return new Date(
    sujet.closedAt.getTime() + RETENTION_SANS_SUJET_JOURS * 86_400_000,
  );
}

/**
 * Un message EXPIRÉ : daté d'avant l'horizon, porté par aucun sujet — ou par
 * un sujet qui s'efface au même passage —, sans pièce rangée dans un sujet qui
 * reste, et qui ne porte aucune tâche ouverte — sauf celle qui se retire au
 * même passage.
 */
function messageExpire(
  horizon: Date,
  horizonTaches: Date,
): Prisma.MessageWhereInput {
  const condamne = sujetAEffacer(horizon);
  return {
    AND: [
      { OR: [{ subjectId: null }, { subject: { is: condamne } }] },
      {
        // La date du message, comme la liste la montre : reçu, sinon envoyé,
        // sinon créé.
        OR: [
          { receivedAt: { lt: horizon } },
          { receivedAt: null, sentAt: { lt: horizon } },
          { receivedAt: null, sentAt: null, createdAt: { lt: horizon } },
        ],
      },
      {
        attachments: {
          none: { subject: { is: { NOT: condamne } } },
        },
      },
      { tasks: { none: tacheQuiRetient(horizonTaches) } },
    ],
  };
}

/**
 * Une conversation E-MAIL qui ne garde rien : tous ses messages expirent (ou
 * elle n'en a déjà plus), aucun sujet qui reste n'y tient, aucune tâche
 * ouverte ne tient à elle, et — si elle est ignorée — elle n'a refusé aucun
 * courrier depuis l'horizon. Son dernier
 * message date d'avant l'horizon ; une conversation qui n'en a jamais eu doit
 * elle-même avoir trente jours — jamais une conversation qui vient de naître
 * et attend son premier message.
 */
function conversationEmailVide(
  horizon: Date,
  horizonTaches: Date,
): Prisma.ConversationWhereInput {
  const condamne = sujetAEffacer(horizon);
  return {
    type: ConversationType.email_subject,
    messages: { every: messageExpire(horizon, horizonTaches) },
    subjects: { every: { subject: { is: condamne } } },
    tasks: { none: tacheQuiRetient(horizonTaches) },
    AND: [
      {
        OR: [
          { lastMessageAt: { lt: horizon } },
          { lastMessageAt: null, createdAt: { lt: horizon } },
        ],
      },
    ],
    OR: [
      { status: ConversationStatus.active },
      {
        status: ConversationStatus.ignored,
        OR: [{ unimportedLastAt: null }, { unimportedLastAt: { lt: horizon } }],
      },
    ],
  };
}

/**
 * Le bilan ne compte que les pièces STOCKÉES : une référence (M25.3) part avec
 * son message sans rien rendre au stockage, son poids n'est qu'annoncé. C'est
 * un MAJORANT depuis la déduplication (M25.8) : une pièce expirée qui partage
 * son fichier avec une pièce qui reste est comptée, mais son fichier ne part
 * pas — la file de suppression l'épargne.
 */
const PIECE_STOCKEE: Prisma.AttachmentWhereInput = {
  storageKey: { not: null },
};

/** Ce qu'un passage du nettoyage retire — ou retirerait. */
export type BilanNettoyage = {
  /** Sujets fermés depuis plus de trente jours, effacés. */
  sujetsFermes: number;
  /** Messages sans sujet de plus de trente jours, effacés. */
  messages: number;
  /** Leurs pièces jointes STOCKÉES, et leur poids connu en octets. */
  pieces: number;
  octets: number;
  /** Conversations e-mail qui ne gardaient plus rien, disparues avec leurs messages. */
  conversationsEmail: number;
  /** Tâches sans date, jamais faites, retirées deux mois après leur création. */
  tachesRetirees: number;
};

export function bilanVide(): BilanNettoyage {
  return {
    sujetsFermes: 0,
    messages: 0,
    pieces: 0,
    octets: 0,
    conversationsEmail: 0,
    tachesRetirees: 0,
  };
}

export function additionnerBilans(
  a: BilanNettoyage,
  b: BilanNettoyage,
): BilanNettoyage {
  return {
    sujetsFermes: a.sujetsFermes + b.sujetsFermes,
    messages: a.messages + b.messages,
    pieces: a.pieces + b.pieces,
    octets: a.octets + b.octets,
    conversationsEmail: a.conversationsEmail + b.conversationsEmail,
    tachesRetirees: a.tachesRetirees + b.tachesRetirees,
  };
}

/** Un passage a-t-il quelque chose à retirer ? */
export function bilanEstVide(b: BilanNettoyage): boolean {
  return (
    b.sujetsFermes + b.messages + b.conversationsEmail + b.tachesRetirees === 0
  );
}

/**
 * Ce que le nettoyage RETIRERAIT du compte maintenant — la SIMULATION : rien
 * n'est écrit. Les mêmes filtres que le passage réel.
 */
export async function simulerLeNettoyage(
  db: TenantDb,
  now: Date = new Date(),
): Promise<BilanNettoyage> {
  const horizon = horizonDuNettoyage(now);
  const horizonTaches = horizonDesTaches(now);
  const expire = messageExpire(horizon, horizonTaches);
  const [sujetsFermes, messages, pieces, conversationsEmail, tachesRetirees] =
    await Promise.all([
      db.subject.count({ where: sujetAEffacer(horizon) }),
      db.message.count({ where: expire }),
      db.attachment.aggregate({
        where: { message: { is: expire }, ...PIECE_STOCKEE },
        _count: { _all: true },
        _sum: { fileSize: true },
      }),
      db.conversation.count({
        where: conversationEmailVide(horizon, horizonTaches),
      }),
      // Celles d'un sujet qui s'efface au même passage partent avec lui.
      db.task.count({
        where: {
          ...tacheARetirer(horizonTaches),
          NOT: { subject: { is: sujetAEffacer(horizon) } },
        },
      }),
    ]);
  return {
    sujetsFermes,
    messages,
    pieces: pieces._count._all,
    octets: pieces._sum.fileSize ?? 0,
    conversationsEmail,
    tachesRetirees,
  };
}

/**
 * UN PASSAGE du nettoyage sur un compte, dans l'ordre qui garde chaque étape
 * cohérente même si la suivante n'a pas lieu :
 *
 *   a. les sujets fermés depuis plus de trente jours s'effacent — leurs
 *      messages redeviennent ordinaires ;
 *   a'. les tâches sans date, jamais faites, de plus de deux mois se retirent,
 *      une entrée de journal par tâche — leurs messages ne sont plus retenus ;
 *   b. les messages sans sujet de plus de trente jours s'effacent, pièces
 *      comprises (leurs clés partent en file de suppression) ;
 *   c. les conversations e-mail qui ne gardent plus rien disparaissent ;
 *   d. chaque conversation qui a perdu son dernier message retrouve le
 *      dernier qui lui reste — c'est lui qui la range dans « à trier » ou
 *      « suivies » ; une conversation de messagerie vidée n'est plus ni l'un
 *      ni l'autre, jusqu'à son prochain message.
 *
 * Journalisé une fois par passage, quand il a retiré quelque chose. Se rejoue
 * sans effet : ce qui est parti n'est plus à retirer.
 */
export async function nettoyerLeCompte(
  db: TenantDb,
  accountId: string,
  now: Date = new Date(),
): Promise<BilanNettoyage> {
  const horizon = horizonDuNettoyage(now);

  const { count: sujetsFermes } = await db.subject.deleteMany({
    where: sujetAEffacer(horizon),
  });

  const horizonTaches = horizonDesTaches(now);
  const aRetirer = await db.task.findMany({
    where: tacheARetirer(horizonTaches),
    select: { id: true, title: true, subjectId: true, messageId: true },
  });
  let tachesRetirees = 0;
  for (const t of aRetirer) {
    await db.$transaction(async (tx) => {
      const { count } = await tx.task.updateMany({
        where: { id: t.id, status: TaskStatus.open },
        data: { status: TaskStatus.deleted },
      });
      if (count === 0) return;
      tachesRetirees += 1;
      await logEvent(tx, {
        entityType: "task",
        entityId: t.id,
        taskId: t.id,
        subjectId: t.subjectId,
        messageId: t.messageId,
        eventType: EVENT_TYPES.taskExpired,
        title: `Tâche retirée, sans date depuis deux mois : ${t.title}`,
        actor: Actor.system,
      });
    });
  }

  const expire = messageExpire(horizon, horizonTaches);
  const pieces = await db.attachment.aggregate({
    where: { message: { is: expire }, ...PIECE_STOCKEE },
    _count: { _all: true },
    _sum: { fileSize: true },
  });
  const { count: messages } = await db.message.deleteMany({ where: expire });

  const { count: conversationsEmail } = await db.conversation.deleteMany({
    where: conversationEmailVide(horizon, horizonTaches),
  });

  // Le dernier message de chaque conversation qui a perdu le sien.
  const orphelines = await db.conversation.findMany({
    where: { lastMessageId: null, messages: { some: {} } },
    select: { id: true },
  });
  for (const c of orphelines) {
    const dernier = await db.message.findFirst({
      where: { conversationId: c.id },
      orderBy: [
        { receivedAt: { sort: "desc", nulls: "last" } },
        { sentAt: { sort: "desc", nulls: "last" } },
        { createdAt: "desc" },
      ],
      select: { id: true, receivedAt: true, sentAt: true, createdAt: true },
    });
    if (!dernier) continue;
    await db.conversation.updateMany({
      where: { id: c.id, lastMessageId: null },
      data: {
        lastMessageId: dernier.id,
        lastMessageAt:
          dernier.receivedAt ?? dernier.sentAt ?? dernier.createdAt,
      },
    });
  }

  const bilan: BilanNettoyage = {
    sujetsFermes,
    messages,
    pieces: pieces._count._all,
    octets: pieces._sum.fileSize ?? 0,
    conversationsEmail,
    tachesRetirees,
  };
  if (!bilanEstVide(bilan)) {
    await db.$transaction((tx) =>
      logEvent(tx, {
        entityType: "system",
        entityId: accountId,
        eventType: EVENT_TYPES.nettoyage,
        title: "Nettoyage : ce qu'aucun sujet ne porte, passé trente jours",
        actor: Actor.system,
        metadata: {
          ...bilan,
          horizon: horizon.toISOString(),
          horizonTaches: horizonTaches.toISOString(),
        },
      }),
    );
  }
  return bilan;
}

/**
 * Tous les comptes — cross-tenant, pour le cron qui passe le nettoyage : il
 * ouvre ensuite un client tenant par compte. Le nettoyage ne dépend ni de
 * l'assistant ni de l'activité : ce qui n'a pas de sujet expire partout.
 */
export async function listComptesANettoyer(): Promise<string[]> {
  const rows = await prisma.account.findMany({
    select: { id: true },
    orderBy: { id: "asc" },
  });
  return rows.map((r) => r.id);
}
