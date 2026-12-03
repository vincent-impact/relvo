import "server-only";
import type { LanguageModel } from "ai";
import {
  IGNORE_REASON_OF_NATURE,
  appliquerLecture,
  avancerLecture,
  getLectureAccount,
  getLectureConversation,
  getLectureEvenement,
  ignoreConversation,
  isAssistantEnabled,
  listLectureSubjects,
  logAiSolicitation,
  logLectureFailure,
  recordTriageVerdict,
  tenantDb,
  type LectureEvenementProjection,
} from "@relvo/db";
import { expireTenantData } from "@/server/cached";
import { completerLesPiecesPortees } from "@/server/medias";
import { notifierNouveauSujet } from "@/server/push/sujets";
import { EchecSollicitation } from "../client";
import { inferenceDisponible, MESSAGERIE } from "../config";
import {
  assemblerLecture,
  avantLecture,
  deciderLecture,
  ecritureDeLecture,
  serieFaitIgnorer,
} from "../lecture";
import { lireMessages } from "../lecture/appel";
import { detecterBruitDeterministe } from "./bruit";
import { assurerLaBascule } from "@/server/bascule";
import { NATURE_EN_BASE } from "./decision";
import { estHistorique } from "./rattrapage-regles";

// LA LECTURE EN PRODUCTION (M31.10) — pour un compte BASCULÉ, ce qui suit
// l'arrivée d'un message : un e-mail, ou une salve de messagerie avec une
// personne. Reçu ou envoyé, même chemin. Elle remplace pour lui le tri, la
// structuration et la relecture.
//
// Elle lit pour TOUT compte : un compte d'avant bascule à son premier message
// (`@/server/bascule`), avant d'être lu. Un groupe de messagerie ne passe pas
// par ici (M31.11).
//
// Ordre, et ce que chaque étape garantit :
//   1. Compte basculé — il l'est ici s'il ne l'était pas —, inférence
//      joignable, assistant actif — sinon rien.
//   2. L'événement, lu du domaine (`getLectureEvenement`) : déjà lu, il
//      s'efface. Sur la messagerie, l'historique d'avant la connexion ne se
//      lit pas, et la lecture attend la fin de la salve : elle ne se joue que
//      si le message qui l'a déclenchée est toujours le dernier.
//   3. Ce qui ne coûte aucun appel (`avantLecture`) : le filtre de bruit — avis
//      sans modèle, série d'ignorance — ; un message creux ou une notice, qui
//      suit le sujet de l'actualité.
//   4. La lecture : candidats, contexte, un appel, consigné AVANT d'être
//      exploité. Puis la décision du code (`deciderLecture`), et son écriture
//      par le domaine (`appliquerLecture`) — chaque rattachement avec sa preuve.
//   5. Après l'écriture : le cache, les pièces des messages qu'un sujet prend,
//      la notification d'un sujet né, la série qui fait taire.
//
// UN ÉCHEC LAISSE LES MESSAGES SANS SUJET, il n'invente rien : ils sont déjà
// rangés et lisibles, l'échec est journalisé, et le repère de lecture n'avance
// pas — la lecture suivante de la conversation les reprendra.

export type IssueLecture =
  | "desactive"
  | "inference-indisponible"
  | "non-bascule"
  | "canal-non-couvert"
  | "deja-lu"
  | "non-importe"
  | "historique"
  | "salve-en-cours"
  | "filtre"
  | "creux"
  | "notice"
  | "sans-sujet"
  | "rattache"
  | "ouvert"
  | "echec";

export type ResultatLecture = {
  issue: IssueLecture;
  detail?: string;
  /** Tâches créées par la lecture. */
  taches?: number;
  coutEur: number;
};

const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const PREUVE_SANS_APPEL = {
  creux: "Message sans contenu propre : il suit l'échange en cours.",
  notice: "Rien à lire : il suit l'échange en cours.",
} as const;

