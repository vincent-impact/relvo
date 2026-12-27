import type { PrismaClient } from "@relvo/db";
import type { CompteLecture } from "../../../src/server/ia/lecture";
import { detecterBruitDeterministe } from "../../../src/server/ia/pipeline/bruit";

// CE QUE LE BANC D'ESSAI DE LA LECTURE LIT EN BASE (M31.1) — en LECTURE SEULE,
// par des `select` explicites, champ par champ. Tout reste en mémoire : rien
// n'est écrit sur le disque, il n'y a rien à effacer après une passe.
//
// Les groupes WhatsApp sont hors du banc (M31.11) : seules les conversations
// e-mail et les WhatsApp en tête-à-tête sont lues.
//
// ⚠️ `import type` seulement : un module chargé par un test ne doit pas
// instancier le client de base (PITFALLS #73). Le lanceur le donne.

export type Lecteur = Pick<
  PrismaClient,
  | "account"
  | "channel"
  | "conversation"
  | "message"
  | "subject"
  | "activity"
  | "task"
  | "eventLog"
  | "knowledgeDocument"
>;

export type TypeConversation = "email_subject" | "whatsapp_direct";
const TYPES: TypeConversation[] = ["email_subject", "whatsapp_direct"];

/**
 * Caractères d'un message gardés en mémoire : au-delà de ce que la lecture
 * montre, pour que le nettoyage (citations, signature) passe AVANT le plafond.
 */
const TEXTE_GARDE = 6000;

/** E-mails d'avant la fenêtre chargés pour la reprise, au plus — au-delà, la passe est refusée. */
const EMAILS_AVANT_MAX = 200_000;

export type Msg = {
  id: string;
  compte: string;
  conv: string;
  type: TypeConversation;
  sens: "incoming" | "outgoing";
  exp: string | null;
  nom: string | null;
  objet: string | null;
  /** L'objet normalisé de sa conversation d'aujourd'hui (e-mail seulement). */
  objetNorme: string | null;
  texte: string;
  /** ISO 8601 : reçu, sinon envoyé, sinon créé. */
  at: string;
  /** Le sujet que la production lui a donné, ou null. */
  sujetProd: string | null;
  pieces: number;
  /** Ses pièces jointes, par leur nom et l'étiquette posée par Relvo. */
  piecesNoms: { nom: string; etiquette: string | null }[];
  /**
   * L'identifiant de FIL du fournisseur — seulement pour un e-mail d'une boîte
   * dont le fournisseur en donne un (`fournisseurDonneLeFil`, PITFALLS #85).
   */
  thread: string | null;
  /** La boîte (canal) par laquelle il est passé. */
  canal: string;
  /**
   * Ce message entrant est écarté SANS MODÈLE : la règle qui conclut, et la
   * nature qu'elle pose. Deux sources — ce que le filtre a conclu en
   * production, lu au journal (il voyait les en-têtes de l'e-mail, que la base
   * ne garde pas), sinon le filtre rejoué sur ce que la base garde.
   */
  bruit: { regle: string; nature: string | null } | null;
};
export type Conv = {
  id: string;
  compte: string;
  type: TypeConversation;
  participants: string[];
  interlocuteur: string | null;
  contact: string | null;
  etat: "active" | "ignored";
  ignorePar: string | null;
  nature: string | null;
  verdict: string | null;
  cree: string;
  /** L'objet normalisé d'une conversation e-mail. */
  objet: string | null;
  canal: string;
  titre: string;
  /** L'identifiant de fil qu'elle a retenu, si son fournisseur en donne un. */
  thread: string | null;
  /** Sa dernière activité connue : dernier message, sinon dernier écarté, sinon sa création. */
  dernier: string;
};
/**
 * Un e-mail d'AVANT la fenêtre, réduit à ce que la reprise en lit (M30.7) :
 * où il est, quand, dans quel sujet. Jamais son contenu.
 */
