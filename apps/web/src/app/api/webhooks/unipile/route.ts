import { honorerLesNotes, requestChannelCatchup } from "@relvo/db";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { type Boite, recevoirCourrier } from "@/server/courrier";
import { lancerTranche } from "@/server/ia/pipeline/rattrapage";
import { fenetreDeRattrapage } from "@/server/ia/pipeline/rattrapage-regles";
import { recevoirMessagerie } from "@/server/messagerie";
import { courrierDepuisUnipile } from "@/server/unipile/courrier";
import { fournisseurUnipile } from "@/server/unipile/fournisseur";
import {
  messageDepuisUnipile,
  messagerieUnipile,
} from "@/server/unipile/messagerie";
import {
  UNIPILE_AUTH_HEADER,
  verifyWebhookAuth,
} from "@/server/unipile/signature";
import {
  getAccount,
  type UnipileAccountStatusWebhook,
  type UnipileHostedAuthNotify,
  type UnipileMailWebhook,
  type UnipileMessagingWebhook,
  isHostedAuthNotify,
  isMailWebhook,
  isMessagingWebhook,
  statutDepuisUnipile,
} from "@/server/unipile";
import { setChannelConfigStatus } from "@relvo/db";

// Webhook unique du fournisseur d'intégration Unipile (M5.2/M5.3/M5.4/M5.8).
//
// Point d'entrée NON authentifié par cookie : Unipile s'authentifie via le
// header secret `Unipile-Auth`. On résout ensuite le tenant depuis le compte
// Unipile (ChannelConfig.externalAccountId), avec un accès Prisma HORS tenant —
// même schéma que le cron M4.6.

export const dynamic = "force-dynamic";
// La lecture d'un fil WhatsApp direct attend la fin de la salve après la réponse
// (M7 tranche 11, `recevoirMessagerie`) : le budget de la fonction le couvre
// — l'attente de la salve (`MESSAGERIE.attenteSalveMs`) plus la même marge
// qu'avant son allongement.
export const maxDuration = 150;

// Défense en profondeur : une route qui touche de la donnée tenant ne doit
// jamais être mise en cache CDN (clé = méthode+URL, identique pour tous).
const NO_STORE = {
  "Cache-Control": "private, no-store",
  "Vercel-CDN-Cache-Control": "no-store",
} as const;

/** Ce que le webhook répond d'un message qui n'est pas entré. */
const IGNORE = {
  "deja-la": "own_message",
  ignoree: "conversation_ignored",
  "trop-ancien": "too_old",
} as const;

function ok(body: Record<string, unknown> = { ok: true }) {
  return NextResponse.json(body, { headers: NO_STORE });
}

export async function POST(request: Request) {
  // Webhooks managés → header `Unipile-Auth` ; callback notify_url → `?secret=`.
  const queryToken = new URL(request.url).searchParams.get("secret");
  if (
    !verifyWebhookAuth(request.headers.get(UNIPILE_AUTH_HEADER), queryToken)
  ) {
    return NextResponse.json(
      { error: "Non autorisé." },
      { status: 401, headers: NO_STORE },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corps JSON invalide." },
      { status: 400, headers: NO_STORE },
    );
  }

  // 1) Fin de hosted auth : relier le compte Unipile fraîchement connecté au
  //    Channel pré-créé (`name` = notre channelId).
  if (isHostedAuthNotify(payload)) {
    return handleHostedAuthNotify(payload);
  }

  // 2) Courrier : reçu, envoyé depuis un client de messagerie, brouillon…
  if (isMailWebhook(payload)) return handleMail(payload);

  // 3) Messagerie (WhatsApp) entrante.
  if (isMessagingWebhook(payload)) {
    if (payload.event === "message_received") {
      return handleMessageReceived(payload);
    }
    // `message_read` / `message_reaction` : rien à faire en V1.
    return ok({ ok: true, ignored: payload.event });
  }

  // 4) Changement d'état d'un compte connecté (déconnexion, reauth requise).
  //    Unipile l'enveloppe sous `AccountStatus` ; on accepte aussi la forme nue.
  const accountStatus = unwrapAccountStatus(payload);
  if (accountStatus) return handleAccountStatus(accountStatus);

  return ok({ ok: true, ignored: "unknown_event" });
}

