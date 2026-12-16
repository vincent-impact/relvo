import type { PrismaClient } from "@relvo/db";
// `@relvo/db/annuaire-messagerie` et non `@relvo/db` : l'index instancie le
// client de base, et le lanceur choisit la base AVANT de le charger.
import {
  avecLaCitation,
  ecrireMentions,
  idsDesMentions,
  type Annuaire,
} from "@relvo/db/annuaire-messagerie";
import type { Compte } from "./donnees";

// CE QUE LE BANC D'ESSAI LIT DES GROUPES (M34.2) — en LECTURE SEULE, par des
// `select` explicites. Tout reste en mémoire.
//
// Un message de groupe est chargé TEL QUE RELVO LE LIT : ses mentions résolues
// (« @vous », « @Prénom Nom »), et la réponse à un message du dirigeant
// rappelée en tête — par les fonctions mêmes de la réception.
//
// ⚠️ La TAILLE d'un groupe n'est pas en base : l'agrégateur la donne, et le
// banc ne l'appelle pas. La première lecture d'un groupe la reçoit en
// production ; ici elle juge sur le titre et ce qui s'y dit.

export type LecteurGroupes = Pick<
  PrismaClient,
  "conversation" | "message" | "task" | "eventLog" | "messagingIdentity"
>;

/** Caractères d'un message gardés en mémoire — au-delà de ce que la lecture montre. */
const TEXTE_GARDE = 2000;

export type MsgGroupe = {
  id: string;
  compte: string;
  conv: string;
  sens: "incoming" | "outgoing";
  /** L'identifiant brut de son auteur — ce qui tient lieu d'adresse dans un groupe. */
  exp: string | null;
  nom: string | null;
  /** Le texte tel que Relvo le lit : mentions résolues, citation du dirigeant en tête. */
  texte: string;
  /** ISO 8601 : reçu, sinon envoyé, sinon créé. */
  at: string;
  /** Il mentionne le dirigeant, ou répond à l'un de ses messages — posé à la réception. */
  mention: boolean;
  /** Le sujet que la production lui a donné, ou null. */
  sujetProd: string | null;
  pieces: { nom: string; etiquette: string | null }[];
};

export type Groupe = {
  id: string;
  compte: string;
  titre: string;
  etat: "active" | "ignored";
  ignorePar: string | null;
  /** La nature qu'il tient aujourd'hui, et depuis quand un avis l'a posée. */
  nature: string | null;
  jugeLe: string | null;
  cree: string;
  /** Depuis quand son canal est relié : avant, c'est de l'historique. */
  connecteLe: string | null;
};

export type DonneesGroupes = {
  groupes: Groupe[];
  /** Les messages de la fenêtre, dans l'ordre du temps. */
  messages: MsgGroupe[];
  /** Les sujets que chaque groupe portait avant la fenêtre. */
  avant: { conv: string; sujet: string; dernier: string; n: number }[];
  /** Les tâches ouvertes au début de la fenêtre, nées d'un message de groupe. */
  taches: {
    id: string;
    sujet: string | null;
    conv: string;
    titre: string;
    date: string | null;
    cree: string;
  }[];
  /** Ce que la production a fait des groupes sur la même fenêtre — des comptes, jamais un contenu. */
  production: {
    /** Les appels de la réception, sur un message de groupe. */
    appels: number;
    eur: number;
    tachesCreees: number;
    tachesAvecSujet: number;
    /** Groupes que Relvo a fait taire pendant la fenêtre. */
    ignores: number;
  };
};

type Borne = { gte?: Date; lt?: Date };
function dateDuMessage(borne: Borne) {
  return {
    OR: [
      { receivedAt: borne },
      { receivedAt: null, sentAt: borne },
      { receivedAt: null, sentAt: null, createdAt: borne },
    ],
  };
}
function parLots<T>(items: T[], taille: number): T[][] {
  const lots: T[][] = [];
  for (let i = 0; i < items.length; i += taille)
    lots.push(items.slice(i, i + taille));
  return lots;
}

/**
 * Les appels de la RÉCEPTION au journal : la lecture, et — tant qu'une
 * fenêtre de sept jours peut encore les atteindre — ceux du chemin qu'elle a
 * remplacé.
 */