export type EmailAvant = {
  id: string;
  compte: string;
  conv: string;
  canal: string;
  thread: string | null;
  at: string;
  recu: boolean;
  sujet: string | null;
};
/** Un sujet qu'une conversation portait AVANT la fenêtre : jusqu'à quand, sur combien de messages. */
export type Avant = { conv: string; sujet: string; dernier: string; n: number };
export type SujetProd = {
  id: string;
  compte: string;
  ref: string;
  titre: string;
  resume: string;
  etat: "open" | "validated" | "closed";
  cree: string;
};
export type Compte = {
  id: string;
  email: string;
  role: string;
  secteurs: CompteLecture["secteurs"][number][];
  /** « VOUS » par e-mail : les adresses de ses boîtes, et son e-mail de connexion. */
  boites: string[];
  /** Les boîtes dont le fournisseur donne un identifiant de fil. */
  boitesAvecFil: string[];
  /** Le dirigeant, nommé comme tel dans la partie fixe de l'appel. */
  dirigeant: string;
  /** Les boîtes et messageries ACTIVES : ce sur quoi le courrier arrive. */
  messageries: string[];
  /** Les instructions qui valent partout : les notes lues sans dossier ni activité. */
  instructions: { titre: string; contenu: string }[];
  /**
   * Ses activités, dans leur ordre, chacune avec ses dossiers par nom et ses
   * instructions lues. ⚠️ TOUTES celles du compte : le banc ne sait pas
   * lesquelles la boîte de chaque message sert, quand la vraie lecture ne
   * montre que celles-là (M36.6).
   */
  activites: {
    nom: string;
    dossiers: string[];
    instructions: { titre: string; contenu: string }[];
  }[];
};
/** Une tâche ouverte au début de la fenêtre, avec la conversation de son message. */
export type TacheProd = {
  id: string;
  compte: string;
  sujet: string | null;
  conv: string;
  /** Le message dont elle est née : c'est lui qu'elle suit. */
  message: string;
  titre: string;
  date: string | null;
  cree: string;
};

export type Donnees = {
  debut: Date;
  fin: Date;
  comptes: Compte[];
  messages: Msg[];
  conversations: Conv[];
  /** Les e-mails d'avant la fenêtre : la matière de la reprise. */
  emailsAvant: EmailAvant[];
  avant: Avant[];
  sujets: SujetProd[];
  taches: TacheProd[];
  /** Ce que la production a fait sur la même fenêtre — pour la comparaison. */
  production: {
    appels: number;
    eur: number;
    tachesCreees: number;
    tachesAvecSujet: number;
    tachesTerminees: number;
    tachesTermineesParRelvo: number;
  };
};

type Borne = { gte?: Date; lt?: Date };

/** La date d'un message, comme la liste la montre : reçu, sinon envoyé, sinon créé. */
function dateDuMessage(borne: Borne) {
  return {
    OR: [
      { receivedAt: borne },
      { receivedAt: null, sentAt: borne },
      { receivedAt: null, sentAt: null, createdAt: borne },
    ],
  };
}

function plusRecent(...dates: (Date | null | undefined)[]): Date {
  return new Date(Math.max(...dates.map((d) => d?.getTime() ?? 0)));
}

function parLots<T>(items: T[], taille: number): T[][] {
  const lots: T[][] = [];
  for (let i = 0; i < items.length; i += taille)
    lots.push(items.slice(i, i + taille));
  return lots;
}