async function handleHostedAuthNotify(notify: UnipileHostedAuthNotify) {
  const channelId = notify.name;
  // Lookup hors tenant : le channelId (uuid) est globalement unique.
  const channel = await prisma.channel.findUnique({
    where: { id: channelId },
    select: { id: true, accountId: true, type: true },
  });
  if (!channel) return ok({ ok: true, ignored: "unknown_channel" });

  // On relie le compte Unipile et on marque le canal connecté. Écriture infra
  // scopée par channelId (unique) — pas de fuite tenant possible.
  await prisma.channelConfig.updateMany({
    where: { channelId },
    data: {
      externalAccountId: notify.account_id,
      status: "connected",
      lastSyncAt: new Date(),
    },
  });

  // Récupère l'identité réelle (le webhook ne la porte pas) pour l'afficher :
  // adresse email pour une boîte mail, numéro pour WhatsApp.
  const account = await getAccount(notify.account_id);
  const identifier = account?.identifier ?? null;
  if (identifier) {
    await prisma.channel.updateMany({
      where: { id: channelId },
      data: { identifier, name: identifier },
    });
  }

  // Une activité avait noté cette messagerie en se créant (M46.4) — un numéro
  // WhatsApp, une adresse : reliée, elle la sert. Un échec ne défait pas la
  // connexion, qui se règle depuis la fiche de l'activité.
  try {
    await honorerLesNotes(tenantDb(channel.accountId), channelId);
  } catch (err) {
    console.error("[unipile] notes non honorées", { channelId }, err);
  }

  // Le rattrapage du courrier récent (M7.19) : demandé à la connexion d'un
  // canal e-mail, et la PREMIÈRE TRANCHE part aussitôt — la route de tranche
  // répond 202 et travaille après sa réponse. Idempotent côté domaine — une
  // reconnexion ne redemande rien tant qu'un rattrapage est ouvert ; si le
  // lancement échoue, une page ou le filet relancera la ligne.
  if (channel.type === "email") {
    try {
      const db = tenantDb(channel.accountId);
      const catchup = await requestChannelCatchup(db, {
        channelId,
        since: fenetreDeRattrapage(),
      });
      await lancerTranche(catchup.id);
    } catch (err) {
      console.error("[unipile] rattrapage non lancé", { channelId }, err);
    }
  }

  return ok({ ok: true, channelId, status: "connected", identifier });
}

function unwrapAccountStatus(
  payload: unknown,
): UnipileAccountStatusWebhook | null {
  if (typeof payload !== "object" || payload === null) return null;
  const inner =
    (payload as { AccountStatus?: unknown }).AccountStatus ?? payload;
  if (typeof inner !== "object" || inner === null) return null;
  return typeof (inner as UnipileAccountStatusWebhook).account_id === "string"
    ? (inner as UnipileAccountStatusWebhook)
    : null;
}

async function handleAccountStatus(evt: UnipileAccountStatusWebhook) {
  const config = await prisma.channelConfig.findUnique({
    where: { externalAccountId: evt.account_id },
    select: { accountId: true, channelId: true },
  });
  if (!config) return ok({ ok: true, ignored: "unknown_account" });

  // Unipile ne type pas fortement ce payload : le libellé d'état peut arriver
  // sous `status` ou `message`. La traduction est la table partagée avec la
  // fiche d'une activité (`statutDepuisUnipile`) ; un libellé inconnu ne change RIEN —
  // un statut deviné est pire qu'un statut inchangé (PITFALLS #53).
  const status = statutDepuisUnipile(evt.status ?? evt.message);
  if (!status) {
    console.warn("[unipile] état de compte inconnu", {
      accountId: evt.account_id,
      status: evt.status,
      message: evt.message,
    });
    return ok({ ok: true, ignored: "unknown_status" });
  }
  await setChannelConfigStatus(
    tenantDb(config.accountId),
    config.channelId,
    status,
    new Date(),
  );
  return ok({ ok: true, status });
}

