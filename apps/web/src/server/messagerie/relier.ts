import {
  type ActionResult,
  type TenantDb,
  err,
  isDomainError,
  listActivities,
  ok,
  prepareChannelConnection,
  setChannelActivities,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { revalidateTenantData } from "@/server/cached";
import type { RetourConnexion } from "@/server/courrier/retour";
import {
  fournisseurDeMessagerie,
  fournisseurDesNouvelles,
  porteLaMessagerie,
} from "./fournisseur";

// RELIER WHATSAPP (M6, M46.7, M51.11). Deux façons, selon le fournisseur qui
// sert la messagerie : partir sur SA PAGE (l'agrégateur), ou demander UN CODE
// que Relvo affiche lui-même (le serveur de l'organisation). Dans les deux
// cas le canal se prépare d'abord, et l'activité d'où on le relie le sert.

/** Le WhatsApp du compte, tel qu'on le relie ou qu'on le relie à nouveau. */
export type WhatsAppDuCompte = {
  channelId: string;
  provider: string;
  /** Relié un jour : il a un compte chez son fournisseur. */
  relie: boolean;
  status: string;
  connectionData: unknown;
};

/** Le canal WhatsApp du compte, s'il en a un — relié, ou seulement préparé. */
export async function whatsappDuCompte(
  db: TenantDb,
): Promise<WhatsAppDuCompte | null> {
  const canal = await db.channel.findFirst({
    where: { type: "whatsapp", config: { isNot: null } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      config: {
        select: {
          provider: true,
          status: true,
          externalAccountId: true,
          connectionData: true,
        },
      },
    },
  });
  if (!canal?.config) return null;
  return {
    channelId: canal.id,
    provider: canal.config.provider,
    relie: canal.config.externalAccountId != null,
    status: canal.config.status,
    connectionData: canal.config.connectionData,
  };
}

/**
 * Par quel fournisseur ce compte relie WhatsApp : celui de son WhatsApp déjà
 * relié — on le relie à nouveau là où il est —, sinon celui des messageries
 * neuves.
 */
export function fournisseurDuWhatsApp(existant: WhatsAppDuCompte | null) {
  return existant?.relie && porteLaMessagerie(existant.provider)
    ? existant.provider
    : fournisseurDesNouvelles();
}

/**
 * PRÉPARE le canal `whatsapp` et sa configuration `pending` — ou REPREND celui
 * qu'un retour en arrière a laissé sans compte (PITFALLS #70), jamais un
 * second. Un WhatsApp déjà relié chez ce fournisseur se relie À NOUVEAU sur le
 * même canal : rien ne se prépare.
 *
 * `activite` : l'activité d'où on le relie — WhatsApp la sert, elle seule.
 * Sans elle, il sert TOUTES les activités du compte : il est unique, et il
 * range chaque conversation dans la bonne ; chaque fiche a son interrupteur
 * pour le débrancher (M45.6). Le lien se pose avec le canal préparé, un canal
 * jamais connecté ne comptant nulle part.
 */
async function preparerLeCanal(
  activite: string | null,
): Promise<ActionResult<{ channelId: string; provider: string }>> {
  return domainAction(async (db) => {
    const existant = await whatsappDuCompte(db);
    const provider = fournisseurDuWhatsApp(existant);
    if (existant?.relie && existant.provider === provider) {
      return { channelId: existant.channelId, provider };
    }
    const prepare = await prepareChannelConnection(db, {
      type: "whatsapp",
      name: "WhatsApp",
      provider,
    });
    const activites = activite
      ? [activite]
      : (await listActivities(db)).map((a) => a.id);
    if (activites.length > 0) {
      await setChannelActivities(db, {
        channelId: prepare.channel.id,
        activityIds: activites,
      });
    }
    return { channelId: prepare.channel.id, provider };
  });
}

/**
 * RELIE WHATSAPP SUR LA PAGE DU FOURNISSEUR (M46.7) : rend l'adresse où le
 * numéro se donne et le code se reçoit. Le navigateur y va ; le fournisseur
 * prévient quand c'est fait (compte, statut connecté), et sa page ramène à
 * `retour`.
 */
export async function relierWhatsApp(
  retour: RetourConnexion,
  activite: string | null,
): Promise<ActionResult<{ url: string; channelId: string }>> {
  const prepare = await preparerLeCanal(activite);
  if (!prepare.ok) return prepare;
  try {
    const { channelId, provider } = prepare.data;
    const fournisseur = await fournisseurDeMessagerie(provider);
    const liaison = await fournisseur.relier({ channelId, retour });
    if (!liaison) {
      return err(
        "INVALID_STATE",
        "Intégration WhatsApp non configurée (UNIPILE_DSN / UNIPILE_API_KEY).",
      );
    }
    // Un fournisseur qui relie par un code n'a pas de page où partir : c'est
    // `demanderLeCodeWhatsApp`.
    if (liaison.mode !== "page") {
      return err("INVALID_STATE", "Ce WhatsApp se relie par un code.");
    }
    revalidatePath("/activites", "layout");
    revalidateTenantData();
    return ok({ url: liaison.url, channelId });
  } catch (error) {
    if (isDomainError(error)) return err(error.code, error.message);
    return err("INVALID_STATE", "La connexion WhatsApp a échoué.");
  }
}

/**
 * RELIE WHATSAPP PAR UN CODE (M51.11) : prépare le canal, puis demande au
 * fournisseur le code à saisir dans WhatsApp pour ce numéro. Rend le code —
 * à afficher, jamais à garder. C'est le fournisseur qui dira que c'est relié,
 * par son webhook ; l'écran se relit jusque-là.
 */
export async function demanderLeCodeWhatsApp(
  activite: string | null,
  numero: string,
): Promise<ActionResult<{ code: string; channelId: string }>> {
  const prepare = await preparerLeCanal(activite);
  if (!prepare.ok) return prepare;
  try {
    const { channelId, provider } = prepare.data;
    const fournisseur = await fournisseurDeMessagerie(provider);
    if (!fournisseur.demanderLeCode) {
      return err("INVALID_STATE", "Ce WhatsApp ne se relie pas par un code.");
    }
    const { code } = await fournisseur.demanderLeCode({ channelId, numero });
    revalidatePath("/activites", "layout");
    revalidateTenantData();
    return ok({ code, channelId });
  } catch (error) {
    if (isDomainError(error)) return err(error.code, error.message);
    return err("INVALID_STATE", "La connexion WhatsApp a échoué.");
  }
}
