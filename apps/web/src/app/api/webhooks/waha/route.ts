import {
  completeChannelConnection,
  honorerLesNotes,
  leverBlocageDeMessagerie,
  noterBlocageDeMessagerie,
  noterIdentites,
  setChannelConfigStatus,
} from "@relvo/db";
import { NextResponse, after } from "next/server";
import { prisma } from "@/lib/db";
import { tenantDb } from "@/lib/tenant-db";
import { expireTenantData } from "@/server/cached";
import { recevoirMessagerie, reponseDuWebhook } from "@/server/messagerie";
import { numeroDuMasque } from "@/server/waha/client";
import { rattraperLaMessagerie } from "@/server/waha/filet";
import {
  identiteDuCompte,
  messageDepuisWaha,
  numeroDe,
  numeroManquant,
} from "@/server/waha/map";
import { messagerieWaha } from "@/server/waha/messagerie";
import { WAHA_HMAC_HEADER, signatureValide } from "@/server/waha/signature";
import {
  blocageDepuisWaha,
  statutDepuisWaha,
  versionRefusee,
} from "@/server/waha/statut";
import {
  type WahaMessagePayload,
  type WahaSessionStatusPayload,
  type WahaWebhook,
  estUnWebhookWaha,
} from "@/server/waha/types";
import { terminerLePassage } from "@/server/waha/passage";
import {
  alerteDeVersion,
  prevenirLesAdministrateurs,
} from "@/server/waha/veille";

// Le webhook du SERVEUR WHATSAPP de l'organisation (M51.6).
//
// Point d'entrée NON authentifié par cookie : le serveur signe chaque envoi
// (`X-Webhook-Hmac`, SHA-512 du corps brut), et la signature se vérifie AVANT
// tout — ni le JSON ni la base ne sont touchés par une requête non signée.
//
// Il ne fait que TRADUIRE sa matière (`messageDepuisWaha`) : ce qui suit la
// réception est `recevoirMessagerie`, le même code que pour l'agrégateur.
// Le canal se trouve par le NOM DE LA SESSION, qui est son identifiant.
//
// Deux événements comptent. `message.any` porte TOUT message, y compris ce
// que le dirigeant écrit depuis son téléphone — `message` n'en porte qu'une
// partie, et les écouter tous les deux doublerait chaque message reçu.
// `session.status` dit où en est la liaison.

export const dynamic = "force-dynamic";
// La lecture d'un fil direct attend la fin de la salve après la réponse
// (`recevoirMessagerie`) : le budget de la fonction le couvre, comme pour le
// webhook de l'agrégateur.
export const maxDuration = 150;

const NO_STORE = {
  "Cache-Control": "private, no-store",
  "Vercel-CDN-Cache-Control": "no-store",
} as const;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function ok(body: Record<string, unknown> = { ok: true }) {
  return NextResponse.json(body, { headers: NO_STORE });
}

type Canal = {
  accountId: string;
  channelId: string;
  provider: string;
  externalAccountId: string | null;
  /** Le statut gardé : la date de la liaison ne bouge que s'il change. */
  status: string;
};

export async function POST(request: Request) {
  const brut = await request.text();
  if (!signatureValide(brut, request.headers.get(WAHA_HMAC_HEADER))) {
    return NextResponse.json(
      { error: "Non autorisé." },
      { status: 401, headers: NO_STORE },
    );
  }

  let payload: unknown;
  try {
    payload = JSON.parse(brut);
  } catch {
    return NextResponse.json(
      { error: "Corps JSON invalide." },
      { status: 400, headers: NO_STORE },
    );
  }
  if (!estUnWebhookWaha(payload)) {
    return ok({ ok: true, ignored: "unknown_event" });
  }
  if (payload.event !== "message.any" && payload.event !== "session.status") {
    return ok({ ok: true, ignored: payload.event });
  }

  // Le canal, par le nom de la session — et seulement s'il est bien servi par
  // ce serveur : une session qui ne correspond à rien ne range rien.
  const session = payload.session ?? "";
  const canal: Canal | null = UUID.test(session)
    ? await prisma.channelConfig.findUnique({
        where: { channelId: session },
        select: {
          accountId: true,
          channelId: true,
          provider: true,
          externalAccountId: true,
          status: true,
        },
      })
    : null;
  // UN COMPTE QUI PASSE (M51.15) : sa session vient d'être reliée, mais son
  // canal est encore celui de l'agrégateur. Rien ne se range pour lui ici —
  // l'agrégateur lit toujours — ; la bascule se fait après la réponse, et
  // n'a d'effet que si le passage a été proposé.
  if (
    canal?.provider === "unipile" &&
    payload.event === "session.status" &&
    (payload.payload as WahaSessionStatusPayload | null)?.status === "WORKING"
  ) {
    after(async () => {
      const fin = await terminerLePassage(canal.channelId);
      console.info("[waha] passage", canal.channelId, fin.issue);
    });
    return ok({ ok: true, passage: true });
  }
  if (!canal || canal.provider !== "waha") {
    return ok({ ok: true, ignored: "unknown_session" });
  }

  return payload.event === "session.status"
    ? etatDeLaSession(canal, payload)
    : messageRecu(canal, payload.payload as WahaMessagePayload);
}

/**
 * Ce que la session dit de sa liaison. `WORKING` sur un canal préparé : il
 * vient d'être relié — il prend la session pour compte et le numéro pour nom,
 * et l'annuaire apprend qui est le dirigeant. Sur un canal déjà relié, l'état
 * devient son statut ; un passage (`STARTING`, `STOPPED`) ne dit rien.
 */
