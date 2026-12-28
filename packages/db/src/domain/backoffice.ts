import {
  type AccountRole,
  type ChannelConfigStatus,
  type ChannelType,
} from "../generated/prisma/enums";
import type { Prisma } from "../generated/prisma/client";
import { prisma } from "../index";
import { tenantDb } from "../tenant";
import { ADMIN_FAILURE_EVENT_TYPES } from "./admin";
import { messagerieAReconnecter, messagerieBloquee } from "./channels";
import { EVENT_TYPES } from "./events";
import { type JourDeReleve, lireLeReleve } from "./releve";
import {
  debutDuMoisParis,
  instantDebutJourParis,
  jourParis,
  jourPlus,
  lundiDe,
} from "./temps";
import { type AiSolicitationRow, listAiSolicitations } from "./triage";

// LE BACKOFFICE (M52) — ce que ses écrans lisent, en une matière : chaque
// compte MESURÉ par les fonctions que le produit utilise déjà pour lui (son
// relevé quotidien, le journal de ses appels au modèle, ses sujets), puis des
// règles PURES qui l'additionnent — l'usage, la charge de chacun, l'inférence.
//
// ⚠️ Le backoffice n'a aucun compteur à lui : un chiffre qui s'affiche sort de
// cette matière, ou d'une lecture nommée plus bas. Des requêtes en nombre de
// comptes, jamais en nombre de sujets ou de messages.

/** Les fenêtres que les écrans montrent. */
export const BACKOFFICE = {
  /** L'usage et les courbes : quatorze jours. */
  joursDUsage: 14,
  /** La présence d'un compte, et le coût de chaque jour : trente jours. */
  joursDePresence: 30,
  /** Ce qui arrive, heure par heure : deux jours. */
  heuresDeReception: 48,
  /** Le rythme d'où se tire la fin du mois : sept jours. */
  joursDeRythme: 7,
} as const;

/** `combien` jours civils finissant à `aujourdhui`, le plus ancien d'abord. */
export function joursJusqua(aujourdhui: string, combien: number): string[] {
  return Array.from({ length: combien }, (_, i) =>
    jourPlus(aujourdhui, i - combien + 1),
  );
}

// ─────────────────────────────────────────────────────────────
// La matière : chaque compte, mesuré
// ─────────────────────────────────────────────────────────────

export type MessagerieMesuree = {
  id: string;
  name: string;
  type: ChannelType;
  identifier: string;
  provider: string | null;
  status: ChannelConfigStatus | null;
  /** La règle de l'application (`messagerieAReconnecter`), pas une seconde. */
  aReconnecter: boolean;
  /** Bloquée par WhatsApp : le dirigeant n'y peut rien (M51.10). */
  bloquee: boolean;
};

export type CompteMesure = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: AccountRole;
  isTest: boolean;
  assistantEnabled: boolean;
  createdAt: Date;
  /** Nul : inscrit, en attente qu'un administrateur ouvre l'accès. */
  activatedAt: Date | null;
  /** Le dernier geste du dirigeant lui-même ; nul = jamais. */
  lastActivityAt: Date | null;
  messageries: MessagerieMesuree[];
  sujetsEnCours: number;
  /** Ses gestes jour par jour sur trente jours, le plus ancien d'abord. */
  gestes: number[];
  /** Son relevé quotidien sur quatorze jours, le plus ancien d'abord. */
  releve: JourDeReleve[];
  /** Ses appels au modèle depuis trente jours, ou depuis le 1er du mois s'il est plus loin. */
  sollicitations: AiSolicitationRow[];
  /** Une lecture de son courrier est restée en échec. */
  lectureArretee: boolean;
};

export type MatiereDuBackoffice = {
  now: Date;
  /** Le jour de Paris où elle est lue. */
  aujourdhui: string;
  comptes: CompteMesure[];
};

