import { UnipileClient } from "unipile-node-sdk";
import { type ChannelConfigStatus, DomainError } from "@relvo/db";
import { htmlDepuisTexte } from "@/server/courrier/corps";
import { statutDepuisSources } from "./status";
import type {
  UnipileChatAttendeeApi,
  UnipileChatMessageApi,
  UnipileMailApi,
  UnipileMessageApi,
} from "./types";

/**
 * Traduit une erreur du SDK Unipile en `DomainError` (provider-agnostique) pour
 * qu'elle remonte proprement en `ActionResult` → toast, JAMAIS en 500 silencieux
 * (le composer avalait la promesse rejetée : « rien ne se passe » au clic Envoyer).
 * Le SDK expose le corps HTTP sur `error.body` (`{ status, type, title }`). Un 401
 * `errors/invalid_credentials` = la boîte/le canal n'est plus authentifié.
 */
function toSendError(
  error: unknown,
  canal: "e-mail" | "WhatsApp",
): DomainError {
  const body = (error as { body?: { status?: number; type?: string } })?.body;
  const invalidCreds =
    body?.status === 401 || body?.type === "errors/invalid_credentials";
  console.error(`[unipile] échec d'envoi ${canal} :`, error);
  return invalidCreds
    ? new DomainError(
        "INVALID_STATE",
        `${canal === "WhatsApp" ? "WhatsApp" : "La boîte e-mail"} n'est plus ${canal === "WhatsApp" ? "relié" : "reliée"} à Relvo. À reconnecter depuis la page Messageries.`,
        // Marqueur pour que le domaine bascule le canal en « erreur » (la
        // pastille cesse d'afficher « Connecté » et le bouton Reconnecter sort).
        { details: { channelUnhealthy: true } },
      )
    : new DomainError(
        "INVALID_STATE",
        `L'envoi ${canal} a échoué. Réessaie dans un instant.`,
      );
}

/**
 * Traduit une erreur d'appel à l'API Unipile (hors envoi) en `DomainError`, pour
 * qu'un lien de connexion/reconnexion impossible remonte en toast plutôt qu'en
 * 500. Un 401 (`missing_credentials` / `invalid_credentials`) sur ces appels =
 * NOS identifiants Unipile (UNIPILE_API_KEY / UNIPILE_DSN) sont refusés, pas ceux
 * de la boîte de l'utilisateur.
 */
function toHostedAuthError(error: unknown): DomainError {
  const body = (error as { body?: { status?: number } })?.body;
  console.error("[unipile] échec de création du lien hosted auth :", error);
  return body?.status === 401
    ? new DomainError(
        "INVALID_STATE",
        "Connexion au fournisseur d'intégration refusée (identifiants Unipile). Vérifie UNIPILE_API_KEY / UNIPILE_DSN.",
      )
    : new DomainError(
        "INVALID_STATE",
        "Impossible de relier cette messagerie. Réessayez dans un instant.",
      );
}

// Client Unipile (M5) — s'appuie sur le SDK OFFICIEL `unipile-node-sdk` (v1).
// Les signatures viennent des types du package (source de vérité), pas d'une
// doc résumée. Namespaces utilisés : `account.*`, `email.*`, `webhook.*`.
//
// Lazy à dessein : on n'instancie qu'au premier appel, jamais à l'import
// (sinon `next build`, sans les vars runtime, casserait — même règle que
// `getStorage()`). Sans configuration, on dégrade proprement en journalisant
// (comme `lib/email.ts` sans clé Resend) pour développer les flux hors ligne.

type UnipileConfig = { dsn: string; apiKey: string };

let cachedConfig: UnipileConfig | null | undefined;
let cachedClient: UnipileClient | null | undefined;

function loadConfig(): UnipileConfig | null {
  if (cachedConfig !== undefined) return cachedConfig;
  const rawDsn = process.env.UNIPILE_DSN;
  const apiKey = process.env.UNIPILE_API_KEY;
  if (!rawDsn || !apiKey) {
    cachedConfig = null;
    return cachedConfig;
  }
  // Le dashboard Unipile affiche le DSN sans schéma (`apiXX.unipile.com:PORT`),
  // mais le SDK exige une URL complète → on préfixe `https://` si absent.
  const withScheme = /^https?:\/\//i.test(rawDsn)
    ? rawDsn
    : `https://${rawDsn}`;
  cachedConfig = { dsn: withScheme.replace(/\/+$/, ""), apiKey };
  return cachedConfig;
}

