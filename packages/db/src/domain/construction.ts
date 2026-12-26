import { z } from "zod";
import {
  CatchupStatus,
  type ChannelConfigStatus,
  ChannelType,
  MessageDirection,
} from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { listActivities } from "./activities";
import { listActivityTree } from "./activity-folders";
import { contenuDeLActivite } from "./activity-suppression";
import {
  nomDeBoite,
  isNeverConnected,
  MAX_EMAIL_CHANNELS,
  messagerieAReconnecter,
  messagerieBloquee,
  type BlocageDeMessagerie,
} from "./channels";
import { numeroLisible } from "./conversation-fiche";
import { listActivityInstructions } from "./knowledge";
import { listPendingGmailMigrations } from "./migration-gmail";
import { whatsappAPasser } from "./passage-whatsapp";

// L'ESPACE DE CONSTRUCTION (M45) — ce que lit la page Activités : chaque
// activité avec ce qui la RELIE (ses boîtes e-mail, WhatsApp) et ce qui la
// RANGE (ses dossiers, et les sujets en cours de chacun). Une lecture, aucune
// écriture : les gestes sont ceux des activités, des dossiers et des boîtes
// (`activities`, `activity-folders`, `channel-activities`).
//
// Une boîte JAMAIS CONNECTÉE n'en est pas une (`isNeverConnected`) : elle ne
// compte ni ici ni sur la page Paramètres.

/** Un dossier, tel que l'espace de construction le montre. */
export type DossierAConstruire = {
  id: string;
  name: string;
  icon: string | null;
  /** Ses sujets en cours : ce que sa ligne compte. */
  enCours: number;
  /** TOUS ses sujets, terminés compris : ce qui le suit quand il change d'activité. */
  sujets: number;
};

/** Tous les sujets de chaque dossier, quel que soit leur état. */
async function sujetsParDossier(db: TenantDb | Tx) {
  const groupes = await db.subject.groupBy({
    by: ["folderId"],
    where: { folderId: { not: null } },
    _count: { _all: true },
  });
  return (folderId: string) =>
    groupes.find((g) => g.folderId === folderId)?._count._all ?? 0;
}

export type ActiviteAConstruire = {
  id: string;
  name: string;
  color: string;
  metier: string | null;
  /** Ses boîtes e-mail, par leur adresse (« contact@exemple.fr »), dans l'ordre où elles ont été reliées. */
  boites: { id: string; nom: string }[];
  /** WhatsApp la sert. */
  whatsapp: boolean;
  /**
   * Une de ses messageries ne se lit plus — la règle de la page Paramètres
   * (`messagerieAReconnecter`, `domain/channels.ts`) : les deux écrans disent la même
   * chose. Une boîte qui ne sert aucune activité se montre sur chaque fiche :
   * elle compte pour chacune.
   */
  aReconnecter: boolean;
  /** Ses dossiers, par nom, avec leurs sujets en cours. */
  dossiers: DossierAConstruire[];
};

/** Les activités du compte, dans leur ordre, avec leurs messageries et leurs dossiers. */
export async function arbreDesActivites(
  db: TenantDb | Tx,
): Promise<ActiviteAConstruire[]> {
  const [arbre, sujets, canaux] = await Promise.all([
    listActivityTree(db),
    sujetsParDossier(db),
    db.channel.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        type: true,
        identifier: true,
        config: {
          select: {
            externalAccountId: true,
            status: true,
            connectionData: true,
          },
        },
        activities: { select: { activityId: true } },
      },
    }),
  ]);
  const reliees = canaux.filter((c) => !isNeverConnected(c));
  const enPanne = reliees.filter(messagerieAReconnecter);
  return arbre.map((a) => {
    const siennes = reliees.filter((c) =>
      c.activities.some((l) => l.activityId === a.id),
    );
    return {
      id: a.id,
      name: a.name,
      color: a.color,
      metier: a.metier,
      boites: siennes
        .filter((c) => c.type === ChannelType.email)
        .map((c) => ({ id: c.id, nom: nomDeBoite(c) })),
      whatsapp: siennes.some((c) => c.type === ChannelType.whatsapp),
      aReconnecter: enPanne.some(
        (c) =>
          c.activities.length === 0 ||
          c.activities.some((l) => l.activityId === a.id),
      ),
      dossiers: a.dossiers.map((d) => ({
        id: d.id,
        name: d.name,
        icon: d.icon,
        enCours: d.enCours,
        sujets: sujets(d.id),
      })),
    };
  });
}