/** Depuis quand lire les appels au modèle : trente jours, ou le 1er du mois. */
function debutDeLInference(now: Date): Date {
  const trente = instantDebutJourParis(
    jourPlus(jourParis(now), 1 - BACKOFFICE.joursDePresence),
  );
  const mois = debutDuMoisParis(now);
  return mois < trente ? mois : trente;
}

/**
 * Les gestes des dirigeants, par compte et par jour de Paris, sur trente
 * jours. Hors tenant, comme le reste de l'administration. La base rend des
 * heures ; le jour civil se décide ici, où le fuseau est connu.
 */
async function gestesParCompte(
  now: Date,
  accountId?: string,
): Promise<Map<string, Map<string, number>>> {
  const depuis = instantDebutJourParis(
    jourPlus(jourParis(now), 1 - BACKOFFICE.joursDePresence),
  );
  const lignes = await prisma.$queryRaw<
    { account_id: string; heure: Date; n: number }[]
  >`
    SELECT account_id, date_trunc('hour', created_at) AS heure, count(*)::int AS n
    FROM event_logs
    WHERE actor = 'user' AND created_at >= ${depuis}
      AND (${accountId ?? null}::uuid IS NULL OR account_id = ${accountId ?? null}::uuid)
    GROUP BY 1, 2
  `;
  const parCompte = new Map<string, Map<string, number>>();
  for (const l of lignes) {
    const jours = parCompte.get(l.account_id) ?? new Map<string, number>();
    const jour = jourParis(l.heure);
    jours.set(jour, (jours.get(jour) ?? 0) + l.n);
    parCompte.set(l.account_id, jours);
  }
  return parCompte;
}

const AVEC_SES_MESSAGERIES = {
  channels: {
    orderBy: { createdAt: "asc" },
    include: {
      config: {
        select: {
          provider: true,
          status: true,
          externalAccountId: true,
          connectionData: true,
        },
      },
    },
  },
} as const;

type CompteLu = Prisma.AccountGetPayload<{
  include: typeof AVEC_SES_MESSAGERIES;
}>;

async function mesurerLeCompte(
  compte: CompteLu,
  gestes: Map<string, number> | undefined,
  now: Date,
): Promise<CompteMesure> {
  const db = tenantDb(compte.id);
  const aujourdhui = jourParis(now);
  const [sujetsEnCours, releve, sollicitations, enEchec, dernier] =
    await Promise.all([
      db.subject.count({ where: { status: "open" } }),
      lireLeReleve(
        db,
        jourPlus(aujourdhui, 1 - BACKOFFICE.joursDUsage),
        aujourdhui,
      ),
      listAiSolicitations(db, { since: debutDeLInference(now) }),
      db.channelCatchup.count({ where: { status: "failed" } }),
      db.eventLog.findFirst({
        where: { actor: "user" },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true },
      }),
    ]);
  return {
    id: compte.id,
    email: compte.email,
    firstName: compte.firstName,
    lastName: compte.lastName,
    role: compte.role,
    isTest: compte.isTest,
    assistantEnabled: compte.assistantEnabled,
    createdAt: compte.createdAt,
    activatedAt: compte.activatedAt,
    lastActivityAt: dernier?.createdAt ?? null,
    messageries: compte.channels.map((c) => ({
      id: c.id,
      name: c.name,
      type: c.type,
      identifier: c.identifier,
      provider: c.config?.provider ?? null,
      status: c.config?.status ?? null,
      aReconnecter: messagerieAReconnecter(c),
      bloquee: messagerieBloquee(c.config, now) !== null,
    })),
    sujetsEnCours,
    gestes: joursJusqua(aujourdhui, BACKOFFICE.joursDePresence).map(
      (j) => gestes?.get(j) ?? 0,
    ),
    releve,
    sollicitations,
    lectureArretee: enEchec > 0,
  };
}