async function etatDeLaSession(canal: Canal, evt: WahaWebhook) {
  const etat = (evt.payload as WahaSessionStatusPayload | null)?.status ?? null;
  const statut = statutDepuisWaha(etat);
  const db = tenantDb(canal.accountId);

  if (!canal.externalAccountId) {
    // Un canal qu'on relie : seul « reliée » le finalise ; le reste est le
    // parcours en route, qui se lit de lui-même.
    const numero = numeroDe(evt.me?.id);
    if (statut !== "connected" || !numero) {
      return ok({ ok: true, ignored: "not_linked", etat });
    }
    await completeChannelConnection(db, canal.channelId, {
      externalAccountId: canal.channelId,
      identifier: numero,
    });
    await noterIdentites(db, canal.channelId, identiteDuCompte(evt.me));
    // Une activité avait noté cette messagerie en se créant (M46.4) : reliée,
    // elle la sert. Un échec ne défait pas la liaison.
    try {
      await honorerLesNotes(db, canal.channelId);
    } catch (err) {
      console.error("[waha] notes non honorées", canal.channelId, err);
    }
    expireTenantData();
    return ok({ ok: true, channelId: canal.channelId, status: "connected" });
  }

  if (!statut) return ok({ ok: true, ignored: "transitoire", etat });
  // Relié À NOUVEAU, mais avec un autre numéro : ce n'est pas la même
  // messagerie. La session est retirée — l'appareil quitte ce WhatsApp-là —
  // et le canal reste à reconnecter, avec le sien.
  if (statut === "connected") {
    const numero = numeroDe(evt.me?.id);
    const attendu = await db.channel.findFirst({
      where: { id: canal.channelId },
      select: { identifier: true },
    });
    if (
      numero &&
      attendu?.identifier &&
      attendu.identifier.replace(/\D/g, "") !== numero.replace(/\D/g, "")
    ) {
      await messagerieWaha.retirer({
        channelId: canal.channelId,
        externalAccountId: canal.externalAccountId,
      });
      await setChannelConfigStatus(db, canal.channelId, "error", new Date());
      expireTenantData();
      return ok({ ok: true, ignored: "autre_numero" });
    }
  }
  // WhatsApp a bloqué le NUMÉRO pour un temps (M51.10) : ce n'est pas la
  // liaison qui a lâché, et la relier à nouveau n'y changerait rien. Le canal
  // garde jusqu'à quand ; les écrans disent d'attendre.
  const blocage = blocageDepuisWaha(
    (evt.payload as WahaSessionStatusPayload | null)?.data,
    new Date(),
  );
  if (statut === "error" && blocage) {
    await noterBlocageDeMessagerie(db, canal.channelId, blocage);
    expireTenantData();
    return ok({ ok: true, status: "error", bloque: true });
  }
  // WhatsApp refuse la VERSION du serveur (M51.13) : la messagerie est bien à
  // reconnecter, mais c'est l'administrateur qui peut y faire quelque chose.
  // Prévenu une fois par jour, quel que soit le nombre de sessions qui tombent.
  if (
    statut === "error" &&
    versionRefusee((evt.payload as WahaSessionStatusPayload | null)?.data)
  ) {
    after(() => prevenirLesAdministrateurs(alerteDeVersion(new Date())));
  }
  // Tout autre état durable dit autre chose : un blocage noté ne tient plus.
  await leverBlocageDeMessagerie(db, canal.channelId);
  // La date ne bouge que si le statut CHANGE : elle borne ce que la réception
  // relit, et une session qui redémarre sans avoir rien perdu ne doit pas
  // cacher au filet ce qui est arrivé pendant qu'elle redémarrait.
  await setChannelConfigStatus(
    db,
    canal.channelId,
    statut,
    canal.status === statut ? undefined : new Date(),
  );
  expireTenantData();
  // La session revient : ce qui est arrivé pendant qu'elle — ou l'application
  // — ne répondait pas se relit, après la réponse (le filet, M51.18).
  if (statut === "connected") {
    after(async () => {
      const bilan = await rattraperLaMessagerie(canal, { budgetMs: 60_000 });
      console.info("[waha] filet au retour de la session", bilan);
    });
  }
  return ok({ ok: true, status: statut });
}

async function messageRecu(canal: Canal, payload: WahaMessagePayload | null) {
  if (!payload) return ok({ ok: true, ignored: "incomplete_message" });

  // Un identifiant masqué que le message ne traduit pas lui-même : le serveur
  // le sait peut-être. S'il ne répond pas, le message entre quand même, rangé
  // sous cet identifiant.
  const numeros = new Map<string, string>();
  const manquant = numeroManquant(payload);
  if (manquant) {
    try {
      const numero = numeroDe(await numeroDuMasque(canal.channelId, manquant));
      if (numero) numeros.set(manquant, numero);
    } catch (err) {
      console.warn("[waha] identifiant masqué non traduit", err);
    }
  }

  const message = messageDepuisWaha(payload, canal, numeros);
  if (message.sens === "laisse") {
    return ok({ ok: true, ignored: message.motif });
  }
  // La session porte le nom du canal dès sa création : un message arrivé
  // avant que la liaison soit notée la trouve quand même.
  const compte = {
    ...canal,
    externalAccountId: canal.externalAccountId ?? canal.channelId,
  };
  return ok(
    reponseDuWebhook(await recevoirMessagerie(compte, message, messagerieWaha)),
  );
}
