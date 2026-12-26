import "server-only";
import type { LanguageModel } from "ai";
import {
  IGNORE_REASON_OF_NATURE,
  appliquerLecture,
  avancerLecture,
  getLectureAccount,
  indicesDActivite,
  getLectureConversation,
  getLectureGroupe,
  ignoreConversation,
  isAssistantEnabled,
  listLectureSubjects,
  logAiSolicitation,
  logLectureFailure,
  noterIdentites,
  rendreLecture,
  reserverLecture,
  tenantDb,
  type LectureConversationProjection,
  type LectureEvenementProjection,
} from "@relvo/db";
import { expireTenantData } from "@/server/cached";
import { completerLesPiecesPortees } from "@/server/medias";
import { notifierNouveauSujet } from "@/server/push/sujets";
import { messagerieDuCanal } from "../../messagerie/compte";
import { EchecSollicitation } from "../client";
import { inferenceDisponible, LECTURE_GROUPES, MESSAGERIE } from "../config";
import {
  assemblerLecture,
  avantLecture,
  deciderLecture,
  ecritureDeLecture,
  raisonDeLireAussitot,
  sansOuverture,
  serieFaitIgnorer,
} from "../lecture";
import { lireGroupe } from "../lecture/appel";
import { NATURE_EN_BASE } from "../schemas";
import type { IssueLecture } from "./lecture";
import { estHistorique } from "./rattrapage-regles";

// LA LECTURE D'UN GROUPE EN PRODUCTION (M34.4) — un groupe de messagerie se
// lit comme le reste, par la lecture en cinq questions, à trois moments :
//
//   · AUSSITÔT, à la fin de la salve, quand le dirigeant y est mentionné ou
//     qu'on répond à l'un de ses messages (`mention`) ;
//   · À LA FIN DE CHAQUE SALVE quand le groupe porte un sujet en cours ou une
//     tâche ouverte (`salve`) ;
//   · sinon LE MATIN ET À LA MI-JOURNÉE, au tarif différé (`jour`) — la passe
//     des deux crons (`./groupes-du-jour`).
//
// Une lecture, un appel : tout ce qui s'est dit depuis la dernière lecture
// (`getLectureGroupe`), les quarante derniers messages montrés. Relvo DÉSIGNE
// les messages qui parlent de la chose retenue — eux seuls entrent dans le
// sujet —, et chaque tâche suit son message (`appliquerLecture`).
//
// Ce qui ne coûte aucun appel avance le repère : l'historique d'avant la
// connexion du numéro, un avis de l'agrégateur, des messages creux. Un groupe
// n'a ni filtre de bruit ni fiche contact.
//
// LE REPÈRE EST RÉSERVÉ avant l'appel et RENDU s'il échoue : la lecture du
// matin et une lecture à la salve ne lisent pas deux fois les mêmes messages,
// et un échec n'en perd aucun.
//
// LE SILENCE : à sa première lecture, un groupe dit personnel ou indésirable
// est ignoré aussitôt ; ensuite, trois lectures de suite hors du champ
// professionnel — jamais un groupe qui porte un sujet ou une tâche ouverte.

export type RaisonLectureGroupe = "mention" | "salve" | "jour";

export type IssueLectureGroupe =
  | Exclude<IssueLecture, "canal-non-couvert" | "filtre">
  /** Rien ne le fait lire aussitôt : il attend le matin ou la mi-journée. */
  | "attend-le-jour"
  /** Une autre lecture a pris ces messages. */
  | "deja-traite";

export type ResultatLectureGroupe = {
  issue: IssueLectureGroupe;
  detail?: string;
  raison?: RaisonLectureGroupe;
  taches?: number;
  /** Le sujet que cette lecture a OUVERT — l'appelant notifie. */
  sujetNe?: { id: string; titre: string };
  /** Le garde-fou a retenu l'ouverture d'un sujet. */
  retenu?: boolean;
  /** Le groupe a été ignoré par cette lecture. */
  ignore?: boolean;
  coutEur: number;
};

const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const rien = (
  issue: IssueLectureGroupe,
  detail?: string,
): ResultatLectureGroupe => ({ issue, detail, coutEur: 0 });

/** Ce qu'une lecture a devant elle : le groupe, et ce qui s'y est dit de vivant. */
type ALire = {
  ev: LectureEvenementProjection;
  /** Les messages à lire : ceux d'après la connexion du numéro. */
  vivants: LectureEvenementProjection["messages"];
  conv: LectureConversationProjection;
};