/** Tous les comptes, mesurés — les plus récents d'abord. Une lecture par écran. */
export async function matiereDuBackoffice(
  opts: { now?: Date } = {},
): Promise<MatiereDuBackoffice> {
  const now = opts.now ?? new Date();
  const [comptes, gestes] = await Promise.all([
    prisma.account.findMany({
      orderBy: { createdAt: "desc" },
      include: AVEC_SES_MESSAGERIES,
    }),
    gestesParCompte(now),
  ]);
  return {
    now,
    aujourdhui: jourParis(now),
    comptes: await Promise.all(
      comptes.map((c) => mesurerLeCompte(c, gestes.get(c.id), now)),
    ),
  };
}

/** Un seul compte, mesuré de la même façon ; nul s'il n'existe pas. */
export async function mesureDuCompte(
  accountId: string,
  opts: { now?: Date } = {},
): Promise<CompteMesure | null> {
  const now = opts.now ?? new Date();
  const [compte, gestes] = await Promise.all([
    prisma.account.findUnique({
      where: { id: accountId },
      include: AVEC_SES_MESSAGERIES,
    }),
    gestesParCompte(now, accountId),
  ]);
  return compte ? mesurerLeCompte(compte, gestes.get(compte.id), now) : null;
}

/** Quand le dernier message de chaque messagerie d'un compte est entré, par messagerie. */
export async function derniersMessagesDuCompte(
  accountId: string,
): Promise<Map<string, Date>> {
  const lignes = await tenantDb(accountId).message.groupBy({
    by: ["channelId"],
    _max: { createdAt: true },
  });
  return new Map(
    lignes.flatMap((l) =>
      l._max.createdAt ? [[l.channelId, l._max.createdAt] as const] : [],
    ),
  );
}

/** Le nom d'un compte, tel que le backoffice le dit. */
export function nomDuCompte(c: {
  firstName: string;
  lastName: string;
  email: string;
}): string {
  return `${c.firstName} ${c.lastName}`.trim() || c.email;
}

/** Ce qu'un compte a coûté en inférence depuis une date, en euros. */
export function coutDepuis(c: CompteMesure, depuis: Date): number {
  return c.sollicitations.reduce(
    (s, l) => (l.at >= depuis ? s + l.coutEur : s),
    0,
  );
}

/** Ce qu'un compte a coûté jour par jour sur trente jours, le plus ancien d'abord. */
export function coutParJourDuCompte(
  c: CompteMesure,
  aujourdhui: string,
): number[] {
  const parJour = new Map<string, number>();
  for (const l of c.sollicitations) {
    const j = jourParis(l.at);
    parJour.set(j, (parJour.get(j) ?? 0) + l.coutEur);
  }
  return joursJusqua(aujourdhui, BACKOFFICE.joursDePresence).map(
    (j) => parJour.get(j) ?? 0,
  );
}

/** Les jours où le dirigeant a agi, sur les trente derniers. */
export function joursDePresence(c: CompteMesure): number {
  return c.gestes.filter((n) => n > 0).length;
}

// ─────────────────────────────────────────────────────────────
// L'usage (M52.3) : l'activité de tous, hors comptes test
// ─────────────────────────────────────────────────────────────

export type JourDUsage = {
  jour: string;
  /** Les comptes dont le dirigeant a agi ce jour-là. */
  actifs: number;
  tachesArrivees: number;
  tachesFaites: number;
};

export type UsageGeneral = {
  /** Les comptes ouverts, hors test : ce sur quoi « actifs » se lit. */
  comptes: number;
  /** Ceux dont le dirigeant a agi depuis lundi. */
  actifsSemaine: number;
  /** Quatorze jours, le plus ancien d'abord. */
  jours: JourDUsage[];
  /** Depuis lundi : le relevé de chacun, additionné. */
  semaine: {
    messagesLus: number;
    tachesFaites: number;
    sujetsTermines: number;
  };
  /** Les demandes à ouvrir, les plus anciennes d'abord. */
  enAttente: CompteMesure[];
};