export async function lireConversation(args: {
  accountId: string;
  conversationId: string;
  /** Le message qui déclenche la lecture — reçu ou envoyé. */
  messageId: string;
  /** En-têtes de l'e-mail, clés en minuscules, si le transport les fournit. */
  entetes?: Record<string, string>;
  /** En LOT (rattrapage) : tarif différé, sans attente de salve ni notification. */
  lot?: boolean;
  /** L'attente de la salve, remplaçable par un test. */
  attendre?: (ms: number) => Promise<void>;
  /** Tests uniquement : un modèle simulé. */
  modele?: LanguageModel;
}): Promise<ResultatLecture> {
  const { accountId, messageId } = args;
  const lot = args.lot ?? false;
  const db = tenantDb(accountId);
  const rien = (issue: IssueLecture, detail?: string): ResultatLecture => ({
    issue,
    detail,
    coutEur: 0,
  });

  // La bascule d'abord : un compte d'avant bascule ICI, à son premier message
  // (`@/server/bascule`). « non-bascule » ne reste que si ce passage a échoué.
  if (!(await assurerLaBascule(accountId))) return rien("non-bascule");
  // La conversation se relit du message : la bascule a pu, à l'instant, le
  // faire passer dans la conversation de son interlocuteur.
  const conversationId =
    (
      await db.message.findFirst({
        where: { id: messageId },
        select: { conversationId: true },
      })
    )?.conversationId ?? args.conversationId;
  if (!inferenceDisponible() && !args.modele)
    return rien("inference-indisponible");
  if (!(await isAssistantEnabled(db, accountId))) return rien("desactive");

  const projeter = () =>
    getLectureEvenement(db, {
      conversationId,
      messageId,
      fenetreSalveMs: MESSAGERIE.fenetreSalveMs,
    });
  /** Ce qui arrête la lecture avant tout travail, ou null. */
  const arret = (ev: LectureEvenementProjection): IssueLecture | null =>
    ev.conversation.groupe
      ? "canal-non-couvert"
      : ev.declencheur.dejaLu
        ? "deja-lu"
        : ev.conversation.ignoree
          ? "non-importe"
          : null;

  let coutEur = 0;
  try {
    let ev = await projeter();
    const stop = arret(ev);
    if (stop) return rien(stop);

    if (ev.conversation.canal === "whatsapp") {
      // L'historique rejoué à la connexion d'un numéro n'est pas du courrier
      // vivant ; sans date de connexion connue, rien ne se lit.
      if (
        !ev.conversation.connecteLe ||
        estHistorique(
          ev.declencheur.at.toISOString(),
          ev.conversation.connecteLe,
        )
      ) {
        return rien("historique");
      }
      // Une salve, une lecture : elle se joue sur son dernier message.
      if (!lot) {
        if (ev.dernierId !== messageId) return rien("salve-en-cours");
        await (args.attendre ?? dormir)(MESSAGERIE.attenteSalveMs);
        ev = await projeter();
        const stop2 = arret(ev);
        if (stop2) return rien(stop2);
        if (ev.dernierId !== messageId) return rien("salve-en-cours");
      }
    }
    if (ev.messages.length === 0) return rien("deja-lu");

    const conv = await getLectureConversation(db, conversationId, 4);
    const c = ev.conversation;
    const dernier = ev.messages[ev.messages.length - 1]!;
    const sujetsSuivis = (conv.sujetActualite ? 1 : 0) + conv.precedents.length;

    // ── Ce qui ne coûte aucun appel ──
    const bruits = new Map(
      ev.messages
        .filter((m) => m.sens === "incoming")
        .map((m) => [
          m.id,
          detecterBruitDeterministe({
            adresse: m.expediteur,
            nom: m.nom,
            objet: m.objet,
            contenu: m.texte,
            entetes: m.id === messageId ? args.entetes : undefined,
          }),
        ]),
    );
    const avant = avantLecture({
      conversation: {
        genre: c.genre,
        ignoree: c.ignoree,
        actualiteAvecSujet: !!conv.sujetActualite || !!ev.sujetDuFilId,
        tachesOuvertes: ev.taches.length,
      },
      messages: ev.messages.map((m) => {
        const b = bruits.get(m.id) ?? null;
        return {
          sens: m.sens,
          texte: m.texte,
          pieces: m.pieces.length,
          bruit: b
            ? { regle: b.regle, nature: NATURE_EN_BASE[b.nature] }
            : null,
        };
      }),
      nouveauFil: ev.nouveauFil,
    });
    if (avant.issue === "non-importe") return rien("non-importe");

    const taire = (serie: number) =>
      serieFaitIgnorer({
        genre: c.genre,
        serie,
        sujetsSuivis,
        tachesOuvertes: ev.taches.length,
      });

    if (avant.issue === "filtre") {
      const bruit = [...bruits.values()].find((b) => b !== null)!;
      const { noiseStreak } = await recordTriageVerdict(db, {
        conversationId,
        messageId: dernier.id,
        verdict: "noise",
        nature: NATURE_EN_BASE[bruit.nature],
        confidence: "high",
        reason: bruit.raison,
        source: "deterministic",
        rule: bruit.regle,
      });
      await avancerLecture(db, { conversationId, jusqua: dernier.createdAt });
      if (taire(noiseStreak)) {
        await ignoreConversation(db, conversationId, {
          reason: IGNORE_REASON_OF_NATURE[NATURE_EN_BASE[bruit.nature]],
          note: bruit.raison,
          actor: "ai",
        });
      }
      expireTenantData();
      return rien("filtre", bruit.regle);
    }

    if (avant.issue === "creux" || avant.issue === "notice") {
      // Il suit le sujet de l'actualité, sans appel ; sans sujet, rien à écrire.
      if (conv.sujetActualite) {
        const preuve = PREUVE_SANS_APPEL[avant.issue];
        await appliquerLecture(db, {
          conversationId,
          messageIds: ev.messages.map((m) => m.id),
          nature: null,
          forte: true,
          lienActualite: preuve,
          rattachement: {
            vers: "sujet",
            subjectId: conv.sujetActualite.id,
            chemin: "continuite",
            preuve,
            emporteActualite: false,
            rouvre: false,
            regle: false,
          },
          actualite: null,
          resumeSujet: null,
          tasks: [],
          completedTaskIds: [],
          obsoleteTaskIds: [],
          rienASur: false,
          proposal: { sansAppel: avant.issue },
        });
        expireTenantData();
      } else {
        await avancerLecture(db, { conversationId, jusqua: dernier.createdAt });
      }
      return rien(avant.issue);
    }

    // ── La lecture ──
    const [compte, sujetsDuCompte] = await Promise.all([
      getLectureAccount(db, accountId),
      listLectureSubjects(db, accountId),
    ]);
    const { ctx, depart, sujetActu, natureTenue, taches } = assemblerLecture({
      compte,
      evenement: ev,
      conversation: conv,
      sujets: sujetsDuCompte,
      large: avant.large,
    });

    const { sortie, mesure } = await lireMessages({
      compteId: accountId,
      contexte: ctx.contexte,
      lot,
      modele: args.modele,
    });
    // Un coût est un coût, même si la suite échoue.
    await logAiSolicitation(db, {
      ...mesure,
      messageId: dernier.id,
      conversationId,
    });
    coutEur = mesure.cout.eur;

    const decision = deciderLecture({
      natureTenue,
      aActualite: !!depart.actualite,
      sujetActu,
      listes: ctx.listes,
      origine: ctx.origine,
      tacheDe: ctx.tacheDe,
      tachesOuvertes: taches.map((t) => t.titre),
      sortie,
    });
    const ecrit = await appliquerLecture(
      db,
      ecritureDeLecture({
        conversationId,
        messageIds: ev.messages.map((m) => m.id),
        titreActualite: depart.actualite?.titre ?? null,
        sortie,
        decision,
      }),
    );
    expireTenantData();

    // ── Après l'écriture ──
    if (decision.rienASur && taire(ecrit.noiseStreak)) {
      await ignoreConversation(db, conversationId, {
        reason: IGNORE_REASON_OF_NATURE[NATURE_EN_BASE[decision.nature]],
        note: "Plusieurs messages de suite sans rien à faire.",
        actor: "ai",
      });
      expireTenantData();
    }
    if (ecrit.subject) {
      // Décider avant de télécharger : ce qu'un sujet prend se complète.
      await completerLesPiecesPortees({ accountId, budgetMs: 40_000 }).catch(
        (e) => console.error("[medias] pièces non complétées", e),
      );
      if (ecrit.subject.opened && !lot) {
        const ne = await db.subject.findFirst({
          where: { id: ecrit.subject.id },
          select: { id: true, title: true },
        });
        if (ne) {
          await notifierNouveauSujet(accountId, {
            id: ne.id,
            titre: ne.title,
          }).catch((e) => console.error("[push] nouveau sujet non notifié", e));
        }
      }
    }
    return {
      issue: !ecrit.subject
        ? "sans-sujet"
        : ecrit.subject.opened
          ? "ouvert"
          : "rattache",
      detail: ecrit.subject?.reference ?? decision.chemin,
      taches: ecrit.taskIds.length,
      coutEur,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      "[ia] lecture interrompue",
      { conversationId, messageId },
      message,
    );
    try {
      const echec = err instanceof EchecSollicitation ? err : null;
      if (echec?.mesure) {
        await logAiSolicitation(db, {
          ...echec.mesure,
          messageId,
          conversationId,
        });
        coutEur += echec.mesure.cout.eur;
      }
      await logLectureFailure(db, {
        conversationId,
        messageId,
        error: message,
        cause: echec?.motif ?? null,
      });
    } catch (e) {
      console.error("[ia] échec non journalisé", e);
    }
    expireTenantData();
    return { issue: "echec", detail: message, coutEur };
  }
}