function getClient(): { client: UnipileClient; dsn: string } | null {
  const cfg = loadConfig();
  if (!cfg) return null;
  cachedClient ??= new UnipileClient(cfg.dsn, cfg.apiKey);
  return { client: cachedClient, dsn: cfg.dsn };
}

/** URL publique de l'app — cible des `notify_url` / redirections hosted auth.
 *
 * `UNIPILE_PUBLIC_URL` prime : en dev, Unipile ne peut pas joindre `localhost`,
 * on y met alors l'URL d'un tunnel (cloudflared/ngrok). En prod, cette variable
 * est absente et on retombe sur AUTH_URL / VERCEL_URL. */
export function appBaseUrl(): string {
  return (
    process.env.UNIPILE_PUBLIC_URL ??
    process.env.AUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ??
    "http://localhost:3000"
  );
}

type HostedAuthCommon = {
  channelId: string;
  notifyUrl: string;
  successRedirectUrl: string;
  failureRedirectUrl: string;
  expiresInMinutes?: number;
};

/**
 * Tronc commun des liens de « hosted auth » (email ET WhatsApp) : Unipile
 * héberge tout le parcours de connexion (OAuth/IMAP pour l'email, QR code pour
 * WhatsApp) ; on redirige l'utilisateur vers l'URL renvoyée. `name` porte NOTRE
 * identifiant (le channelId pré-créé), qui nous revient dans le webhook
 * `notify_url` pour relier le compte Unipile au bon Channel. `extra` porte les
 * options spécifiques au canal (ex. `sync_limit` pour l'email).
 *
 * Retourne `null` si Unipile n'est pas configuré (dev).
 */
async function createHostedAuthLink(
  input: HostedAuthCommon & {
    providers: string[];
    extra?: Record<string, unknown>;
  },
): Promise<string | null> {
  const ctx = getClient();
  if (!ctx) {
    console.warn(
      "[unipile] UNIPILE_DSN/UNIPILE_API_KEY absents — hosted auth indisponible (dev).",
    );
    return null;
  }
  const expiresOn = new Date(
    Date.now() + (input.expiresInMinutes ?? 60) * 60_000,
  ).toISOString();

  const hostedAuthInput = {
    type: "create",
    providers: input.providers,
    api_url: ctx.dsn,
    expiresOn,
    name: input.channelId,
    notify_url: input.notifyUrl,
    success_redirect_url: input.successRedirectUrl,
    failure_redirect_url: input.failureRedirectUrl,
    ...(input.extra ?? {}),
  };
  type HostedAuthArg = Parameters<
    typeof ctx.client.account.createHostedAuthLink
  >[0];
  try {
    const res = await ctx.client.account.createHostedAuthLink(
      hostedAuthInput as unknown as HostedAuthArg,
    );
    return res.url;
  } catch (error) {
    throw toHostedAuthError(error);
  }
}

/**
 * Les e-mails REÇUS d'un compte depuis une date, page par page (M7.19). La
 * liste est bornée à la boîte de réception : les envoyés, les brouillons, la
 * corbeille et le courrier indésirable ne sont pas du courrier à trier.
 */
export async function listInboxEmails(input: {
  accountId: string;
  after: Date;
  cursor?: string | null;
  limit?: number;
  /** Seulement les e-mails où figure cette adresse (expéditeur ou destinataire). */
  avec?: string | null;
}): Promise<{ items: UnipileMailApi[]; cursor: string | null }> {
  const ctx = getClient();
  if (!ctx) return { items: [], cursor: null };
  const res = await ctx.client.email.getAll({
    account_id: input.accountId,
    role: "inbox",
    after: input.after.toISOString(),
    limit: input.limit ?? 50,
    ...(input.cursor ? { cursor: input.cursor } : {}),
    ...(input.avec?.trim() ? { any_email: input.avec.trim() } : {}),
  });
  const items = ((res as { items?: unknown[] }).items ??
    []) as UnipileMailApi[];
  const cursor = (res as { cursor?: string | null }).cursor ?? null;
  return { items, cursor };
}

/** Un e-mail entier — le corps, les pièces jointes — quand la liste n'en portait que l'en-tête. */
export async function getEmail(
  emailId: string,
): Promise<UnipileMailApi | null> {
  const ctx = getClient();
  if (!ctx) return null;
  const res = await ctx.client.email.getOne(emailId);
  return res as unknown as UnipileMailApi;
}