/** Un compte ouvert qui n'est pas un compte test : ce que l'usage compte. */
const compteReel = (c: CompteMesure) => c.activatedAt !== null && !c.isTest;

export function usageGeneral(m: MatiereDuBackoffice): UsageGeneral {
  const reels = m.comptes.filter(compteReel);
  const lundi = lundiDe(m.aujourdhui);
  const trente = joursJusqua(m.aujourdhui, BACKOFFICE.joursDePresence);
  const jours = joursJusqua(m.aujourdhui, BACKOFFICE.joursDUsage).map(
    (jour) => {
      const i = trente.indexOf(jour);
      const releves = reels.flatMap((c) =>
        c.releve.filter((r) => r.jour === jour),
      );
      return {
        jour,
        actifs: reels.filter((c) => (c.gestes[i] ?? 0) > 0).length,
        tachesArrivees: releves.reduce((s, r) => s + r.tachesArrivees, 0),
        tachesFaites: releves.reduce((s, r) => s + r.tachesFaites, 0),
      };
    },
  );
  const deLaSemaine = reels.flatMap((c) =>
    c.releve.filter((r) => r.jour >= lundi),
  );
  return {
    comptes: reels.length,
    actifsSemaine: reels.filter((c) =>
      trente.some((j, i) => j >= lundi && (c.gestes[i] ?? 0) > 0),
    ).length,
    jours,
    semaine: {
      messagesLus: deLaSemaine.reduce((s, r) => s + r.messagesLus, 0),
      tachesFaites: deLaSemaine.reduce((s, r) => s + r.tachesFaites, 0),
      sujetsTermines: deLaSemaine.reduce((s, r) => s + r.sujetsTermines, 0),
    },
    enAttente: m.comptes
      .filter((c) => c.activatedAt === null)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
  };
}

// ─────────────────────────────────────────────────────────────
// Les comptes et leur charge (M52.3)
// ─────────────────────────────────────────────────────────────

/** Ce qui demande l'attention sur un compte, du plus pressant au moins pressant. */
export const ALERTES_DE_COMPTE = [
  "a-reconnecter",
  "lecture-arretee",
  "sans-messagerie",
  "assistant-coupe",
] as const;
export type AlerteDeCompte = (typeof ALERTES_DE_COMPTE)[number];

/** Les alertes d'un compte OUVERT : les règles que l'application applique déjà. */
export function alertesDuCompte(c: CompteMesure): AlerteDeCompte[] {
  if (c.activatedAt === null) return [];
  const dit: Record<AlerteDeCompte, boolean> = {
    "a-reconnecter": c.messageries.some((m) => m.aReconnecter),
    "lecture-arretee": c.lectureArretee,
    "sans-messagerie": c.messageries.length === 0,
    "assistant-coupe": !c.assistantEnabled,
  };
  return ALERTES_DE_COMPTE.filter((a) => dit[a]);
}

export type CompteEtSaCharge = {
  compte: CompteMesure;
  nom: string;
  /** Sa charge : ses sujets en cours, et son inférence depuis le 1er du mois. */
  sujetsEnCours: number;
  coutMoisEur: number;
  /** Ses gestes des quatorze derniers jours, le plus ancien d'abord. */
  gestes: number[];
  alertes: AlerteDeCompte[];
};

/** Les comptes OUVERTS, chacun avec sa charge. */
export function comptesEtLeurCharge(
  m: MatiereDuBackoffice,
): CompteEtSaCharge[] {
  const mois = debutDuMoisParis(m.now);
  return m.comptes
    .filter((c) => c.activatedAt !== null)
    .map((compte) => ({
      compte,
      nom: nomDuCompte(compte),
      sujetsEnCours: compte.sujetsEnCours,
      coutMoisEur: coutDepuis(compte, mois),
      gestes: compte.gestes.slice(-BACKOFFICE.joursDUsage),
      alertes: alertesDuCompte(compte),
    }));
}

