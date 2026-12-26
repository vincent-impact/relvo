// LE CLIENT DU SERVEUR WHATSAPP (M51.5) — WAHA, hébergé par l'organisation.
// Une API HTTP gardée par une clé ; aucune bibliothèque tierce : `fetch`, et
// CHAQUE appel sous une limite de temps. Le serveur peut faire attendre près
// d'une minute une pièce que WhatsApp ne sert plus : sans limite, c'est
// l'écran du dirigeant qui attend.
//
// Lazy à dessein, comme le client de l'agrégateur : rien n'est lu de
// l'environnement à l'import. Sans réglage, `wahaConfigure()` dit non et les
// appels lèvent — l'appelant décide.

/** La limite par défaut d'un appel : l'API répond en moins d'une seconde. */
export const DELAI_WAHA_MS = 10_000;

/** L'échec d'un appel au serveur, avec ce qu'il a répondu. */
export class EchecWaha extends Error {
  constructor(
    message: string,
    /** Le statut HTTP ; `null` quand le serveur n'a pas répondu (panne, délai). */
    readonly status: number | null,
  ) {
    super(message);
    this.name = "EchecWaha";
  }
}

type Config = { url: string; cle: string };

function config(): Config | null {
  const url = process.env.WAHA_URL?.trim().replace(/\/+$/, "");
  const cle = process.env.WAHA_API_KEY?.trim();
  return url && cle ? { url, cle } : null;
}

/** Le serveur est-il réglé ? Faux en développement hors ligne. */
export function wahaConfigure(): boolean {
  return config() !== null;
}

/**
 * Un appel à l'API. Rend le corps JSON (`null` s'il est vide), lève
 * `EchecWaha` sur un statut d'erreur, une panne ou le délai dépassé. Le chemin
 * est donné par morceaux : chacun est encodé — un identifiant de fil porte un
 * « @ », que le serveur ne lit qu'échappé.
 */
export async function appelWaha<T = unknown>(
  methode: "GET" | "POST" | "PUT" | "DELETE",
  chemin: readonly string[],
  opts: {
    corps?: unknown;
    requete?: Record<string, string | number | boolean | undefined>;
    delaiMs?: number;
  } = {},
): Promise<T> {
  const cfg = config();
  if (!cfg) {
    throw new EchecWaha(
      "[waha] non configuré (WAHA_URL / WAHA_API_KEY).",
      null,
    );
  }
  const requete = new URLSearchParams();
  for (const [k, v] of Object.entries(opts.requete ?? {})) {
    if (v !== undefined) requete.set(k, String(v));
  }
  const suffixe = requete.size ? `?${requete}` : "";
  const adresse = `${cfg.url}/${chemin.map(encodeURIComponent).join("/")}${suffixe}`;
  let res: Response;
  try {
    res = await fetch(adresse, {
      method: methode,
      headers: {
        "X-Api-Key": cfg.cle,
        accept: "application/json",
        ...(opts.corps === undefined
          ? {}
          : { "content-type": "application/json" }),
      },
      body: opts.corps === undefined ? undefined : JSON.stringify(opts.corps),
      signal: AbortSignal.timeout(opts.delaiMs ?? DELAI_WAHA_MS),
      cache: "no-store",
    });
  } catch (cause) {
    // Jamais l'adresse au journal de l'appelant : elle porte des identifiants.
    const delai = cause instanceof Error && cause.name === "TimeoutError";
    throw new EchecWaha(
      delai
        ? "[waha] le serveur n'a pas répondu dans le délai."
        : "[waha] le serveur est injoignable.",
      null,
    );
  }
  if (!res.ok) {
    throw new EchecWaha(
      `[waha] ${methode} a répondu ${res.status}.`,
      res.status,
    );
  }
  const texte = await res.text();
  return (texte ? JSON.parse(texte) : null) as T;
}

/**
 * Le numéro derrière un identifiant masqué, si le serveur le connaît — rendu
 * tel quel (`<chiffres>@c.us`). `null` : inconnu de lui.
 */
export async function numeroDuMasque(
  session: string,
  lid: string,
): Promise<string | null> {
  const r = await appelWaha<{ pn?: string | null }>("GET", [
    "api",
    session,
    "lids",
    lid,
  ]);
  return r?.pn ?? null;
}

/**
 * Le serveur répond-il ? `/ping` ne demande pas de clé et répond aussitôt :
 * au-delà de trois secondes, il est tenu pour muet. Ne lève jamais.
 */