// ── La fiche d'une activité (M45.3) ──────────────────────────────────────────

type ActiviteCourte = { id: string; name: string; color: string };

/** Une boîte, telle que la fiche d'une activité la montre. */
export type BoiteAConstruire = {
  id: string;
  type: ChannelType;
  identifier: string;
  /** « contact@exemple.fr », « WhatsApp ». */
  nom: string;
  /** Le numéro d'une messagerie, lisible (« +33 6 12 34 56 78 ») ; rien pour une boîte e-mail. */
  numero: string | null;
  /** Le fournisseur qui la lit ; rien pour une boîte sans configuration. */
  provider: string | null;
  /**
   * Ce que le fournisseur a dit de son accès, la dernière fois qu'on l'a su —
   * un souvenir, que l'écran réconcilie (`PITFALLS.md` #53).
   */
  statut: ChannelConfigStatus | null;
  /** Son compte chez le fournisseur : ce par quoi on lui demande son état. */
  externalAccountId: string | null;
  /**
   * Le numéro est bloqué par WhatsApp pour un temps (M51.10) — jusqu'à quand,
   * s'il l'a dit. Ce n'est pas une messagerie à reconnecter : il faut attendre.
   */
  blocage: BlocageDeMessagerie | null;
  /** TOUTES les activités qu'elle sert, dans l'ordre des activités. */
  activites: ActiviteCourte[];
  /** Quand elle a reçu son dernier message. */
  dernierMessage: Date | null;
  /** Relvo lit encore son courrier récent. */
  enLecture: boolean;
  /**
   * Relvo a proposé de la relier à nouveau — une boîte avec Google (M45.10),
   * WhatsApp par un code (M51.15) —, et elle passe encore par l'agrégateur :
   * sa ligne le dit, sa feuille en porte le geste.
   */
  aPasserAuRelais: boolean;
};

export type ActiviteOuverte = {
  activite: ActiviteCourte & { metier: string | null };
  /**
   * Ses boîtes e-mail, dans l'ordre où elles ont été reliées — puis celles qui
   * ne servent AUCUNE activité : rien ne dit où ranger ce qu'elles reçoivent,
   * et chaque fiche les montre pour qu'on le dise.
   */
  boites: BoiteAConstruire[];
  /** Le WhatsApp du compte, qu'il serve cette activité ou non ; `null` s'il n'est pas relié. */
  whatsapp: BoiteAConstruire | null;
  dossiers: DossierAConstruire[];
  instructions: Awaited<ReturnType<typeof listActivityInstructions>>;
  /** Toutes les activités du compte, dans leur ordre — celle-ci comprise. */
  activites: ActiviteCourte[];
  /**
   * Ce qu'elle porte — ses dossiers, ses sujets, ses tâches, ses
   * conversations, ses contacts, les messageries qui ne servent qu'elle : ce
   * que sa suppression effacerait.
   */
  contenu: Awaited<ReturnType<typeof contenuDeLActivite>>;
  /** Il reste une place pour une boîte e-mail (dix par compte). */
  peutRelierUneBoite: boolean;
};

/** Une boîte sert-elle cette activité ? */
export const sertLActivite = (
  boite: Pick<BoiteAConstruire, "activites">,
  activityId: string,
) => boite.activites.some((a) => a.id === activityId);

/**
 * Les messageries RELIÉES du compte, telles que l'écran les montre — son état
 * chez le fournisseur, son dernier message, si Relvo la lit —, avec les
 * activités que chacune sert, par leur identifiant. Une boîte jamais connectée
 * n'y est pas.
 */