const SOLLICITATIONS = new Set([
  "lecture",
  "tri",
  "structuration",
  "relecture",
]);

export async function chargerGroupes(
  db: LecteurGroupes,
  args: { comptes: Compte[]; debut: Date; fin: Date },
): Promise<DonneesGroupes> {
  const { debut, fin } = args;
  const ids = args.comptes.map((c) => c.id);
  const deGroupe = {
    accountId: { in: ids },
    conversation: { type: "whatsapp_group" as const },
  };
  const fenetre = { gte: debut, lt: fin };

  const [convs, bruts, avantBrut, taches, creees, avecSujet] =
    await Promise.all([
      db.conversation.findMany({
        where: { accountId: { in: ids }, type: "whatsapp_group" },
        select: {
          id: true,
          accountId: true,
          title: true,
          status: true,
          ignoredByActor: true,
          nature: true,
          triagedAt: true,
          createdAt: true,
          channel: { select: { config: { select: { lastSyncAt: true } } } },
        },
      }),
      db.message.findMany({
        where: {
          ...deGroupe,
          status: { not: "ignored" },
          ...dateDuMessage(fenetre),
        },
        select: {
          id: true,
          accountId: true,
          conversationId: true,
          direction: true,
          senderRaw: true,
          senderName: true,
          content: true,
          quotedSelfText: true,
          mentionsSelf: true,
          receivedAt: true,
          sentAt: true,
          createdAt: true,
          subjectId: true,
          attachments: {
            select: { name: true, aiLabel: true },
            orderBy: { createdAt: "asc" },
          },
        },
      }),
      db.message.groupBy({
        by: ["conversationId", "subjectId"],
        where: {
          ...deGroupe,
          subjectId: { not: null },
          ...dateDuMessage({ lt: debut }),
        },
        _max: { receivedAt: true, sentAt: true, createdAt: true },
        _count: { _all: true },
      }),
      // Ouvertes au début de la fenêtre : nées avant, pas encore cochées alors.
      db.task.findMany({
        where: {
          accountId: { in: ids },
          createdAt: { lt: debut },
          message: { conversation: { type: "whatsapp_group" } },
          OR: [
            { status: "open" },
            { status: "done", completedAt: { gte: debut } },
          ],
        },
        select: {
          id: true,
          subjectId: true,
          title: true,
          startDate: true,
          createdAt: true,
          message: { select: { conversationId: true } },
        },
      }),
      db.task.count({
        where: {
          accountId: { in: ids },
          createdAt: fenetre,
          message: { conversation: { type: "whatsapp_group" } },
        },
      }),
      db.task.count({
        where: {
          accountId: { in: ids },
          createdAt: fenetre,
          subjectId: { not: null },
          message: { conversation: { type: "whatsapp_group" } },
        },
      }),
    ]);

  // Les mentions se résolvent par l'annuaire du compte, comme à la lecture.
  const mentionnes = [
    ...new Set(bruts.flatMap((m) => idsDesMentions(m.content))),
  ];
  const annuaires = new Map<
    string,
    Map<string, { name: string | null; phone: string | null; isSelf: boolean }>
  >();
  for (const lot of parLots(mentionnes, 1000)) {
    const rows = await db.messagingIdentity.findMany({
      where: {
        accountId: { in: ids },
        OR: [{ internalId: { in: lot } }, { phone: { in: lot } }],
      },
      select: {
        accountId: true,
        internalId: true,
        phone: true,
        name: true,
        isSelf: true,
      },
      orderBy: { updatedAt: "asc" },
    });
    const voulus = new Set(lot);
    for (const r of rows) {
      const a =
        annuaires.get(r.accountId) ??
        annuaires.set(r.accountId, new Map()).get(r.accountId)!;
      for (const cle of [r.internalId, r.phone]) {
        if (!cle || !voulus.has(cle)) continue;
        const deja = a.get(cle);
        a.set(cle, {
          name: r.name ?? deja?.name ?? null,
          phone: r.phone ?? deja?.phone ?? null,
          isSelf: r.isSelf || Boolean(deja?.isSelf),
        });
      }
    }
  }
  const vide: Annuaire = new Map();

  const messages: MsgGroupe[] = bruts
    .map((m) => ({
      id: m.id,
      compte: m.accountId,
      conv: m.conversationId,
      sens: m.direction,
      exp: m.senderRaw,
      nom: m.senderName,
      texte: ecrireMentions(
        avecLaCitation(m.content, m.quotedSelfText),
        annuaires.get(m.accountId) ?? vide,
      ).slice(0, TEXTE_GARDE),
      at: (m.receivedAt ?? m.sentAt ?? m.createdAt).toISOString(),
      mention: m.direction === "incoming" && m.mentionsSelf,
      sujetProd: m.subjectId,
      pieces: m.attachments.map((a) => ({ nom: a.name, etiquette: a.aiLabel })),
    }))
    .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));

  return {
    groupes: convs.map((c) => ({
      id: c.id,
      compte: c.accountId,
      titre: c.title,
      etat: c.status,
      ignorePar: c.ignoredByActor,
      nature: c.nature,
      jugeLe: c.triagedAt?.toISOString() ?? null,
      cree: c.createdAt.toISOString(),
      connecteLe: c.channel.config?.lastSyncAt?.toISOString() ?? null,
    })),
    messages,
    avant: avantBrut
      .filter((a) => a.subjectId)
      .map((a) => ({
        conv: a.conversationId,
        sujet: a.subjectId!,
        dernier: new Date(
          Math.max(
            a._max.receivedAt?.getTime() ?? 0,
            a._max.sentAt?.getTime() ?? 0,
            a._max.createdAt?.getTime() ?? 0,
          ),
        ).toISOString(),
        n: a._count._all,
      })),
    taches: taches
      .filter((t) => t.message)
      .map((t) => ({
        id: t.id,
        sujet: t.subjectId,
        conv: t.message!.conversationId,
        titre: t.title,
        date: t.startDate ? t.startDate.toISOString().slice(0, 10) : null,
        cree: t.createdAt.toISOString(),
      })),
    production: {
      ...(await chargerAppels(db, ids, fenetre)),
      tachesCreees: creees,
      tachesAvecSujet: avecSujet,
      ignores: await db.eventLog.count({
        where: {
          accountId: { in: ids },
          eventType: "conversation_ignored",
          actor: "ai",
          createdAt: fenetre,
          entityId: { in: convs.map((c) => c.id) },
        },
      }),
    },
  };
}