export async function serveurJoignable(): Promise<boolean> {
  const cfg = config();
  if (!cfg) return false;
  try {
    const res = await fetch(`${cfg.url}/ping`, {
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ── Les sessions ─────────────────────────────────────────────────────────────
// Une session = un WhatsApp relié. Relvo en tient UNE par messagerie, nommée
// d'après le canal : ce nom revient dans chaque webhook.

/** Ce que le serveur dit d'une session. `me` est nul tant qu'elle n'est pas reliée. */
export type SessionWaha = {
  name: string;
  status: string;
  me?: {
    id?: string | null;
    lid?: string | null;
    pushName?: string | null;
  } | null;
};

/** La session d'un canal ; `null` si le serveur ne la connaît pas. */
export async function lireSession(nom: string): Promise<SessionWaha | null> {
  try {
    return await appelWaha<SessionWaha>("GET", ["api", "sessions", nom]);
  } catch (err) {
    if (err instanceof EchecWaha && err.status === 404) return null;
    throw err;
  }
}

/**
 * TOUTES les sessions du serveur, arrêtées comprises — pour la veille
 * (M51.13) : une lecture pour toutes les messageries.
 */
export async function listerSessions(): Promise<SessionWaha[]> {
  const r = await appelWaha<SessionWaha[]>("GET", ["api", "sessions"], {
    requete: { all: true },
  });
  return Array.isArray(r) ? r : [];
}

/** La version que le serveur dit de lui-même ; `null` s'il ne la dit pas. */
export async function versionDuServeur(): Promise<string | null> {
  try {
    const r = await appelWaha<{ version?: string | null }>("GET", [
      "api",
      "server",
      "version",
    ]);
    return r?.version?.trim() || null;
  } catch {
    return null;
  }
}

/**
 * Crée la session d'un canal, À L'ARRÊT — elle ne se démarre que pour relier.
 * Elle écarte ce qui n'est pas une conversation : statuts, diffusions,
 * chaînes. Aucun nom d'appareil : le code d'appairage échoue sans doute avec
 * un nom à soi. Sans effet si elle existe déjà.
 */
export async function creerSession(nom: string): Promise<SessionWaha> {
  const existante = await lireSession(nom);
  if (existante) return existante;
  return appelWaha<SessionWaha>("POST", ["api", "sessions"], {
    corps: {
      name: nom,
      start: false,
      config: {
        ignore: {
          status: true,
          channels: true,
          broadcast: true,
          groups: false,
        },
      },
    },
  });
}

/**
 * Met une session en état d'être reliée : démarrée si elle est à l'arrêt,
 * relancée si elle a échoué — un code refusé ou expiré la laisse en échec.
 * Sans effet si elle attend déjà une liaison.
 */
export async function ouvrirLaLiaison(
  nom: string,
  etat: string | null | undefined,
): Promise<void> {
  if (etat === "SCAN_QR_CODE" || etat === "STARTING") return;
  await appelWaha("POST", [
    "api",
    "sessions",
    nom,
    etat === "FAILED" ? "restart" : "start",
  ]);
}

/**
 * Demande le CODE D'APPAIRAGE d'un numéro : huit caractères à saisir dans
 * WhatsApp, « Connecter un appareil » puis « Connecter plutôt avec un numéro
 * de téléphone ». La session doit attendre une liaison. ⚠️ Le code ne
 * s'écrit nulle part — ni au journal, ni en base.
 */
export async function demanderCodeDAppairage(
  nom: string,
  numero: string,
): Promise<string | null> {
  const r = await appelWaha<{ code?: string | null } | null>(
    "POST",
    ["api", nom, "auth", "request-code"],
    { corps: { phoneNumber: numero.replace(/\D/g, "") }, delaiMs: 20_000 },
  );
  return r?.code?.trim() || null;
}

/**
 * Relance une session — après un blocage de WhatsApp dont l'échéance est
 * passée : c'est le compte qui était bloqué, pas la liaison, et la session
 * reprend sans nouveau code.
 */
export async function relancerSession(nom: string): Promise<void> {
  await appelWaha("POST", ["api", "sessions", nom, "restart"]);
}

/**
 * Retire la session d'un canal : la DÉCONNECTE — ce qui retire l'appareil du
 * compte WhatsApp — puis la SUPPRIME. Déconnectée seulement, elle se remet
 * d'elle-même à attendre une liaison. `true` si elle n'existe plus à la fin,
 * y compris quand elle n'existait déjà plus.
 */
export async function retirerSession(nom: string): Promise<boolean> {
  try {
    await appelWaha("POST", ["api", "sessions", nom, "logout"]);
  } catch (err) {
    if (!(err instanceof EchecWaha) || err.status === null) throw err;
    // Inconnue, ou déjà déconnectée : la suppression dira ce qu'il en est.
  }
  try {
    await appelWaha("DELETE", ["api", "sessions", nom]);
    return true;
  } catch (err) {
    if (err instanceof EchecWaha && err.status === 404) return true;
    throw err;
  }
}

// ── Les fils ─────────────────────────────────────────────────────────────────

/** Le nom d'un groupe, tel que WhatsApp le donne ; `null` si le serveur ne le connaît pas. */
export async function nomDuGroupe(
  session: string,
  groupe: string,
): Promise<string | null> {
  const g = await appelWaha<{ Name?: string | null } | null>("GET", [
    "api",
    session,
    "groups",
    groupe,
  ]);
  return g?.Name?.trim() || null;
}

/** Les membres d'un groupe : l'identifiant masqué de chacun, et son numéro quand il est connu. */
export async function membresDuGroupe(
  session: string,
  groupe: string,
): Promise<{ id?: string | null; pn?: string | null }[]> {
  const liste = await appelWaha<unknown>("GET", [
    "api",
    session,
    "groups",
    groupe,
    "participants",
    "v2",
  ]);
  return Array.isArray(liste) ? liste : [];
}

// ── Écrire ───────────────────────────────────────────────────────────────────

/**
 * Écrit un texte dans un fil. Rend l'identifiant WHATSAPP du message — celui
 * que portera son écho, et que Relvo garde. ⚠️ Rien d'autre que le texte : ni
 * « lu », ni « en train d'écrire » (étude, choix n° 7).
 */
export async function ecrireDansLeFil(args: {
  session: string;
  chatId: string;
  text: string;
}): Promise<string | null> {
  const r = await appelWaha<{
    id?: string | null;
    _data?: { Info?: { ID?: string | null } | null } | null;
  } | null>("POST", ["api", "sendText"], {
    corps: { session: args.session, chatId: args.chatId, text: args.text },
    delaiMs: 20_000,
  });
  return r?._data?.Info?.ID ?? r?.id?.split("_")[2] ?? null;
}

// ── Les pièces ───────────────────────────────────────────────────────────────

/** Une pièce demandée au serveur met le temps que WhatsApp met à la servir. */
export const DELAI_PIECE_MS = 25_000;

/**
 * Les octets de la pièce d'un message, À LA DEMANDE (M51.8) : le serveur la
 * télécharge chez WhatsApp, la garde quelques minutes derrière sa clé, et on
 * la prend aussitôt. Le message se retrouve par son seul identifiant, quel
 * que soit son fil. Lève `EchecWaha` 404 quand WhatsApp ne la sert plus —
 * passé trois semaines, c'est fréquent — et `EchecWaha` sans statut quand le
 * délai est dépassé : une pièce perdue fait attendre le serveur près d'une
 * minute, l'écran n'attend pas avec lui.
 */
export async function lirePieceDuMessage(
  session: string,
  messageId: string,
): Promise<{ bytes: Uint8Array; contentType: string | null }> {
  const message = await appelWaha<{
    media?: { url?: string | null; mimetype?: string | null } | null;
  } | null>("GET", ["api", session, "chats", "all", "messages", messageId], {
    requete: { downloadMedia: true },
    delaiMs: DELAI_PIECE_MS,
  });
  const adresse = message?.media?.url;
  if (!adresse) {
    throw new EchecWaha("[waha] la pièce n'est plus servie.", 404);
  }
  // Le serveur donne l'adresse telle qu'il se voit lui-même : on ne garde que
  // son chemin, et on le demande à l'adresse où NOUS le joignons.
  const chemin = new URL(adresse, "http://serveur").pathname;
  const cfg = config();
  if (!cfg) throw new EchecWaha("[waha] non configuré.", null);
  let res: Response;
  try {
    res = await fetch(`${cfg.url}${chemin}`, {
      headers: { "X-Api-Key": cfg.cle },
      signal: AbortSignal.timeout(DELAI_PIECE_MS),
      cache: "no-store",
    });
  } catch {
    throw new EchecWaha("[waha] le fichier n'a pas été servi à temps.", null);
  }
  if (!res.ok) {
    throw new EchecWaha(
      `[waha] le fichier a répondu ${res.status}.`,
      res.status,
    );
  }
  return {
    bytes: new Uint8Array(await res.arrayBuffer()),
    contentType:
      message?.media?.mimetype ?? res.headers.get("content-type") ?? null,
  };
}

// ── Relire ───────────────────────────────────────────────────────────────────

/**
 * Les messages que le serveur garde depuis une date — d'un fil, ou de tous
 * (`chat` absent). Ils ont la forme d'un message de webhook. Le serveur les
 * rend sans promettre d'ordre : l'appelant les range. Aucune pièce n'est
 * téléchargée.
 */
export async function listerMessages<M = unknown>(
  session: string,
  args: { depuis: Date; chat?: string | null; limit: number; offset: number },
): Promise<M[]> {
  const liste = await appelWaha<unknown>(
    "GET",
    ["api", session, "chats", args.chat ?? "all", "messages"],
    {
      requete: {
        limit: args.limit,
        offset: args.offset,
        downloadMedia: false,
        "filter.timestamp.gte": Math.floor(args.depuis.getTime() / 1000),
      },
      delaiMs: 20_000,
    },
  );
  return Array.isArray(liste) ? (liste as M[]) : [];
}

/** L'identifiant masqué derrière un numéro, si le serveur le connaît (`<chiffres>@lid`). */
export async function masqueDuNumero(
  session: string,
  numero: string,
): Promise<string | null> {
  const r = await appelWaha<{ lid?: string | null } | null>("GET", [
    "api",
    session,
    "lids",
    "pn",
    numero.replace(/\D/g, ""),
  ]);
  return r?.lid ?? null;
}