async function messageriesLues(
  db: TenantDb | Tx,
): Promise<(Omit<BoiteAConstruire, "activites"> & { sert: string[] })[]> {
  const [canaux, derniers, aPasser, whatsapp] = await Promise.all([
    db.channel.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        type: true,
        identifier: true,
        config: {
          select: {
            provider: true,
            status: true,
            externalAccountId: true,
            connectionData: true,
          },
        },
        activities: { select: { activityId: true } },
        catchups: {
          orderBy: { requestedAt: "desc" },
          take: 1,
          select: { status: true },
        },
      },
    }),
    db.message.groupBy({
      by: ["channelId"],
      where: { direction: MessageDirection.incoming },
      _max: { receivedAt: true },
    }),
    listPendingGmailMigrations(db),
    whatsappAPasser(db),
  ]);
  return canaux
    .filter((c) => !isNeverConnected(c))
    .map((c) => {
      const lecture = c.catchups[0]?.status;
      return {
        id: c.id,
        type: c.type,
        identifier: c.identifier,
        nom: nomDeBoite(c),
        numero:
          c.type === ChannelType.whatsapp ? numeroLisible(c.identifier) : null,
        provider: c.config?.provider ?? null,
        statut: c.config?.status ?? null,
        externalAccountId: c.config?.externalAccountId ?? null,
        blocage: messagerieBloquee(c.config),
        sert: c.activities.map((l) => l.activityId),
        dernierMessage:
          derniers.find((d) => d.channelId === c.id)?._max.receivedAt ?? null,
        enLecture:
          lecture === CatchupStatus.pending ||
          lecture === CatchupStatus.running,
        aPasserAuRelais: aPasser.includes(c.id) || c.id === whatsapp,
      };
    });
}

/**
 * LES MESSAGERIES D'UN COMPTE SANS ACTIVITÉ — celui qui attend son passage
 * (M37, `passageAttendu`) : ses boîtes e-mail et son WhatsApp se montrent et
 * se reconnectent dans la fiche d'une activité, et il n'en a pas encore. La
 * page Activités les lui montre d'ici, sans rien dire de ce qu'elles servent.
 */
export async function messageriesDuCompte(db: TenantDb | Tx): Promise<{
  boites: BoiteAConstruire[];
  whatsapp: BoiteAConstruire | null;
}> {
  const toutes: BoiteAConstruire[] = (await messageriesLues(db)).map(
    ({ sert: _sert, ...b }) => ({ ...b, activites: [] }),
  );
  return {
    boites: toutes.filter((b) => b.type === ChannelType.email),
    whatsapp: toutes.find((b) => b.type === ChannelType.whatsapp) ?? null,
  };
}

/**
 * Tout ce que la fiche d'une activité montre, en une lecture : ses
 * messageries, ses dossiers, ses instructions. Une boîte jamais connectée n'y
 * est pas — elle se reprend au prochain « Relier ». `null` : cette activité
 * n'existe pas, ou plus.
 */
export async function ouvrirLActivite(
  db: TenantDb | Tx,
  id: string,
): Promise<ActiviteOuverte | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const activite = await db.activity.findFirst({ where: { id } });
  if (!activite) return null;
  const [activites, arbre, sujets, reliees, instructions, contenu] =
    await Promise.all([
      listActivities(db),
      listActivityTree(db),
      sujetsParDossier(db),
      messageriesLues(db),
      listActivityInstructions(db, id),
      contenuDeLActivite(db, id),
    ]);
  const courtes: ActiviteCourte[] = activites.map((a) => ({
    id: a.id,
    name: a.name,
    color: a.color,
  }));
  const boites: BoiteAConstruire[] = reliees.map(({ sert, ...b }) => ({
    ...b,
    // Dans l'ordre des activités, pas dans celui où on les a branchées.
    activites: courtes.filter((a) => sert.includes(a.id)),
  }));
  const email = boites.filter((b) => b.type === ChannelType.email);
  return {
    activite: {
      id: activite.id,
      name: activite.name,
      color: activite.color,
      metier: activite.metier,
    },
    boites: [
      ...email.filter((b) => sertLActivite(b, id)),
      ...email.filter((b) => b.activites.length === 0),
    ],
    whatsapp: boites.find((b) => b.type === ChannelType.whatsapp) ?? null,
    dossiers: (arbre.find((a) => a.id === id)?.dossiers ?? []).map((d) => ({
      id: d.id,
      name: d.name,
      icon: d.icon,
      enCours: d.enCours,
      sujets: sujets(d.id),
    })),
    instructions,
    activites: courtes,
    contenu,
    peutRelierUneBoite: email.length < MAX_EMAIL_CHANNELS,
  };
}