async function projeter(
  db: ReturnType<typeof tenantDb>,
  conversationId: string,
): Promise<ALire | null> {
  const ev = await getLectureGroupe(db, { conversationId });
  if (!ev) return null;
  const connecteLe = ev.conversation.connecteLe;
  // L'historique rejoué à la connexion d'un numéro n'est pas du courrier
  // vivant ; sans date de connexion connue, rien ne se lit.
  const vivants = connecteLe
    ? ev.messages.filter((m) => !estHistorique(m.at.toISOString(), connecteLe))
    : [];
  const conv = await getLectureConversation(db, conversationId, 4);
  return { ev, vivants, conv };
}

/** Les sujets que le groupe porte, ouverts ou validés. */
const sujetsDe = (conv: LectureConversationProjection) => [
  ...(conv.sujetActualite ? [conv.sujetActualite] : []),
  ...conv.precedents,
];

const raisonDe = (l: ALire) =>
  raisonDeLireAussitot({
    mentions: l.vivants.filter((m) => m.mention).length,
    sujetsEnCours: sujetsDe(l.conv).filter((s) => s.status === "open").length,
    tachesOuvertes: l.ev.taches.length,
  });

/**
 * Combien de membres compte le groupe, d'après son fournisseur — donné à sa
 * première lecture, pour dire sa nature. Au passage, ses participants
 * nourrissent l'annuaire des identifiants. Null si le fournisseur ne répond
 * pas : le groupe se lit sans.
 */
async function membresDuGroupe(
  db: ReturnType<typeof tenantDb>,
  conversationId: string,
): Promise<number | null> {
  const fil = await db.conversation.findFirst({
    where: { id: conversationId },
    select: { channelId: true, externalThreadId: true },
  });
  if (!fil?.externalThreadId) return null;
  try {
    const { compte, fournisseur } = await messagerieDuCanal(db, fil.channelId);
    const participants = await fournisseur.participants(
      compte,
      fil.externalThreadId,
    );
    await noterIdentites(db, fil.channelId, participants);
    return participants.length || null;
  } catch (err) {
    console.warn("[ia] participants du groupe illisibles", err);
    return null;
  }
}

type Options = {
  /**
   * Le garde-fou des sujets (`LECTURE_GROUPES.sujetsParLecture`) : appelé au
   * moment d'OUVRIR, il prend une place et dit s'il en restait une. Sans lui,
   * la lecture ouvre toujours.
   */
  prendreUnSujet?: () => boolean;
  /** La taille du groupe, remplaçable par un test. */
  membres?: (conversationId: string) => Promise<number | null>;
  /** Tests uniquement : un modèle simulé. */
  modele?: LanguageModel;
};