/** Les comptes actifs — un seul quand une adresse est donnée. */
export async function chargerComptes(
  db: Lecteur,
  email: string | null,
): Promise<Compte[]> {
  const comptes = await db.account.findMany({
    where: { isActive: true, ...(email ? { email } : {}) },
    select: {
      id: true,
      email: true,
      role: true,
      sectors: true,
      firstName: true,
      lastName: true,
    },
    orderBy: { createdAt: "asc" },
  });
  const canaux = await db.channel.findMany({
    where: {
      accountId: { in: comptes.map((c) => c.id) },
      type: { in: ["email", "whatsapp"] },
    },
    select: {
      id: true,
      accountId: true,
      identifier: true,
      type: true,
      isActive: true,
      config: { select: { provider: true } },
    },
  });
  const ids = comptes.map((c) => c.id);
  const [notes, activites] = await Promise.all([
    // Celles qui valent partout : ni dossier ni activité — et, tant qu'il en
    // reste, celles d'un dossier d'avant les activités (`INSTRUCTIONS_PARTOUT`).
    db.knowledgeDocument.findMany({
      where: {
        accountId: { in: ids },
        kind: "note",
        absorptionStatus: "read",
        activityId: null,
        OR: [{ folderId: null }, { folder: { is: { activityId: null } } }],
      },
      select: { accountId: true, name: true, content: true },
      orderBy: [{ name: "asc" }, { id: "asc" }],
    }),
    db.activity.findMany({
      where: { accountId: { in: ids } },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      select: {
        accountId: true,
        name: true,
        folders: { where: { isActive: true }, select: { name: true } },
        instructions: {
          where: { kind: "note", absorptionStatus: "read" },
          orderBy: [{ name: "asc" }, { id: "asc" }],
          select: { name: true, content: true },
        },
      },
    }),
  ]);
  return comptes.map((c) => {
    const siens = canaux.filter((b) => b.accountId === c.id);
    return {
      id: c.id,
      email: c.email,
      role: c.role,
      secteurs: c.sectors,
      boites: [
        c.email,
        ...siens.filter((b) => b.type === "email").map((b) => b.identifier),
      ].map((a) => a.trim().toLowerCase()),
      // Seul le relais Gmail donne un identifiant de fil (`fournisseurDonneLeFil`).
      boitesAvecFil: siens
        .filter((b) => b.type === "email" && b.config?.provider === "gmail")
        .map((b) => b.id),
      dirigeant: `${c.firstName} ${c.lastName}`.trim(),
      messageries: siens
        .filter((b) => b.isActive)
        .map((b) => b.identifier)
        .sort(),
      instructions: notes
        .filter((n) => n.accountId === c.id)
        .map((n) => ({ titre: n.name, contenu: n.content ?? "" })),
      activites: activites
        .filter((a) => a.accountId === c.id)
        .map((a) => ({
          nom: a.name,
          dossiers: a.folders
            .map((d) => d.name)
            .sort((x, y) => x.localeCompare(y, "fr")),
          instructions: a.instructions.map((i) => ({
            titre: i.name,
            contenu: i.content ?? "",
          })),
        })),
    };
  });
}

/**
 * Tout ce qu'une passe lit, pour les comptes donnés, sur la fenêtre
 * `[debut, fin[` : les messages de la fenêtre, et l'état d'avant elle — les
 * conversations, les sujets qu'elles portaient, les tâches ouvertes, les fils.
 */
