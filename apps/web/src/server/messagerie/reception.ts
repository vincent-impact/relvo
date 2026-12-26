import {
  noterIdentites,
  noterReponseAuDirigeant,
  recevoirWhatsAppEntrant,
  recevoirWhatsAppSortant,
} from "@relvo/db";
import { after } from "next/server";
import { tenantDb } from "@/lib/tenant-db";
import {
  mentionDuDirigeant,
  reponseAuDirigeant,
} from "@/server/annuaire-messagerie";
import { expireTenantData } from "@/server/cached";
import { trierConversation } from "@/server/ia/pipeline/tri";
import { completerLesPiecesPortees, recevoirLesPieces } from "@/server/medias";
import { annuaireDeFils } from "./compte";
import type {
  CanalDeMessagerie,
  FournisseurMessagerie,
  MessageDeMessagerie,
} from "./types";

// CE QUI SUIT LA RÉCEPTION D'UN MESSAGE DE MESSAGERIE (M51.4) — le pendant de
// `server/courrier/reception.ts`. Le webhook d'un fournisseur ne fait que
// traduire sa matière en `MessageDeMessagerie` ; tout le reste est ici, écrit
// une fois : l'annuaire des identifiants, la mention, le rangement par la
// garde du domaine (`recevoir…`, jamais `ingest…`), la réponse citée, les
// pièces, et la lecture après la réponse.

/** Pourquoi un message n'est pas entré. */
export type MotifDeRefus =
  /** Un envoi du compte qui ne dit pas son fil, ou que Relvo avait déjà. */
  | "deja-la"
  /** La conversation est ignorée (M25.9). */
  | "ignoree"
  /** Plus de trente jours : il ne s'importe pas. */
  | "trop-ancien";

export type BilanDeMessagerie =
  | { issue: "laisse"; motif: MotifDeRefus; created?: false }
  | { issue: "envoye"; messageId: string }
  | {
      issue: "recu";
      messageId: string;
      created: boolean;
      /** Pièces stockées, et pièces gardées en référence. */
      stockees: number;
      references: number;
    };