/**
 * Lien de « hosted auth » WhatsApp (M6.3, M46.7) : Unipile héberge la page où
 * le dirigeant donne son numéro et reçoit un CODE à saisir dans WhatsApp, et
 * `notify_url` nous renvoie l'account_id — même finalisation que l'email
 * (`handleHostedAuthNotify`). Pas de `sync_limit` (option mail uniquement).
 *
 * LE CODE SEUL, jamais le QR code : Relvo s'ouvre sur le téléphone qui porte
 * WhatsApp, et on ne scanne pas son propre écran. `disabled_options` retire
 * une méthode de la page hébergée ; `qrcode_auth` et `pairing_code_auth` n'y
 * valent que pour WhatsApp (référence de `POST /api/v1/hosted/accounts/link`).
 */
export async function createWhatsAppHostedAuthLink(
  input: HostedAuthCommon,
): Promise<string | null> {
  return createHostedAuthLink({
    ...input,
    providers: ["WHATSAPP"],
    extra: { disabled_options: [...METHODES_WHATSAPP_RETIREES] },
  });
}

/** Les méthodes que la page de l'agrégateur ne propose pas pour WhatsApp. */
export const METHODES_WHATSAPP_RETIREES = ["qrcode_auth"] as const;

/**
 * Lien de « hosted auth » en mode RECONNEXION (M6quater) : ré-authentifie le
 * MÊME compte Unipile (`reconnect_account = externalAccountId`) au lieu d'en
 * créer un nouveau — le compte, donc TOUTES les données rattachées (messages,
 * conversations), sont conservés. Pas de `providers` (le schéma reconnect les
 * infère du compte existant) ni de `sync_limit`. La finalisation repasse par le
 * MÊME `notify_url` que la connexion initiale (`name` = channelId).
 *
 * C'est la seule sortie propre quand un canal tombe en « erreur » (identifiants
 * expirés / révoqués) : sans lui, l'utilisateur devait supprimer le canal (et
 * perdre ses messages) pour en reconnecter un neuf.
 */
export async function createReconnectHostedAuthLink(input: {
  channelId: string;
  /** Compte Unipile à ré-authentifier (ChannelConfig.externalAccountId). */
  accountId: string;
  notifyUrl: string;
  successRedirectUrl: string;
  failureRedirectUrl: string;
  expiresInMinutes?: number;
}): Promise<string | null> {
  const ctx = getClient();
  if (!ctx) {
    console.warn(
      "[unipile] UNIPILE_DSN/UNIPILE_API_KEY absents — reconnexion indisponible (dev).",
    );
    return null;
  }
  const expiresOn = new Date(
    Date.now() + (input.expiresInMinutes ?? 60) * 60_000,
  ).toISOString();
  const hostedAuthInput = {
    type: "reconnect",
    reconnect_account: input.accountId,
    api_url: ctx.dsn,
    expiresOn,
    name: input.channelId,
    notify_url: input.notifyUrl,
    success_redirect_url: input.successRedirectUrl,
    failure_redirect_url: input.failureRedirectUrl,
  };
  type HostedAuthArg = Parameters<
    typeof ctx.client.account.createHostedAuthLink
  >[0];
  try {
    const res = await ctx.client.account.createHostedAuthLink(
      hostedAuthInput as unknown as HostedAuthArg,
    );
    return res.url;
  } catch (error) {
    throw toHostedAuthError(error);
  }
}

/**
 * Envoie un email DEPUIS la vraie adresse de l'utilisateur (M5.6). Le compte est
 * désigné par son `account_id` Unipile (stocké dans ChannelConfig).
 * Retourne le `tracking_id` Unipile (référence externe du message envoyé).
 */
export async function sendEmail(input: {
  accountId: string;
  to: { identifier: string; display_name?: string }[];
  subject: string;
  body: string;
}): Promise<{ emailId: string | null }> {
  const ctx = getClient();
  if (!ctx) {
    console.warn(
      `[unipile] non configuré — email non envoyé à ${input.to.map((t) => t.identifier).join(", ")} : « ${input.subject} »`,
    );
    return { emailId: null };
  }
  try {
    const res = await ctx.client.email.send({
      account_id: input.accountId,
      to: input.to,
      subject: input.subject,
      body: htmlDepuisTexte(input.body),
    });
    return { emailId: res.tracking_id ?? null };
  } catch (error) {
    throw toSendError(error, "e-mail");
  }
}