export async function chargerDonnees(
  db: Lecteur,
  args: { comptes: Compte[]; debut: Date; fin: Date },
): Promise<Donnees> {
  const { debut, fin } = args;
  const ids = args.comptes.map((c) => c.id);
  const duBanc = {
    accountId: { in: ids },
    conversation: { type: { in: TYPES } },
  };

  const avecFil = new Set(args.comptes.flatMap((c) => c.boitesAvecFil));
  const [bruts, convs, avantBrut, sujets, taches, emailsAvant] =
    await Promise.all([
      db.message.findMany({
        where: { ...duBanc, ...dateDuMessage({ gte: debut, lt: fin }) },
        select: {
          id: true,
          accountId: true,
          conversationId: true,
          channelId: true,
          direction: true,
          senderRaw: true,
          senderName: true,
          subjectLine: true,
          content: true,
          receivedAt: true,
          sentAt: true,
          createdAt: true,
          subjectId: true,
          externalThreadId: true,
          conversation: { select: { type: true, normalizedSubject: true } },
          attachments: {
            select: { name: true, aiLabel: true },
            orderBy: { createdAt: "asc" },
          },
        },
      }),
      db.conversation.findMany({
        where: { accountId: { in: ids }, type: { in: TYPES } },
        select: {
          id: true,
          accountId: true,
          type: true,
          participantsRaw: true,
          interlocutorRaw: true,
          contactId: true,
          status: true,
          ignoredByActor: true,
          triageNature: true,
          triageVerdict: true,
          createdAt: true,
          normalizedSubject: true,
          channelId: true,
          title: true,
          externalThreadId: true,
          lastMessageAt: true,
          unimportedLastAt: true,
        },
      }),
      db.message.groupBy({
        by: ["conversationId", "subjectId"],
        where: {
          ...duBanc,
          subjectId: { not: null },
          ...dateDuMessage({ lt: debut }),
        },
        _max: { receivedAt: true, sentAt: true, createdAt: true },
        _count: { _all: true },
      }),
      db.subject.findMany({
        where: { accountId: { in: ids } },
        select: {
          id: true,
          accountId: true,
          reference: true,
          title: true,
          summary: true,
          status: true,
          createdAt: true,
        },
      }),
      // Ouvertes au début de la fenêtre : nées avant, pas encore cochées alors.
      db.task.findMany({
        where: {
          accountId: { in: ids },
          createdAt: { lt: debut },
          messageId: { not: null },
          OR: [
            { status: "open" },
            { status: "done", completedAt: { gte: debut } },
          ],
        },
        select: {
          id: true,
          accountId: true,
          subjectId: true,
          title: true,
          startDate: true,
          createdAt: true,
          messageId: true,
          // La conversation d'une tâche est celle de son message.
          message: {
            select: {
              conversationId: true,
              conversation: { select: { type: true } },
            },
          },
        },
      }),
      // Les e-mails d'avant la fenêtre, sans leur contenu : ce que la reprise
      // range, du plus ancien au plus récent (M30.7).
      db.message.findMany({
        where: {
          accountId: { in: ids },
          conversation: { type: "email_subject" },
          ...dateDuMessage({ lt: debut }),
        },
        take: EMAILS_AVANT_MAX + 1,
        select: {
          id: true,
          accountId: true,
          conversationId: true,
          channelId: true,
          externalThreadId: true,
          direction: true,
          receivedAt: true,
          sentAt: true,
          createdAt: true,
          subjectId: true,
        },
      }),
    ]);
  if (emailsAvant.length > EMAILS_AVANT_MAX) {
    throw new Error(
      `plus de ${EMAILS_AVANT_MAX} e-mails avant la fenêtre : la passe est à découper par compte.`,
    );
  }

  const messages: Msg[] = bruts
    .map((m) => {
      const type = m.conversation.type as TypeConversation;
      const email = type === "email_subject";
      const entrant = m.direction === "incoming";
      const texte = m.content ?? "";
      const bruit = entrant
        ? detecterBruitDeterministe({
            adresse: m.senderRaw,
            nom: m.senderName,
            objet: m.subjectLine,
            contenu: texte,
          })
        : null;
      return {
        id: m.id,
        compte: m.accountId,
        conv: m.conversationId,
        type,
        sens: m.direction,
        exp: m.senderRaw,
        nom: m.senderName,
        objet: m.subjectLine,
        objetNorme: email ? m.conversation.normalizedSubject : null,
        texte: texte.slice(0, TEXTE_GARDE),
        at: (m.receivedAt ?? m.sentAt ?? m.createdAt).toISOString(),
        sujetProd: m.subjectId,
        pieces: m.attachments.length,
        piecesNoms: m.attachments.map((a) => ({
          nom: a.name,
          etiquette: a.aiLabel,
        })),
        thread: email && avecFil.has(m.channelId) ? m.externalThreadId : null,
        canal: m.channelId,
        bruit: bruit ? { regle: bruit.regle, nature: "advertising" } : null,
      };
    })
    .sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));

  // Ce que le filtre sans modèle a conclu en production sur ces messages : un
  // avis « rien à faire » rendu par une règle, lu au journal.
  const parId = new Map(messages.map((m) => [m.id, m]));
  for (const lot of parLots([...parId.keys()], 1000)) {
    const avis = await db.eventLog.findMany({
      where: {
        accountId: { in: ids },
        eventType: "triage_verdict",
        messageId: { in: lot },
        metadata: { path: ["source"], equals: "deterministic" },
      },
      select: { messageId: true, metadata: true },
    });
    for (const a of avis) {
      const meta = (a.metadata ?? {}) as Record<string, unknown>;
      const m = a.messageId ? parId.get(a.messageId) : undefined;
      if (!m || m.sens !== "incoming" || meta.verdict !== "noise") continue;
      m.bruit = {
        regle: typeof meta.rule === "string" ? meta.rule : "regle",
        nature: typeof meta.nature === "string" ? meta.nature : null,
      };
    }
  }

  return {
    debut,
    fin,
    comptes: args.comptes,
    messages,
    conversations: convs.map((c) => ({
      id: c.id,
      compte: c.accountId,
      type: c.type as TypeConversation,
      participants: c.participantsRaw,
      interlocuteur: c.interlocutorRaw,
      contact: c.contactId,
      etat: c.status,
      ignorePar: c.ignoredByActor,
      nature: c.triageNature,
      verdict: c.triageVerdict,
      cree: c.createdAt.toISOString(),
      objet: c.normalizedSubject,
      canal: c.channelId,
      titre: c.title,
      thread: avecFil.has(c.channelId) ? c.externalThreadId : null,
      dernier: (
        c.lastMessageAt ??
        c.unimportedLastAt ??
        c.createdAt
      ).toISOString(),
    })),
    emailsAvant: emailsAvant.map((m) => ({
      id: m.id,
      compte: m.accountId,
      conv: m.conversationId,
      canal: m.channelId,
      thread: avecFil.has(m.channelId) ? m.externalThreadId : null,
      at: (m.receivedAt ?? m.sentAt ?? m.createdAt).toISOString(),
      recu: m.direction === "incoming",
      sujet: m.subjectId,
    })),
    avant: avantBrut
      .filter((a) => a.subjectId)
      .map((a) => ({
        conv: a.conversationId,
        sujet: a.subjectId!,
        dernier: plusRecent(
          a._max.receivedAt,
          a._max.sentAt,
          a._max.createdAt,
        ).toISOString(),
        n: a._count._all,
      })),
    sujets: sujets.map((s) => ({
      id: s.id,
      compte: s.accountId,
      ref: s.reference,
      titre: s.title,
      resume: s.summary ?? "",
      etat: s.status,
      cree: s.createdAt.toISOString(),
    })),
    taches: taches
      .filter(
        (t) =>
          t.message && TYPES.includes(t.message.conversation.type as never),
      )
      .map((t) => ({
        id: t.id,
        compte: t.accountId,
        sujet: t.subjectId,
        conv: t.message!.conversationId,
        message: t.messageId!,
        titre: t.title,
        date: t.startDate ? t.startDate.toISOString().slice(0, 10) : null,
        cree: t.createdAt.toISOString(),
      })),
    production: await chargerProduction(db, ids, debut, fin),
  };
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

