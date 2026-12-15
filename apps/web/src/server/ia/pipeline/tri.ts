import "server-only";
import {
  applyTriageMatter,
  getTriageProjection,
  hasAiSolicitationForMessage,
  isAssistantEnabled,
  logAiSolicitation,
  logTriageFailure,
  recordTriageVerdict,
  tenantDb,
} from "@relvo/db";
import { expireTenantData } from "@/server/cached";
import { EchecSollicitation, extract } from "../client";
import { inferenceDisponible, MESSAGERIE, NIVEAU_RETENU } from "../config";
import { contexteTri, prefixeStable } from "../contexte";
import { SortieTri } from "../schemas";
import { avisEnBase, deciderTri } from "./decision";
import { ancreDeLaSalve, autourDeLaMention } from "./messagerie-regles";
import { jugerGroupe } from "./groupe";
import { estHistorique } from "./rattrapage-regles";
import { notifierNouveauSujet } from "@/server/push/sujets";
import { lireConversation, type IssueLecture } from "./lecture";
import {
  lireGroupeALaReception,
  type IssueLectureGroupe,
} from "./lecture-groupe";
import { relireSujet, type IssueRelecture } from "./relecture";
import { structurerSujet, type IssueStructuration } from "./structuration";

// LE TRI EN PRODUCTION — ce qui suit l'arrivée d'un message, d'après ce
// qu'est sa conversation (05 §1.2). Déclenché APRÈS la réponse HTTP du webhook,
// une fois par message.
//
//   · HORS GROUPE — un e-mail, un tête-à-tête de messagerie : la LECTURE en
//     cinq questions (`./lecture`, M31.10). Le tri ne fait que lui passer la
//     main, et dit son issue dans ses propres mots à ceux qui l'appellent.
//   · UN GROUPE de messagerie : la même lecture, à son rythme
//     (`./lecture-groupe`, M34.4) — aussitôt sur une mention, à la salve s'il
//     porte un sujet en cours ou une tâche ouverte, sinon le matin et à la
//     mi-journée. Là aussi le tri ne fait que passer la main.
//
// ⚠️ CE QUI SUIT DANS CE FICHIER NE TOURNE PLUS (M34.4) : le tri d'un groupe
// sur mention, avec son jugement, sa structuration et sa relecture, est le
// chemin d'avant. Il reste le temps que le retrait le sorte du dépôt (M34.6).
//
// La mention, dans l'ordre :
//   1. Assistant actif, inférence joignable, idempotence — sinon rien.
//   2. Projection par le domaine (`getTriageProjection`). Un message daté
//      d'avant la connexion du numéro est de l'HISTORIQUE rejoué par
//      l'agrégateur : rangé, jamais lu ; sans date de connexion, rien ne se
//      lit. Puis ce qui entoure la mention se laisse arriver.
//   3. Appel de tri sur la fenêtre autour de la mention, sortie conforme au
//      schéma ; l'appel est consigné AVANT d'être exploité — un coût est un
//      coût, même si la suite échoue.
//   4. L'avis est écrit sur la conversation. Puis la décision (`./decision`) :
//      le rattachement prime ; « à traiter » au-dessus de la frontière ouvre ;
//      « rien à faire » reste un avis — une mention n'éteint pas un groupe.
//   5. Ouverture ou rattachement par le domaine, ANCRÉS autour de la mention
//      (`ancreDeLaSalve`) : le sujet écoute le groupe depuis là.
//   6. Cache de données invalidé après toute écriture (PITFALLS.md #45).
//   7. Un sujet OUVERT enchaîne sur la STRUCTURATION, un groupe RATTACHÉ à un
//      sujet existant sur la RELECTURE.
//
// UN ÉCHEC LAISSE LA CONVERSATION SANS SUJET, il n'invente rien (M7.15) : le
// message est déjà rangé et lisible, et l'échec est journalisé.