export async function recevoirMessagerie(
  canal: CanalDeMessagerie,
  message: MessageDeMessagerie,
  fournisseur: FournisseurMessagerie,
): Promise<BilanDeMessagerie> {
  const { accountId, channelId } = canal;
  const db = tenantDb(accountId);

  // Un message ENVOYÉ par le compte relié : l'écho d'un envoi fait depuis
  // Relvo — déjà en base sous le même identifiant, l'idempotence l'arrête —,
  // ou une RÉPONSE ÉCRITE DEPUIS LE TÉLÉPHONE du dirigeant (M7 tranche 11), qui
  // entre comme un envoi, dans la même conversation, sans sujet, et SE LIT :
  // ce qu'il écrit est la moitié de l'échange, et peut l'engager sur une tâche.
  if (message.sens === "envoye") {
    // L'auteur d'un message envoyé par le compte, c'est le dirigeant : c'est
    // ainsi que l'annuaire apprend son identifiant (M29.1).
    await noterIdentites(db, channelId, message.auteur);
    if (!message.sortant) return { issue: "laisse", motif: "deja-la" };
    const envoi = await recevoirWhatsAppSortant(db, message.sortant);
    if (envoi.ecartee) return { issue: "laisse", motif: envoi.motif };
    const { message: range, created } = envoi;
    if (!created || !range) {
      return { issue: "laisse", motif: "deja-la", created: false };
    }
    expireTenantData();
    // Ce que le dirigeant envoie se lit comme ce qu'il reçoit (M34.5, M34.6) :
    // avec une personne, à la fin de la salve ; dans un groupe, à la fin de la
    // salve s'il porte un sujet en cours ou une tâche ouverte, sinon le matin
    // ou à la mi-journée.
    after(async () => {
      const resultat = await trierConversation({
        accountId,
        messageId: range.id,
      });
      console.info("[ia] lecture d'un envoi", {
        accountId,
        messageId: range.id,
        ...resultat,
      });
      await completerLesPiecesPortees({ accountId, budgetMs: 30_000 });
    });
    return { issue: "envoye", messageId: range.id };
  }

  // Rangement idempotent → Message rangé dans sa conversation (M6bis, clé du
  // fil en groupe), sans sujet : la lecture dira où il va. Anti-boucle : nos
  // envois ont déjà posé un Message sortant sous l'identifiant que le
  // fournisseur rend → leur écho retombe sur l'idempotence, aucun doublon.
  // L'annuaire de fils (M6bis.7) sert à nommer un groupe et à trancher son
  // type ; le domaine ne l'interroge qu'à la découverte d'un fil, ou tant
  // qu'un groupe s'appelle encore « Groupe WhatsApp » — jamais à chaque
  // message.
  // L'annuaire des identifiants (M29.1) se nourrit de chaque expéditeur ; et
  // le message sait, sans modèle, s'il mentionne le dirigeant (M29.2).
  const { entrant } = message;
  const chatId = entrant.externalThreadId ?? null;
  await noterIdentites(db, channelId, message.auteur);
  let mentionsSelf = await mentionDuDirigeant(db, {
    channelId,
    chatId,
    content: entrant.content ?? null,
  });
  const recu = await recevoirWhatsAppEntrant(
    db,
    { ...entrant, mentionsSelf },
    annuaireDeFils(fournisseur, canal),
  );
  // Conversation ignorée (M25.9) : rien n'est importé — ni le texte, ni les
  // médias, qu'on n'ira donc pas chercher. Le domaine a compté.
  if (recu.ecartee) return { issue: "laisse", motif: recu.motif };
  const { message: range, created } = recu;

  // Une RÉPONSE à un message du dirigeant vaut mention (M29.7) : dans un
  // groupe, citer son message c'est s'adresser à lui. Jugé après la réception
  // — un groupe ignoré n'est pas relu chez le fournisseur —, et avant la
  // lecture, qui le lit.
  if (created && range.isGroup && !mentionsSelf) {
    const cite = await reponseAuDirigeant(db, {
      channelId,
      chatId,
      messageExternalId: message.externalId,
      cite: message.cite,
    });
    if (cite !== null) {
      mentionsSelf = await noterReponseAuDirigeant(db, range.id, cite);
    }
  }

  // Médias (M25.3) : DÉCIDER AVANT DE TÉLÉCHARGER — seulement au premier
  // passage. Ce qu'un sujet porte se stocke ; le reste entre comme référence
  // (relue chez le fournisseur quand on l'ouvre, ou quand un sujet prend le
  // message), un autocollant ou un GIF comme simple trace.
  const pieces =
    created && message.aDesPieces
      ? await recevoirLesPieces(db, {
          accountId,
          messageId: range.id,
          subjectId: range.subjectId,
          pieces: await message.pieces(),
          lire: (pieceId) =>
            fournisseur.lireUnePiece(canal, {
              externalMessageId: message.externalId,
              externalThreadId: chatId,
              pieceId,
            }),
        })
      : null;

  if (created) expireTenantData();

  // LA LECTURE (M31.10, M34.4) : APRÈS la réponse HTTP, une fois par message
  // (`created`) — un message entre sans sujet, d'une personne comme d'un
  // groupe. Le pipeline décide seul du reste : un message daté d'avant la
  // connexion du numéro est de l'historique, la salve se laisse arriver et
  // seul son dernier message porte la lecture ; un groupe ne se lit aussitôt
  // que sur une mention, ou s'il porte un sujet en cours ou une tâche ouverte
  // — sinon il attend le matin ou la mi-journée. Rien n'échoue vers
  // l'appelant : un échec laisse les messages sans sujet, journalisé.
  if (created) {
    after(async () => {
      const resultat = await trierConversation({
        accountId,
        messageId: range.id,
      });
      console.info("[ia] lecture", {
        accountId,
        messageId: range.id,
        ...resultat,
      });
      // La lecture a pu donner un sujet à des messages gardés en référence : ce
      // qu'un sujet porte se complète (M25.5). Sans rien à compléter, une
      // requête et c'est tout.
      await completerLesPiecesPortees({ accountId, budgetMs: 30_000 });
    });
  }

  return {
    issue: "recu",
    messageId: range.id,
    created,
    stockees: pieces?.stockees ?? 0,
    references: pieces?.references ?? 0,
  };
}

/** Ce qu'un webhook répond d'un message qui n'est pas entré. */
const REFUS = {
  "deja-la": "own_message",
  ignoree: "conversation_ignored",
  "trop-ancien": "too_old",
} as const;

/**
 * Le corps de la réponse d'un webhook de messagerie, d'après ce que la
 * réception a fait du message — le même pour tout fournisseur.
 */
export function reponseDuWebhook(
  bilan: BilanDeMessagerie,
): Record<string, unknown> {
  if (bilan.issue === "laisse") {
    return {
      ok: true,
      ignored: REFUS[bilan.motif],
      ...(bilan.created === false ? { created: false } : {}),
    };
  }
  if (bilan.issue === "envoye") {
    return { ok: true, messageId: bilan.messageId, created: true, own: true };
  }
  return {
    ok: true,
    messageId: bilan.messageId,
    created: bilan.created,
    attachments: bilan.stockees,
    references: bilan.references || undefined,
  };
}