/** Ce que la production a coûté et créé sur la fenêtre, hors groupes — des comptes, jamais un contenu. */
async function chargerProduction(
  db: Lecteur,
  ids: string[],
  debut: Date,
  fin: Date,
): Promise<Donnees["production"]> {
  const fenetre = { gte: debut, lt: fin };
  const horsGroupes = { message: { conversation: { type: { in: TYPES } } } };
  const [entrees, creees, avecSujet, terminees, parRelvo] = await Promise.all([
    db.eventLog.findMany({
      where: {
        accountId: { in: ids },
        eventType: "ia_sollicitation",
        createdAt: fenetre,
      },
      select: { metadata: true, messageId: true },
    }),
    db.task.count({
      where: { accountId: { in: ids }, createdAt: fenetre, ...horsGroupes },
    }),
    db.task.count({
      where: {
        accountId: { in: ids },
        createdAt: fenetre,
        subjectId: { not: null },
        ...horsGroupes,
      },
    }),
    db.task.count({
      where: {
        accountId: { in: ids },
        status: "done",
        completedAt: fenetre,
        ...horsGroupes,
      },
    }),
    db.task.count({
      where: {
        accountId: { in: ids },
        status: "done",
        completedAt: fenetre,
        completedByActor: "ai",
        ...horsGroupes,
      },
    }),
  ]);

  const retenues = entrees
    .map((e) => {
      const m = (e.metadata ?? {}) as {
        sollicitation?: unknown;
        cout?: { eur?: unknown };
      };
      return {
        messageId: e.messageId,
        sollicitation:
          typeof m.sollicitation === "string" ? m.sollicitation : "",
        eur: typeof m.cout?.eur === "number" ? m.cout.eur : 0,
      };
    })
    .filter((e) => SOLLICITATIONS.has(e.sollicitation));
  // Un appel se rattache à une conversation par son message ; les groupes sortent.
  const messageIds = [
    ...new Set(
      retenues.map((e) => e.messageId).filter((x): x is string => !!x),
    ),
  ];
  const deGroupe = new Set<string>();
  for (const lot of parLots(messageIds, 1000)) {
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
  const gardees = retenues.filter(
    (e) => !e.messageId || !deGroupe.has(e.messageId),
  );
  return {
    appels: gardees.length,
    eur: gardees.reduce((n, e) => n + e.eur, 0),
    tachesCreees: creees,
    tachesAvecSujet: avecSujet,
    tachesTerminees: terminees,
    tachesTermineesParRelvo: parRelvo,
  };
}
