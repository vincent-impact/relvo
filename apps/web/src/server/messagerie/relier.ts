import {
  type ActionResult,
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
  FOURNISSEUR_DES_NOUVELLES,
  fournisseurDeMessagerie,
} from "./fournisseur";

/**
 * RELIE WHATSAPP (M6, M46.7) : prépare le canal `whatsapp` et sa configuration
 * `pending` — ou REPREND celui qu'un retour en arrière a laissé sans compte
 * (PITFALLS #70), jamais un second —, puis demande au fournisseur des
 * messageries neuves ce qu'il faut faire pour relier : aujourd'hui, partir sur
 * sa page, où le numéro se donne et le code se reçoit. Le navigateur y va ; le
 * fournisseur prévient quand c'est fait (compte, statut connecté), et sa page
 * ramène à `retour`.
 *
 * `activite` : l'activité d'où on le relie — WhatsApp la sert, elle seule.
 * Sans elle, il sert TOUTES les activités du compte : il est unique, et il
 * range chaque conversation dans la bonne ; chaque fiche a son interrupteur
 * pour le débrancher (M45.6). Le lien se pose avec le canal préparé, un canal
 * jamais connecté ne comptant nulle part.
 */
export async function relierWhatsApp(
  retour: RetourConnexion,
  activite: string | null,
): Promise<ActionResult<{ url: string; channelId: string }>> {
  const created = await domainAction(async (db) => {
    const prepare = await prepareChannelConnection(db, {
      type: "whatsapp",
      name: "WhatsApp",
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
    return prepare;
  });
  if (!created.ok) return created;

  try {
    const channelId = created.data.channel.id;
    const fournisseur = await fournisseurDeMessagerie(
      FOURNISSEUR_DES_NOUVELLES,
    );
    const liaison = await fournisseur.relier({ channelId, retour });
    if (!liaison) {
      return err(
        "INVALID_STATE",
        "Intégration WhatsApp non configurée (UNIPILE_DSN / UNIPILE_API_KEY).",
      );
    }
    revalidatePath("/activites", "layout");
    revalidateTenantData();
    return ok({ url: liaison.url, channelId });
  } catch (error) {
    if (isDomainError(error)) return err(error.code, error.message);
    return err("INVALID_STATE", "La connexion WhatsApp a échoué.");
  }
}