export const TRIS_DES_COMPTES = ["activite", "sujets", "cout"] as const;
export type TriDesComptes = (typeof TRIS_DES_COMPTES)[number];

/** La liste triée : par dernière activité, par sujets en cours, ou par coût. */
export function trierLesComptes(
  comptes: readonly CompteEtSaCharge[],
  tri: TriDesComptes,
): CompteEtSaCharge[] {
  const cle: Record<TriDesComptes, (c: CompteEtSaCharge) => number> = {
    activite: (c) => c.compte.lastActivityAt?.getTime() ?? 0,
    sujets: (c) => c.sujetsEnCours,
    cout: (c) => c.coutMoisEur,
  };
  return [...comptes].sort((a, b) => cle[tri](b) - cle[tri](a));
}

/** Le plus chargé sur chaque mesure : ce face à quoi une barre se lit. */
export function plusChargeDesComptes(comptes: readonly CompteEtSaCharge[]): {
  sujets: number;
  coutEur: number;
} {
  return {
    sujets: Math.max(0, ...comptes.map((c) => c.sujetsEnCours)),
    coutEur: Math.max(0, ...comptes.map((c) => c.coutMoisEur)),
  };
}

/** « À regarder » : chaque alerte qui touche au moins un compte, et lesquels. */
export function aRegarder(
  comptes: readonly CompteEtSaCharge[],
): { alerte: AlerteDeCompte; comptes: CompteEtSaCharge[] }[] {
  return ALERTES_DE_COMPTE.map((alerte) => ({
    alerte,
    comptes: comptes.filter((c) => c.alertes.includes(alerte)),
  })).filter((a) => a.comptes.length > 0);
}

// ─────────────────────────────────────────────────────────────
// L'inférence (M52.5) : tous les comptes, tests compris — c'est de l'argent
// ─────────────────────────────────────────────────────────────

export type Inference = {
  /** Le plafond de la clé chez le fournisseur : une configuration. */
  plafondEur: number;
  coutMoisEur: number;
  appelsMois: number;
  /** Où le mois finira, au rythme des sept derniers jours. */
  projectionEur: number;
  /** Trente jours, le plus ancien d'abord. */
  jours: { jour: string; coutEur: number }[];
  /** Ce mois, par ce que Relvo fait, le plus cher d'abord. */
  parSollicitation: { sollicitation: string; coutEur: number }[];
  /** Ce mois, par compte, le plus cher d'abord ; sans ceux qui n'ont rien coûté. */
  parCompte: { id: string; nom: string; coutEur: number }[];
  /** Les appels des sept derniers jours : ce sur quoi les échecs se lisent. */
  appelsSeptJours: number;
};

/** Le nombre de jours du mois d'un jour « AAAA-MM-JJ ». */
function joursDuMois(jour: string): number {
  return new Date(
    Date.UTC(Number(jour.slice(0, 4)), Number(jour.slice(5, 7)), 0),
  ).getUTCDate();
}