/** Ce que l'ancien chemin a coûté sur les groupes : les appels rattachés à un message de groupe. */
async function chargerAppels(
  db: LecteurGroupes,
  ids: string[],
  fenetre: { gte: Date; lt: Date },
): Promise<{ appels: number; eur: number }> {
  const entrees = await db.eventLog.findMany({
    where: {
      accountId: { in: ids },
      eventType: "ia_sollicitation",
      createdAt: fenetre,
      messageId: { not: null },
    },
    select: { metadata: true, messageId: true },
  });
  const retenues = entrees
    .map((e) => {
      const m = (e.metadata ?? {}) as {
        sollicitation?: unknown;
        cout?: { eur?: unknown };
      };
      return {
        messageId: e.messageId!,
        sollicitation:
          typeof m.sollicitation === "string" ? m.sollicitation : "",
        eur: typeof m.cout?.eur === "number" ? m.cout.eur : 0,
      };
    })
    .filter((e) => SOLLICITATIONS.has(e.sollicitation));
  const deGroupe = new Set<string>();
  for (const lot of parLots(
    [...new Set(retenues.map((e) => e.messageId))],
    1000,
  )) {
    const rows = await db.message.findMany({
      where: {
        accountId: { in: ids },
        id: { in: lot },
        conversation: { type: "whatsapp_group" },
      },
      select: { id: true },
    });
    for (const r of rows) deGroupe.add(r.id);
  }
  const gardees = retenues.filter((e) => deGroupe.has(e.messageId));
  return {
    appels: gardees.length,
    eur: gardees.reduce((n, e) => n + e.eur, 0),
  };
}