export type IssueTri =
  | "desactive"
  | "inference-indisponible"
  | "deja-traite"
  | "canal-non-couvert"
  | "non-orpheline"
  | "sans-message-entrant"
  | "historique"
  | "salve-en-cours"
  | "bruit-deterministe"
  | "ignore"
  | "avis-seul"
  | "ouvert"
  | "rattache"
  | "echec";

export type ResultatTri = {
  issue: IssueTri;
  detail?: string;
  /** Ce qu'a donné la structuration, quand un sujet a été ouvert. */
  structuration?: IssueStructuration;
  /** Ce qu'a donné la relecture, quand le fil a été rattaché à un sujet existant. */
  relecture?: IssueRelecture;
  /** Tâches déduites par la structuration. */
  taches?: number;
  /** Ce que le tri et ce qu'il a enchaîné ont coûté, en euros — le rattrapage compte (M7.19). */
  coutEur: number;
};

const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Ce qu'une lecture a donné, dit dans les mots du tri — pour ceux qui l'appellent. */
const ISSUE_DE_LA_LECTURE: Record<IssueLecture, IssueTri> = {
  desactive: "desactive",
  "inference-indisponible": "inference-indisponible",
  "canal-non-couvert": "canal-non-couvert",
  "deja-lu": "deja-traite",
  "non-importe": "non-orpheline",
  historique: "historique",
  "salve-en-cours": "salve-en-cours",
  filtre: "bruit-deterministe",
  creux: "avis-seul",
  notice: "avis-seul",
  "sans-sujet": "avis-seul",
  rattache: "rattache",
  ouvert: "ouvert",
  echec: "echec",
};

/** Ce que la lecture d'un groupe a donné, dans les mots du tri. */
const ISSUE_DU_GROUPE: Record<IssueLectureGroupe, IssueTri> = {
  desactive: "desactive",
  "inference-indisponible": "inference-indisponible",
  "deja-lu": "deja-traite",
  "deja-traite": "deja-traite",
  "non-importe": "non-orpheline",
  historique: "historique",
  "salve-en-cours": "salve-en-cours",
  // Rien ne le fait lire aussitôt : la lecture du matin ou de la mi-journée le prendra.
  "attend-le-jour": "canal-non-couvert",
  creux: "avis-seul",
  notice: "avis-seul",
  "sans-sujet": "avis-seul",
  rattache: "rattache",
  ouvert: "ouvert",
  echec: "echec",
};