export function inferenceDuMois(
  m: MatiereDuBackoffice,
  plafondEur: number,
): Inference {
  const mois = debutDuMoisParis(m.now);
  const lignes = m.comptes.flatMap((c) => c.sollicitations);
  const duMois = lignes.filter((l) => l.at >= mois);
  const coutMoisEur = duMois.reduce((s, l) => s + l.coutEur, 0);

  const parJour = new Map<string, number>();
  for (const l of lignes) {
    const j = jourParis(l.at);
    parJour.set(j, (parJour.get(j) ?? 0) + l.coutEur);
  }
  const jours = joursJusqua(m.aujourdhui, BACKOFFICE.joursDePresence).map(
    (jour) => ({ jour, coutEur: parJour.get(jour) ?? 0 }),
  );
  const rythme =
    jours.slice(-BACKOFFICE.joursDeRythme).reduce((s, j) => s + j.coutEur, 0) /
    BACKOFFICE.joursDeRythme;
  const restent = joursDuMois(m.aujourdhui) - Number(m.aujourdhui.slice(8));

  const parSollicitation = new Map<string, number>();
  for (const l of duMois) {
    parSollicitation.set(
      l.sollicitation,
      (parSollicitation.get(l.sollicitation) ?? 0) + l.coutEur,
    );
  }
  const septJours = instantDebutJourParis(
    jourPlus(m.aujourdhui, 1 - BACKOFFICE.joursDeRythme),
  );
  return {
    plafondEur,
    coutMoisEur,
    appelsMois: duMois.length,
    projectionEur: coutMoisEur + rythme * restent,
    jours,
    parSollicitation: [...parSollicitation]
      .map(([sollicitation, coutEur]) => ({ sollicitation, coutEur }))
      .sort((a, b) => b.coutEur - a.coutEur),
    parCompte: m.comptes
      .map((c) => ({
        id: c.id,
        nom: nomDuCompte(c),
        coutEur: coutDepuis(c, mois),
      }))
      .filter((c) => c.coutEur > 0)
      .sort((a, b) => b.coutEur - a.coutEur),
    appelsSeptJours: lignes.filter((l) => l.at >= septJours).length,
  };
}

// ─────────────────────────────────────────────────────────────
// Le serveur (M52.7) : les échecs, ce qui arrive, le poids de la base
// ─────────────────────────────────────────────────────────────

export type JourDEchecs = { jour: string; lectures: number; echanges: number };

/** Les échecs de la lecture et de l'échange, jour par jour, le plus ancien d'abord. */
export async function echecsParJour(opts: {
  now?: Date;
  jours: number;
}): Promise<JourDEchecs[]> {
  const now = opts.now ?? new Date();
  const aujourdhui = jourParis(now);
  const lignes = await prisma.eventLog.findMany({
    where: {
      eventType: { in: [...ADMIN_FAILURE_EVENT_TYPES] },
      createdAt: {
        gte: instantDebutJourParis(jourPlus(aujourdhui, 1 - opts.jours)),
      },
    },
    select: { eventType: true, createdAt: true },
  });
  return joursJusqua(aujourdhui, opts.jours).map((jour) => {
    const duJour = lignes.filter((l) => jourParis(l.createdAt) === jour);
    const lectures = duJour.filter(
      (l) => l.eventType === EVENT_TYPES.lectureEchouee,
    ).length;
    return { jour, lectures, echanges: duJour.length - lectures };
  });
}

export type HeureDeReception = { debut: Date; email: number; whatsapp: number };

export type ReceptionParHeure = {
  /** Heure par heure, la plus ancienne d'abord, l'heure en cours comprise. */
  heures: HeureDeReception[];
  /** Quand le dernier message reçu est entré dans Relvo ; nul = aucun. */
  dernierMessageAt: Date | null;
};

const HEURE_MS = 3_600_000;

/**
 * Les messages REÇUS, heure par heure — d'après l'heure que le fournisseur
 * leur donne, pour qu'une lecture de courrier ancien ne fasse pas un pic.
 * `fournisseur` : ne compter que les messageries qu'il sert.
 */