/** La lecture elle-même, une fois décidé qu'elle se joue. */
async function lire(
  accountId: string,
  l: ALire,
  raison: RaisonLectureGroupe,
  o: Options,
): Promise<ResultatLectureGroupe> {
  const db = tenantDb(accountId);
  const { ev, vivants, conv } = l;
  const conversationId = ev.conversation.id;
  const fin = ev.messages[ev.messages.length - 1]!;

  // Rien de vivant : la fenêtre est passée, sans appel.
  if (vivants.length === 0) {
    await avancerLecture(db, { conversationId, jusqua: fin.createdAt });
    return { ...rien("historique"), raison };
  }
  const dernier = vivants[vivants.length - 1]!;
  const sujets = sujetsDe(conv);

  // ── Ce qui ne coûte aucun appel ──
  const avant = avantLecture({
    conversation: {
      genre: ev.conversation.genre,
      ignoree: false,
      actualiteAvecSujet: !!conv.sujetActualite,
      tachesOuvertes: ev.taches.length,
    },
    messages: vivants.map((m) => ({
      sens: m.sens,
      texte: m.texte,
      pieces: m.pieces.length,
      bruit: null,
    })),
    nouveauFil: false,
  });
  if (avant.issue !== "lire") {
    // Un avis de l'agrégateur, des messages creux : le repère avance, et
    // rien n'est rangé — pas de message désigné, pas de rattachement.
    await avancerLecture(db, { conversationId, jusqua: fin.createdAt });
    expireTenantData();
    return {
      ...rien(avant.issue === "notice" ? "notice" : "creux"),
      raison,
    };
  }

  const reservation = {
    conversationId,
    de: ev.conversation.lectureUntil,
    a: fin.createdAt,
  };
  if (!(await reserverLecture(db, reservation))) {
    return { ...rien("deja-traite"), raison };
  }

  let coutEur = 0;
  try {
    const [compte, sujetsDuCompte, activites, membres] = await Promise.all([
      getLectureAccount(db, accountId),
      listLectureSubjects(db, accountId),
      // Où ranger ce que cette boîte reçoit, et les indices qui tranchent (M36.6).
      indicesDActivite(db, {
        conversationId,
        messageIds: vivants.map((m) => m.id),
      }),
      // La taille du groupe sert à dire sa nature : à sa première lecture.
      conv.nature === null
        ? (o.membres ?? ((id) => membresDuGroupe(db, id)))(conversationId)
        : null,
    ]);
    const { ctx, depart, sujetActu, natureTenue, taches, partagee } =
      assemblerLecture({
        compte,
        evenement: { ...ev, messages: vivants },
        conversation: conv,
        sujets: sujetsDuCompte,
        large: avant.large,
        membres,
        activites,
      });

    const lot = raison === "jour";
    const { sortie, mesure } = await lireGroupe({
      compteId: accountId,
      contexte: ctx.contexte,
      partagee,
      lot,
      modele: o.modele,
      abortSignal: AbortSignal.timeout(LECTURE_GROUPES.appelMaxMs),
    });
    // Un coût est un coût, même si la suite échoue.
    await logAiSolicitation(db, {
      ...mesure,
      messageId: dernier.id,
      conversationId,
    });
    coutEur = mesure.cout.eur;

    let decision = deciderLecture({
      natureTenue,
      aActualite: !!depart.actualite,
      sujetActu,
      listes: ctx.listes,
      origine: ctx.origine,
      tacheDe: ctx.tacheDe,
      tachesOuvertes: taches.map((t) => t.titre),
      groupe: { montres: ctx.messagesMontres },
      sortie,
    });
    // Le garde-fou ne vaut que pour les lectures du matin et de la mi-journée.
    let retenu = false;
    if (decision.ouvre && raison === "jour" && o.prendreUnSujet?.() === false) {
      decision = sansOuverture(decision);
      retenu = true;
    }
    const ecrit = await appliquerLecture(
      db,
      ecritureDeLecture({
        conversationId,
        messageIds: vivants.map((m) => m.id),
        titreActualite: depart.actualite?.titre ?? null,
        montres: vivants.slice(ctx.premier).map((m) => m.id),
        sortie,
        decision,
      }),
    );
    expireTenantData();

    // ── Après l'écriture ──
    const libre = sujets.length === 0 && ev.taches.length === 0;
    let ignore = false;
    if (decision.ignorer && libre) {
      await ignoreConversation(db, conversationId, {
        reason: IGNORE_REASON_OF_NATURE[NATURE_EN_BASE[decision.nature]],
        note: "À sa première lecture, ce groupe ne relève pas de votre activité.",
        actor: "ai",
      });
      ignore = true;
    } else if (
      decision.rienASur &&
      serieFaitIgnorer({
        genre: ev.conversation.genre,
        serie: ecrit.noiseStreak,
        sujetsSuivis: sujets.length,
        tachesOuvertes: ev.taches.length,
      })
    ) {
      await ignoreConversation(db, conversationId, {
        reason: IGNORE_REASON_OF_NATURE[NATURE_EN_BASE[decision.nature]],
        note: "Plusieurs lectures de suite hors du champ professionnel.",
        actor: "ai",
      });
      ignore = true;
    }
    if (ignore) expireTenantData();

    let sujetNe: ResultatLectureGroupe["sujetNe"];
    if (ecrit.subject) {
      // Décider avant de télécharger : ce qu'un sujet prend se complète.
      await completerLesPiecesPortees({ accountId, budgetMs: 40_000 }).catch(
        (e) => console.error("[medias] pièces non complétées", e),
      );
      if (ecrit.subject.opened) {
        const ne = await db.subject.findFirst({
          where: { id: ecrit.subject.id },
          select: { id: true, title: true },
        });
        if (ne) sujetNe = { id: ne.id, titre: ne.title };
      }
    }
    return {
      issue: !ecrit.subject
        ? "sans-sujet"
        : ecrit.subject.opened
          ? "ouvert"
          : "rattache",
      detail: ecrit.subject?.reference ?? decision.chemin,
      raison,
      taches: ecrit.taskIds.length,
      sujetNe,
      retenu: retenu || undefined,
      ignore: ignore || undefined,
      coutEur,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      "[ia] lecture du groupe interrompue",
      { conversationId, raison },
      message,
    );
    try {
      // Les messages restent à lire : la prochaine lecture les reprendra.
      await rendreLecture(db, reservation);
      const echec = err instanceof EchecSollicitation ? err : null;
      if (echec?.mesure) {
        await logAiSolicitation(db, {
          ...echec.mesure,
          messageId: dernier.id,
          conversationId,
        });
        coutEur += echec.mesure.cout.eur;
      }
      await logLectureFailure(db, {
        conversationId,
        messageId: dernier.id,
        error: message,
        cause: echec?.motif ?? null,
      });
    } catch (e) {
      console.error("[ia] échec non journalisé", e);
    }
    expireTenantData();
    return { issue: "echec", detail: message, raison, coutEur };
  }
}