/**
 * Le COURRIER de l'agrégateur : résolu au tenant par le compte Unipile, traduit
 * dans la forme pivot de la frontière (`courrierDepuisUnipile` : sa nature
 * d'après `role` et `folders`, #69), puis confié à ce qui suit la réception —
 * le même code que pour tout fournisseur (`recevoirCourrier`, M24.1) :
 * rangement, pièces jointes, historique laissé à la tranche, lecture après la
 * réponse. `mail_moved` ne porte rien.
 */
async function handleMail(mail: UnipileMailWebhook) {
  if (mail.event === "mail_moved") return ok({ ok: true, ignored: mail.event });
  const config = await prisma.channelConfig.findUnique({
    where: { externalAccountId: mail.account_id },
    select: {
      accountId: true,
      channelId: true,
      channel: {
        select: { identifier: true, account: { select: { email: true } } },
      },
    },
  });
  if (!config) return ok({ ok: true, ignored: "unknown_account" });

  const boite: Boite = {
    accountId: config.accountId,
    channelId: config.channelId,
    externalAccountId: mail.account_id,
    nosAdresses: [config.channel.identifier, config.channel.account?.email],
  };
  const courrier = courrierDepuisUnipile(mail, boite);
  const bilan = await recevoirCourrier(boite, courrier, fournisseurUnipile);
  if (bilan.ignore === "brouillon" || bilan.ignore === "ecarte") {
    return ok({ ok: true, ignored: bilan.ignore, role: mail.role ?? null });
  }
  if (bilan.ignore) {
    return ok({ ok: true, ignored: "own_message", created: false });
  }
  return ok({
    ok: true,
    messageId: bilan.messageId,
    created: bilan.created,
    historique: bilan.historique || undefined,
    own: courrier.nature === "envoye" || undefined,
    attachments: bilan.piecesStockees,
  });
}

async function handleMessageReceived(evt: UnipileMessagingWebhook) {
  // Données minimales requises pour le rangement idempotent.
  const { account_id, message_id } = evt;
  if (!account_id || !message_id) {
    return ok({ ok: true, ignored: "incomplete_message" });
  }

  // Résolution du tenant depuis le compte Unipile.
  const config = await prisma.channelConfig.findUnique({
    where: { externalAccountId: account_id },
    select: { accountId: true, channelId: true, provider: true },
  });
  if (!config) return ok({ ok: true, ignored: "unknown_account" });

  // L'agrégateur ne fait que TRADUIRE sa matière (`messageDepuisUnipile`) ;
  // ce qui suit la réception — l'annuaire, la mention, `recevoirWhatsAppEntrant`
  // et `recevoirWhatsAppSortant`, la réponse citée, les pièces, la lecture —
  // est le même code pour tout fournisseur (`recevoirMessagerie`, M51.4).
  const canal = {
    accountId: config.accountId,
    channelId: config.channelId,
    provider: config.provider,
    externalAccountId: account_id,
  };
  const bilan = await recevoirMessagerie(
    canal,
    messageDepuisUnipile({ ...evt, message_id }, canal),
    messagerieUnipile,
  );
  if (bilan.issue === "laisse") {
    return ok({
      ok: true,
      ignored: IGNORE[bilan.motif],
      ...(bilan.created === false ? { created: false } : {}),
    });
  }
  if (bilan.issue === "envoye") {
    return ok({
      ok: true,
      messageId: bilan.messageId,
      created: true,
      own: true,
    });
  }
  return ok({
    ok: true,
    messageId: bilan.messageId,
    created: bilan.created,
    attachments: bilan.stockees,
    references: bilan.references || undefined,
  });
}