/**
 * Récupère les octets d'une pièce jointe (M5.4) pour la pousser dans R2. Le SDK
 * renvoie un `Blob` ; R2 reste notre source de vérité, Unipile n'est qu'un
 * transport.
 */
export async function fetchAttachment(input: {
  accountId: string;
  emailId: string;
  attachmentId: string;
}): Promise<{ bytes: Uint8Array; contentType: string | null }> {
  const ctx = getClient();
  if (!ctx)
    throw new Error("[unipile] non configuré — fetchAttachment impossible.");
  const blob = await ctx.client.email.getEmailAttachment({
    email_id: input.emailId,
    attachment_id: input.attachmentId,
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { bytes, contentType: blob.type || null };
}

/**
 * Envoie un message WhatsApp DANS un fil existant (M6.5). Le `chatId` (chat_id
 * Unipile, stocké dans `Message.externalThreadId`) désigne à la fois le compte et
 * le destinataire — pas d'`account_id` à passer. Retourne le `message_id` du
 * message envoyé (référence externe, réutilisée pour l'anti-loop).
 */
export async function sendWhatsAppMessage(input: {
  chatId: string;
  text: string;
}): Promise<{ messageId: string | null }> {
  const ctx = getClient();
  if (!ctx) {
    console.warn(
      `[unipile] non configuré — message WhatsApp non envoyé (chat ${input.chatId}).`,
    );
    return { messageId: null };
  }
  try {
    const res = await ctx.client.messaging.sendMessage({
      chat_id: input.chatId,
      text: input.text,
    });
    return { messageId: res.message_id ?? null };
  } catch (error) {
    throw toSendError(error, "WhatsApp");
  }
}

/**
 * Identité d'un fil WhatsApp (M6bis.7) — le seul endroit où l'on apprend le
 * **nom d'un groupe** et son **type** de façon fiable.
 *
 * Pourquoi ne pas se contenter du webhook : son `is_group` n'a jamais été
 * confirmé contre un vrai payload, alors que `Chat.type` est un discriminant
 * explicite de l'API (`SINGLE` = 0, `GROUP` = 1, `CHANNEL` = 2). Et le nom du
 * groupe, lui, n'est **pas** dans le webhook du tout : sans cet appel, tous les
 * groupes s'appellent « Groupe WhatsApp ».
 *
 * ⚠️ Appelé UNE fois, à la CRÉATION de la conversation — pas à chaque message :
 * ce serait un aller-retour réseau par message reçu, dans un webhook.
 *
 * Best-effort : `null` si non configuré ou si l'appel échoue. Ne jamais faire
 * échouer une ingestion parce qu'on n'a pas su lire un nom de groupe — le
 * message compte, son étiquette non.
 */
export async function getChatIdentity(chatId: string): Promise<{
  name: string | null;
  isGroup: boolean;
} | null> {
  const ctx = getClient();
  if (!ctx) return null;
  try {
    // Signature réelle du SDK 1.9.3 : `getChat(chatId: string)` — un identifiant
    // nu, PAS l'objet `{ chat_id }` des autres méthodes messaging. Vérifié dans
    // les `.d.ts` du paquet, pas supposé par analogie.
    const chat = await ctx.client.messaging.getChat(chatId);
    // `type` : 0 = SINGLE, 1 = GROUP, 2 = CHANNEL. Un CHANNEL (diffusion) se
    // comporte comme un groupe de notre point de vue : on ne s'adresse pas à un
    // membre en particulier.
    const isGroup = chat.type === 1 || chat.type === 2;
    return { name: chat.name?.trim() || null, isGroup };
  } catch (err) {
    console.warn(`[unipile] getChat(${chatId}) a échoué :`, err);
    return null;
  }
}

/**
 * Les messages d'un fil de messagerie depuis une date, DU PLUS RÉCENT AU PLUS
 * ANCIEN (l'ordre de l'agrégateur), page par page — pour relire ce qu'une
 * conversation n'a pas importé pendant qu'elle était ignorée (M25.10). Formes
 * confirmées contre l'API réelle : `id` est l'identifiant que le webhook donne
 * en `message_id` ; `sender_id` est l'identifiant interne de WhatsApp
 * (`…@lid`), pas un numéro ; `is_event` marque une réaction ou un événement de
 * groupe, qui n'est pas un message.
 */
export async function listChatMessages(input: {
  chatId: string;
  after: Date;
  cursor?: string | null;
  limit?: number;
}): Promise<{ items: UnipileChatMessageApi[]; cursor: string | null }> {
  const ctx = getClient();
  if (!ctx) throw new Error("[unipile] non configuré — lecture impossible.");
  const res = await ctx.client.messaging.getAllMessagesFromChat({
    chat_id: input.chatId,
    after: input.after.toISOString(),
    limit: input.limit ?? 100,
    ...(input.cursor ? { cursor: input.cursor } : {}),
  });
  const items = ((res as { items?: unknown[] }).items ??
    []) as UnipileChatMessageApi[];
  const cursor = (res as { cursor?: string | null }).cursor ?? null;
  return { items, cursor };
}

/** Un identifiant de l'agrégateur, et celui de WhatsApp qu'il rend à côté. */
export type IdentifiantsWhatsApp = { id: string; provider_id: string | null };

/** Au-delà, on s'arrête : un compte n'a pas autant de fils ni de messages récents. */
const PAGES_MAX_DE_LISTE = 40;

/**
 * TOUS les fils d'un compte de messagerie, avec l'identifiant WhatsApp de
 * chacun (`provider_id` : `…@g.us` pour un groupe) — pour un compte qui passe
 * au serveur de l'organisation (M51.15). Lève si l'agrégateur ne répond pas :
 * un passage ne se fait pas sur une liste incomplète.
 */
export async function listAccountChats(
  accountId: string,
): Promise<IdentifiantsWhatsApp[]> {
  const ctx = getClient();
  if (!ctx) throw new Error("[unipile] non configuré — lecture impossible.");
  const fils: IdentifiantsWhatsApp[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < PAGES_MAX_DE_LISTE; page += 1) {
    const res = (await ctx.client.messaging.getAllChats({
      account_id: accountId,
      limit: 250,
      ...(cursor ? { cursor } : {}),
    })) as { items?: IdentifiantsWhatsApp[]; cursor?: string | null };
    fils.push(...(res.items ?? []));
    cursor = res.cursor ?? null;
    if (!cursor) return fils;
  }
  throw new Error("[unipile] la liste des fils ne finit pas.");
}

/**
 * Les messages d'un compte depuis une date, tous fils confondus, avec
 * l'identifiant WhatsApp de chacun — pour un compte qui passe (M51.15). Lève
 * si l'agrégateur ne répond pas.
 */
export async function listAccountMessages(input: {
  accountId: string;
  after: Date;
}): Promise<IdentifiantsWhatsApp[]> {
  const ctx = getClient();
  if (!ctx) throw new Error("[unipile] non configuré — lecture impossible.");
  const messages: IdentifiantsWhatsApp[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < PAGES_MAX_DE_LISTE; page += 1) {
    const res = (await ctx.client.messaging.getAllMessages({
      account_id: input.accountId,
      after: input.after.toISOString(),
      limit: 250,
      ...(cursor ? { cursor } : {}),
    })) as { items?: IdentifiantsWhatsApp[]; cursor?: string | null };
    messages.push(...(res.items ?? []));
    cursor = res.cursor ?? null;
    if (!cursor) return messages;
  }
  throw new Error("[unipile] la liste des messages ne finit pas.");
}

/**
 * Les participants d'un fil : pour chacun l'identifiant interne de WhatsApp,
 * son numéro et son nom. C'est ce qui traduit le `sender_id` d'un message relu
 * en un expéditeur lisible — le webhook, lui, porte déjà les deux.
 */
export async function listChatAttendees(
  chatId: string,
): Promise<UnipileChatAttendeeApi[]> {
  const ctx = getClient();
  if (!ctx) throw new Error("[unipile] non configuré — lecture impossible.");
  const res = await ctx.client.messaging.getAllAttendeesFromChat(chatId);
  return ((res as { items?: unknown[] }).items ??
    []) as UnipileChatAttendeeApi[];
}

/**
 * Un message relu à l'unité — pour ce qu'il DIT de ses pièces (type, poids,
 * autocollant, GIF, vocal) et pour la vignette que le réseau y joint, sans en
 * télécharger aucune (M25.3). `null` quand l'agrégateur n'est pas configuré
 * ou ne connaît pas le message : l'appelant décide alors sur ce que le
 * webhook portait.
 */
export async function getChatMessage(
  messageId: string,
): Promise<UnipileMessageApi | null> {
  const ctx = getClient();
  if (!ctx) return null;
  try {
    return (await ctx.client.messaging.getMessage(
      messageId,
    )) as unknown as UnipileMessageApi;
  } catch (error) {
    if (estIntrouvable(error)) return null;
    throw error;
  }
}

/** L'agrégateur répond qu'il n'a pas, ou plus, ce qu'on lui demande. */
export function estIntrouvable(error: unknown): boolean {
  const body = (error as { body?: { status?: number; type?: string } })?.body;
  return body?.status === 404 || body?.type === "errors/resource_not_found";
}

/**
 * Récupère les octets d'un média de message (M6.6) pour le pousser dans R2.
 * Calque `fetchAttachment` (email) sur le namespace messaging. R2 reste la source
 * de vérité, Unipile n'est qu'un transport.
 */
export async function fetchMessageAttachment(input: {
  messageId: string;
  attachmentId: string;
}): Promise<{ bytes: Uint8Array; contentType: string | null }> {
  const ctx = getClient();
  if (!ctx)
    throw new Error(
      "[unipile] non configuré — fetchMessageAttachment impossible.",
    );
  const blob = await ctx.client.messaging.getMessageAttachment({
    message_id: input.messageId,
    attachment_id: input.attachmentId,
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return { bytes, contentType: blob.type || null };
}

/**
 * Détails d'un compte connecté — sert à récupérer l'identité réelle après la
 * connexion (le webhook `notify` ne porte que l'`account_id`). `identifier` =
 * ce qu'on affiche dans l'UI Canaux : l'adresse email (mail) ou le **numéro**
 * (WhatsApp). Best-effort : `null` si non configuré ou introuvable.
 *
 * Formes confirmées contre l'API réelle (leçon M5 « lire le vrai payload ») :
 *   - mail   : `connection_params.mail.username` / `.imap_user`
 *   - WhatsApp : `connection_params.im.phone_number` (+ `name` = le numéro)
 */
export async function getAccount(accountId: string): Promise<{
  name: string | null;
  email: string | null;
  identifier: string | null;
  /** L'état du compte d'après ses sources — `null` si Unipile ne le dit pas. */
  status: ChannelConfigStatus | null;
} | null> {
  const ctx = getClient();
  if (!ctx) return null;
  try {
    // La réponse est une union typée par provider ; l'identité vit à différents
    // endroits selon le canal. On lit de façon défensive.
    const acc = (await ctx.client.account.getOne(accountId)) as unknown as {
      name?: string;
      sources?: { status?: string | null }[];
      connection_params?: {
        mail?: { username?: string; imap_user?: string };
        im?: { phone_number?: string };
      };
    };
    const email =
      acc.connection_params?.mail?.username ??
      acc.connection_params?.mail?.imap_user ??
      (acc.name?.includes("@") ? acc.name : null) ??
      null;
    // Numéro WhatsApp (messagerie) — normalisé `+` si Unipile le donne sans.
    const rawPhone = acc.connection_params?.im?.phone_number ?? null;
    const phone = rawPhone
      ? rawPhone.startsWith("+")
        ? rawPhone
        : `+${rawPhone}`
      : null;
    return {
      name: acc.name ?? null,
      email,
      identifier: email ?? phone ?? acc.name ?? null,
      status: statutDepuisSources(acc.sources),
    };
  } catch {
    return null;
  }
}

/**
 * Supprime le compte connecté chez Unipile (quand l'utilisateur supprime le
 * canal côté Relvo) : stoppe l'ingestion des webhooks et la facturation par
 * compte. Best-effort : on ne fait pas échouer la suppression du canal Relvo si
 * l'appel Unipile rate (le canal a déjà disparu de notre base).
 */
export async function deleteUnipileAccount(
  accountId: string,
): Promise<boolean> {
  const ctx = getClient();
  if (!ctx) return false;
  try {
    await ctx.client.account.delete(accountId);
    return true;
  } catch (err) {
    // Déjà absent chez l'agrégateur — une suppression précédente a fait cette
    // part et pas la suite — : c'est fait, pas un échec à finir à la main.
    const status = (err as { body?: { status?: unknown } })?.body?.status;
    if (status === 404) {
      console.info("[unipile] compte déjà absent", accountId);
      return true;
    }
    console.error("[unipile] suppression du compte échouée", accountId, err);
    return false;
  }
}