/** L'inférence est joignable et l'assistant du compte actif — sinon, pourquoi rien ne se lit. */
async function empechement(
  accountId: string,
  modele: LanguageModel | undefined,
): Promise<IssueLectureGroupe | null> {
  if (!inferenceDisponible() && !modele) return "inference-indisponible";
  if (!(await isAssistantEnabled(tenantDb(accountId), accountId))) {
    return "desactive";
  }
  return null;
}

/**
 * UN MESSAGE VIENT D'ENTRER DANS UN GROUPE — reçu, ou envoyé par le dirigeant.
 * Le groupe se lit à la fin de la salve s'il y a une raison de ne pas attendre
 * le matin : une mention parmi ce qui attend, un sujet en cours, une tâche
 * ouverte. Une salve, une lecture : elle se joue sur son dernier message.
 * N'échoue jamais vers l'appelant.
 */
export async function lireGroupeALaReception(
  args: {
    accountId: string;
    conversationId: string;
    /** Le message qui vient d'entrer. */
    messageId: string;
    /** L'attente de la salve, remplaçable par un test. */
    attendre?: (ms: number) => Promise<void>;
  } & Pick<Options, "membres" | "modele">,
): Promise<ResultatLectureGroupe> {
  const { accountId, conversationId, messageId } = args;
  const db = tenantDb(accountId);
  try {
    const stop = await empechement(accountId, args.modele);
    if (stop) return rien(stop);
    let l = await projeter(db, conversationId);
    if (!l) return rien("deja-lu");
    if (!raisonDe(l)) return rien("attend-le-jour");
    if (l.ev.dernierId !== messageId) return rien("salve-en-cours");
    await (args.attendre ?? dormir)(MESSAGERIE.attenteSalveMs);
    l = await projeter(db, conversationId);
    if (!l) return rien("deja-lu");
    if (l.ev.dernierId !== messageId) return rien("salve-en-cours");
    const raison = raisonDe(l);
    if (!raison) return rien("attend-le-jour");
    const r = await lire(accountId, l, raison, args);
    if (r.sujetNe) {
      await notifierNouveauSujet(accountId, r.sujetNe).catch((e) =>
        console.error("[push] nouveau sujet non notifié", e),
      );
    }
    return r;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      "[ia] lecture du groupe interrompue",
      conversationId,
      message,
    );
    return { issue: "echec", detail: message, coutEur: 0 };
  }
}

/**
 * LA LECTURE DU MATIN OU DE LA MI-JOURNÉE d'un groupe : ce qui s'y est dit
 * depuis sa dernière lecture, au tarif différé, sous le garde-fou des sujets.
 * Elle ne notifie pas : la passe dit, une fois par compte, ce qui est né.
 */
export async function lireGroupeDuJour(
  args: {
    accountId: string;
    conversationId: string;
  } & Options,
): Promise<ResultatLectureGroupe> {
  const { accountId, conversationId } = args;
  const stop = await empechement(accountId, args.modele);
  if (stop) return rien(stop);
  const l = await projeter(tenantDb(accountId), conversationId);
  if (!l) return rien("deja-lu");
  return lire(accountId, l, "jour", args);
}