export async function trierConversation(args: {
  accountId: string;
  conversationId: string;
  /** Le message entrant qui déclenche le tri — clé de l'idempotence. */
  messageId: string;
  /** En-têtes de l'e-mail, clés en minuscules, si le transport les fournit. */
  entetes?: Record<string, string>;
  /** En LOT (rattrapage, M7.19) : niveau de service « flex », moitié prix, latence libre. */
  lot?: boolean;
  /** L'attente de la salve, remplaçable par un test ; par défaut, celle de la configuration. */
  attendre?: (ms: number) => Promise<void>;
  /**
   * Ce message d'un GROUPE mentionne le dirigeant (M29.4) : c'est ce qui fait
   * lire le groupe tout de suite. Sans mention, un groupe n'est pas trié ici.
   */
  mention?: boolean;
}): Promise<ResultatTri> {
  const { accountId, conversationId, messageId } = args;
  const lot = args.lot ?? false;
  const db = tenantDb(accountId);

  if (!inferenceDisponible())
    return { issue: "inference-indisponible", coutEur: 0 };
  if (!(await isAssistantEnabled(db, accountId)))
    return { issue: "desactive", coutEur: 0 };
  if (await hasAiSolicitationForMessage(db, messageId, "tri")) {
    return { issue: "deja-traite", coutEur: 0 };
  }

  let projection = await getTriageProjection(db, conversationId);
  // Un groupe ne se trie pas au fil de l'eau : seulement quand le dirigeant y
  // est interpellé (M29.4).
  const groupe = projection.type === "whatsapp_group";
  // UN GROUPE PASSE À LA LECTURE (M34.4) : elle décide seule de son moment. En
  // lot (le rattrapage), rien ne presse — la lecture du matin le prendra.
  if (groupe) {
    if (lot) return { issue: "canal-non-couvert", coutEur: 0 };
    const lu = await lireGroupeALaReception({
      accountId,
      conversationId,
      messageId,
      attendre: args.attendre,
    });
    return {
      issue: ISSUE_DU_GROUPE[lu.issue],
      detail: lu.detail ?? lu.raison,
      taches: lu.taches,
      coutEur: lu.coutEur,
    };
  }
  if (groupe && !args.mention) {
    // Hors mention, un groupe ne se lit pas — mais il se JUGE, une fois, au
    // premier message vivant qu'on en voit (M29.3) : de quoi relève-t-il ?
    const declencheur = projection.conversation.messages.find(
      (m) => m.id === messageId,
    );
    if (
      projection.dejaJuge ||
      !projection.orpheline ||
      !projection.connecteLe ||
      !declencheur ||
      estHistorique(declencheur.recuLe, projection.connecteLe)
    ) {
      return { issue: "canal-non-couvert", coutEur: 0 };
    }
    // Les premiers messages se laissent arriver, comme une salve.
    await (args.attendre ?? dormir)(MESSAGERIE.attenteSalveMs);
    return jugerGroupe({ accountId, conversationId, lot });
  }
  // HORS GROUPE, PLUS DE TRI (M31.10) : la lecture en cinq questions lit le
  // message, reçu ou envoyé, et décide seule du reste. La suite de cette
  // fonction ne sert qu'à un groupe où le dirigeant est interpellé.
  if (!groupe) {
    const lu = await lireConversation({
      accountId,
      conversationId,
      messageId,
      entetes: args.entetes,
      lot,
      attendre: args.attendre,
    });
    return {
      issue: ISSUE_DE_LA_LECTURE[lu.issue],
      detail: lu.detail,
      taches: lu.taches,
      coutEur: lu.coutEur,
    };
  }
  if (!projection.orpheline) return { issue: "non-orpheline", coutEur: 0 };
  if (!projection.dernierEntrant)
    return { issue: "sans-message-entrant", coutEur: 0 };

  // L'historique rejoué à la connexion d'un numéro n'est pas du courrier
  // vivant ; sans date de connexion connue, rien ne se lit — le dirigeant qui
  // connecte un numéro avec des années de fils ne paie jamais l'historique à
  // contretemps.
  const declencheur = projection.conversation.messages.find(
    (m) => m.id === messageId,
  );
  if (
    !projection.connecteLe ||
    !declencheur ||
    estHistorique(declencheur.recuLe, projection.connecteLe)
  ) {
    return { issue: "historique", coutEur: 0 };
  }
  // Ce qui entoure la mention se laisse arriver. D'autres écrivent pendant
  // qu'on attend : c'est elle, pas le dernier message, qui porte le tri.
  await (args.attendre ?? dormir)(MESSAGERIE.attenteSalveMs);
  projection = await getTriageProjection(db, conversationId);
  if (!projection.orpheline) return { issue: "non-orpheline", coutEur: 0 };
  if (!projection.dernierEntrant)
    return { issue: "sans-message-entrant", coutEur: 0 };
  // L'écoute commence avec ce que le tri lit autour de la mention — pas deux
  // heures de conversation d'équipe.
  const autour = autourDeLaMention(projection.conversation.messages, messageId);
  const ancre = ancreDeLaSalve(autour, {
    id: messageId,
    recuLe: declencheur.recuLe,
  });

  try {
    // Pas de profil d'expéditeur : celui qui écrit n'est pas le groupe.
    const contexte = contexteTri({
      compte: projection.compte,
      conversation: {
        canal: projection.conversation.canal,
        groupe: true,
        messages: autour,
      },
      instant: { maintenant: new Date().toISOString() },
    });
    const { sortie, mesure } = await extract({
      sollicitation: "tri",
      schema: SortieTri,
      nomSchema: "verdict_de_tri",
      system: contexte.system,
      prompt: contexte.prompt,
      reasoning: NIVEAU_RETENU.extraction,
      cacheCle: accountId,
      prefixeStable: prefixeStable(contexte),
      lot,
    });
    await logAiSolicitation(db, { ...mesure, messageId, conversationId });
    const coutTri = mesure.cout.eur;

    await recordTriageVerdict(db, {
      conversationId,
      messageId,
      ...avisEnBase(sortie),
      source: "model",
      proposal: sortie,
    });

    const decision = deciderTri(sortie);
    if (decision.type === "avis-seul") {
      expireTenantData();
      return { issue: "avis-seul", detail: decision.motif, coutEur: coutTri };
    }
    if (decision.type === "ignorer") {
      // Une mention qui ne demande rien n'éteint pas un groupe : ignorer un
      // groupe se décide à sa découverte et aux lectures du jour (M29.3,
      // M29.5). L'avis est écrit, la conversation reste vivante.
      expireTenantData();
      return { issue: "avis-seul", detail: "rien-a-faire", coutEur: coutTri };
    }

    const applied = await applyTriageMatter(db, {
      conversationId,
      messageId,
      title: decision.type === "ouvrir" ? decision.titre : null,
      folderName: decision.domaine,
      proposedFolder: decision.domainePropose,
      existingSubjectReference:
        decision.type === "rattacher" ? decision.sujetExistant : null,
      priority: decision.priorite,
      anchorMessageId: ancre,
    });
    expireTenantData();
    if (applied.action === "attached") {
      // Le groupe rejoint un sujet qui l'attendait : la relecture lit ce qu'il
      // dit. Elle gère ses propres échecs ; le tri, lui, a réussi.
      const relecture = await relireSujet({
        accountId,
        subjectId: applied.subjectId,
        messageId,
        lot,
      });
      return {
        issue: "rattache",
        detail: applied.reference,
        relecture: relecture.issue,
        taches: relecture.taches,
        coutEur: coutTri + relecture.coutEur,
      };
    }
    // Le sujet vient d'être ouvert : le second appel le structure. Il gère ses
    // propres échecs ; le tri, lui, a réussi.
    const structuration = await structurerSujet({
      accountId,
      subjectId: applied.subjectId,
      messageId,
      lot,
    });
    // Un sujet est né du tri À RÉCEPTION : le téléphone le dit (M12.10). En
    // lot — la lecture à la connexion —, non : la fin de lecture résume. Le
    // titre est relu après la structuration, qui a pu le préciser ; un échec
    // d'envoi ne touche pas au tri, qui a réussi.
    if (!lot) {
      const ne = await db.subject.findFirst({
        where: { id: applied.subjectId },
        select: { id: true, title: true },
      });
      if (ne) {
        await notifierNouveauSujet(accountId, {
          id: ne.id,
          titre: ne.title,
        }).catch((e) => console.error("[push] nouveau sujet non notifié", e));
      }
    }
    return {
      issue: "ouvert",
      detail: applied.reference,
      structuration: structuration.issue,
      taches: structuration.taches,
      coutEur: coutTri + structuration.coutEur,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      "[ia] tri interrompu",
      { conversationId, messageId },
      message,
    );
    try {
      // Un appel qui a échoué a coûté ses jetons : consigné comme les autres
      // (tranche 8), avant l'échec lui-même, qui dit son motif.
      const echec = err instanceof EchecSollicitation ? err : null;
      if (echec?.mesure) {
        await logAiSolicitation(db, {
          ...echec.mesure,
          messageId,
          conversationId,
        });
      }
      await logTriageFailure(db, {
        conversationId,
        messageId,
        error: message,
        cause: echec?.motif ?? null,
      });
    } catch (e) {
      console.error("[ia] échec non journalisé", e);
    }
    expireTenantData();
    return {
      issue: "echec",
      detail: message,
      coutEur:
        err instanceof EchecSollicitation ? (err.mesure?.cout.eur ?? 0) : 0,
    };
  }
}