export async function receptionParHeure(opts: {
  now?: Date;
  heures: number;
  fournisseur?: string;
}): Promise<ReceptionParHeure> {
  const now = opts.now ?? new Date();
  const fin = Math.floor(now.getTime() / HEURE_MS) * HEURE_MS;
  const depuis = new Date(fin - (opts.heures - 1) * HEURE_MS);
  const fournisseur = opts.fournisseur ?? null;
  const [lignes, dernier] = await Promise.all([
    prisma.$queryRaw<{ heure: Date; type: ChannelType; n: number }[]>`
      SELECT date_trunc('hour', coalesce(m.received_at, m.created_at)) AS heure,
             c.type::text AS type, count(*)::int AS n
      FROM messages m
      JOIN channels c ON c.id = m.channel_id
      LEFT JOIN channel_configs cc ON cc.channel_id = c.id
      WHERE m.direction = 'incoming'
        AND coalesce(m.received_at, m.created_at) >= ${depuis}
        AND coalesce(m.received_at, m.created_at) <= ${now}
        AND (${fournisseur}::text IS NULL OR cc.provider = ${fournisseur}::text)
      GROUP BY 1, 2
    `,
    prisma.message.findFirst({
      where: {
        direction: "incoming",
        ...(fournisseur
          ? { channel: { config: { provider: fournisseur } } }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
  ]);
  const heures: HeureDeReception[] = Array.from(
    { length: opts.heures },
    (_, i) => ({
      debut: new Date(depuis.getTime() + i * HEURE_MS),
      email: 0,
      whatsapp: 0,
    }),
  );
  for (const l of lignes) {
    const i = Math.round((l.heure.getTime() - depuis.getTime()) / HEURE_MS);
    if (heures[i]) heures[i][l.type] += l.n;
  }
  return { heures, dernierMessageAt: dernier?.createdAt ?? null };
}

/** La réception additionnée par jour de Paris, le plus ancien d'abord. */
export function receptionParJour(
  r: ReceptionParHeure,
  aujourdhui: string,
  jours: number,
): { jour: string; n: number }[] {
  const parJour = new Map<string, number>();
  for (const h of r.heures) {
    const j = jourParis(h.debut);
    parJour.set(j, (parJour.get(j) ?? 0) + h.email + h.whatsapp);
  }
  return joursJusqua(aujourdhui, jours).map((jour) => ({
    jour,
    n: parJour.get(jour) ?? 0,
  }));
}

/** Le poids de la base, en octets — ce qu'elle dit d'elle-même. */
export async function poidsDeLaBase(): Promise<number> {
  const [ligne] = await prisma.$queryRaw<{ octets: bigint }[]>`
    SELECT pg_database_size(current_database()) AS octets
  `;
  return Number(ligne?.octets ?? 0);
}

// ─────────────────────────────────────────────────────────────
// Le serveur WhatsApp (M52.8) : ses messageries, et le passage
// ─────────────────────────────────────────────────────────────

export type EtatDeMessagerie = "reliee" | "a-reconnecter" | "bloquee";

/** Les messageries qu'un fournisseur sert, chacune avec le nom de son compte. */
export function messageriesDuFournisseur(
  m: MatiereDuBackoffice,
  fournisseur: string,
): { compte: string; etat: EtatDeMessagerie }[] {
  return m.comptes.flatMap((c) =>
    c.messageries
      .filter(
        (ms) =>
          ms.provider === fournisseur &&
          (ms.status === "connected" || ms.status === "error"),
      )
      .map((ms) => ({
        compte: nomDuCompte(c),
        etat: ms.bloquee
          ? ("bloquee" as const)
          : ms.aReconnecter
            ? ("a-reconnecter" as const)
            : ("reliee" as const),
      })),
  );
}

export type PassageHorsDeLAgregateur = {
  /** Les WhatsApp que le serveur de l'organisation sert, et ceux que l'agrégateur sert encore. */
  whatsapp: { passes: number; restants: number };
  /** Les boîtes e-mail que l'agrégateur sert encore. */
  boitesRestantes: number;
};

/** Où en est le passage hors de l'agrégateur — tout à zéro quand il ne sert plus rien. */
export function passageHorsDeLAgregateur(
  m: MatiereDuBackoffice,
): PassageHorsDeLAgregateur {
  const servies = m.comptes.flatMap((c) =>
    c.messageries.filter(
      (ms) => ms.status === "connected" || ms.status === "error",
    ),
  );
  const combien = (type: ChannelType, fournisseur: string) =>
    servies.filter((ms) => ms.type === type && ms.provider === fournisseur)
      .length;
  return {
    whatsapp: {
      passes: combien("whatsapp", "waha"),
      restants: combien("whatsapp", "unipile"),
    },
    boitesRestantes: combien("email", "unipile"),
  };
}
