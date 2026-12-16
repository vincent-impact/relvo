import "server-only";
import { ConversationType, tenantDb } from "@relvo/db";
import { lireConversation, type IssueLecture } from "./lecture";
import {
  lireGroupeALaReception,
  type IssueLectureGroupe,
} from "./lecture-groupe";

// CE QUI SUIT L'ARRIVÉE D'UN MESSAGE — d'après ce qu'est sa conversation
// (05 §1.2). Déclenché APRÈS la réponse HTTP du webhook, une fois par message.
// Il n'y a qu'une lecture, en cinq questions ; ce fichier ne fait que lui
// passer la main, et dit son issue dans des mots communs à ceux qui
// l'appellent — la réception, la reprise d'une conversation, la lecture du
// courrier à la connexion.
//
//   · HORS GROUPE — un e-mail, un tête-à-tête de messagerie : `./lecture`
//     (M31.10), à la fin de la salve.
//   · UN GROUPE de messagerie : `./lecture-groupe` (M34.4), à son rythme —
//     aussitôt sur une mention, à la salve s'il porte un sujet en cours ou une
//     tâche ouverte, sinon le matin et à la mi-journée.
//
// UN ÉCHEC LAISSE LES MESSAGES SANS SUJET, il n'invente rien (M7.15) : le
// message est déjà rangé et lisible, et l'échec est journalisé par la lecture.

export type IssueTri =
  | "desactive"
  | "inference-indisponible"
  | "deja-traite"
  | "canal-non-couvert"
  | "non-orpheline"
  | "historique"
  | "salve-en-cours"
  | "bruit-deterministe"
  | "avis-seul"
  | "ouvert"
  | "rattache"
  | "echec";

export type ResultatTri = {
  issue: IssueTri;
  detail?: string;
  /** Tâches créées par la lecture. */
  taches?: number;
  /** Ce que la lecture a coûté, en euros — le rattrapage compte (M7.19). */
  coutEur: number;
};

/** Ce qu'une lecture a donné, dit dans les mots communs. */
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

/** Ce que la lecture d'un groupe a donné, dans les mêmes mots. */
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
  /**
   * Le message — reçu ou envoyé — qui déclenche la lecture. Il fait foi sur
   * la conversation où il est.
   */
  messageId: string;
  /** En-têtes de l'e-mail, clés en minuscules, si le transport les fournit. */
  entetes?: Record<string, string>;
  /** En LOT (rattrapage, M7.19) : niveau de service « flex », moitié prix, latence libre. */
  lot?: boolean;
  /** L'attente de la salve, remplaçable par un test ; par défaut, celle de la configuration. */
  attendre?: (ms: number) => Promise<void>;
}): Promise<ResultatTri> {
  const { accountId, messageId } = args;
  const lot = args.lot ?? false;
  const message = await tenantDb(accountId).message.findFirst({
    where: { id: messageId },
    select: { conversationId: true, conversation: { select: { type: true } } },
  });
  if (!message) return { issue: "canal-non-couvert", coutEur: 0 };
  const conversationId = message.conversationId;

  if (message.conversation.type === ConversationType.whatsapp_group) {
    // En lot (le rattrapage), rien ne presse : la lecture du matin le prendra.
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
