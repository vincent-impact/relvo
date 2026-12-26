"use server";

import {
  type ActionResult,
  DomainError,
  deleteChannel,
  err,
  isDomainError,
  ok,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { revalidateTenantData } from "@/server/cached";
import { domainAction } from "@/lib/action-result";
import { ACTIVITES } from "@/lib/activites";
import {
  ECHEC_DU_RETRAIT,
  ficheDeLActivite,
  relierWhatsAppDepuis,
} from "@/lib/construction";
import { WHATSAPP, adresseDuParcours } from "@/lib/parcours";
import { adresseDuRelais } from "@/lib/parcours-relais";
import { adresseDuPassage } from "@/lib/parcours-whatsapp";
import { compteChezLeFournisseur } from "@/server/comptes";
import {
  type RetourConnexion,
  activiteDuRetour,
  estUnRetour,
} from "@/server/courrier/retour";
import { demarrerConnexionGmail } from "@/server/gmail/connexion";
import { type Liaison, fournisseurDeMessagerie } from "@/server/messagerie";
import { effacerLesFichiersSupprimes } from "@/server/nettoyage";

// Server Actions Channels (M3.6) — les messageries d'un compte, depuis la fiche
// d'une activité (M45) et depuis l'échange avec Relvo.

/** Le parcours « Relier WhatsApp », ouvert pour reconnecter, et la page où sa croix ramène. */
function parcoursDeReconnexion(retour: RetourConnexion): string {
  const activite = activiteDuRetour(retour);
  return activite
    ? relierWhatsAppDepuis(activite)
    : adresseDuParcours(WHATSAPP.cle, ACTIVITES);
}

function revalidateChannels() {
  revalidatePath("/activites", "layout");
  // Les états vides lisent le nombre de boîtes depuis le cache tenant (M19.9).
  revalidateTenantData();
}

export async function deleteChannelAction(id: string) {
  let result: ActionResult<Awaited<ReturnType<typeof deleteChannel>>>;
  try {
    result = await domainAction((db) => deleteChannel(db, id));
  } catch (e) {
    // Le retrait est UNE transaction : en échec, rien n'est effacé. L'écran le
    // dit au lieu de se casser (PITFALLS #96).
    console.error("[messageries] retrait en échec", id, e);
    return err("INVALID_STATE", ECHEC_DU_RETRAIT);
  }
  if (result.ok) {
    // Les fichiers du canal quittent le stockage tout de suite, après la
    // réponse — pas au cron du lendemain (le nettoyage, règle de suppression).
    effacerLesFichiersSupprimes();
    // Le canal (et ses messages) ont été supprimés en base ; on déconnecte aussi
    // ce que son fournisseur tenait pour lui (best-effort, hors transaction)
    // — l'agrégateur, le relais Gmail ou le serveur WhatsApp, chacun par sa
    // frontière (M51.5).
    const compte = await compteChezLeFournisseur(result.data.provider);
    await compte.retirer(result.data);
    revalidateChannels();
  }
  return result;
}

/**
 * Reconnecte un canal EXISTANT (M6quater) — ré-authentifie le même compte
 * sans rien supprimer. Par le relais Gmail (M24.2) : le consentement Google
 * rouvert sur la même adresse, et le retour exige cette adresse — une autre
 * boîte est refusée. Par le serveur WhatsApp : son parcours, par un code. Ce
 * que l'agrégateur sert encore ne se reconnecte plus chez lui : il passe.
 *
 * ⚠️ Le statut stocké n'est PAS touché ici. Il l'était (« en attente ») avant
 * même que l'utilisateur ait vu la page Unipile : un bêta-testeur qui prenait
 * l'icône pour un « rafraîchir » et refermait la page laissait son canal
 * « En attente » pour toujours, courrier livré ou pas (PITFALLS #53). Seul le
 * fournisseur — notify, webhook d'état, ou la réconciliation de la page — dit
 * l'état d'un compte.
 */
export async function reconnectChannelAction(
  channelId: string,
  /** D'où l'on part, et où le fournisseur ramène : la fiche d'une activité (M45.5). */
  depuis: RetourConnexion = "activites",
): Promise<ActionResult<{ url: string }>> {
  const retour: RetourConnexion = estUnRetour(depuis) ? depuis : "activites";
  const found = await domainAction(async (db) => {
    const channel = await db.channel.findFirst({
      where: { id: channelId },
      include: {
        config: { select: { externalAccountId: true, provider: true } },
      },
    });
    if (!channel) throw new DomainError("NOT_FOUND", "Messagerie introuvable.");
    const externalAccountId = channel.config?.externalAccountId;
    if (!externalAccountId) {
      throw new DomainError(
        "INVALID_STATE",
        "Cette messagerie n'a jamais été reliée — utilisez « Relier ».",
      );
    }
    return {
      externalAccountId,
      provider: channel.config?.provider ?? null,
      messagerie: channel.type === "whatsapp",
    };
  });
  if (!found.ok) return found;

  try {
    if (found.data.provider === "gmail") {
      const url = await demarrerConnexionGmail({
        channelId,
        retour,
        adresse: found.data.externalAccountId,
      });
      return ok({ url });
    }
    // L'AGRÉGATEUR NE RECONNECTE PLUS RIEN (`FIN_DE_L_AGREGATEUR`) : ce qu'il
    // sert encore et qui se tait ne se rouvre pas chez lui — WhatsApp passe au
    // serveur de l'organisation, une boîte au relais Gmail. C'est leur
    // parcours qu'on ouvre, pour CE canal ; il ramène d'où l'on vient.
    if (found.data.provider === "unipile") {
      const activite = activiteDuRetour(retour);
      const page = activite ? ficheDeLActivite(activite) : ACTIVITES;
      return ok({
        url: found.data.messagerie
          ? adresseDuPassage(channelId, page)
          : adresseDuRelais(channelId, page),
      });
    }
    // WhatsApp se reconnecte par le fournisseur de sa messagerie (M51.4).
    let liaison: Liaison | null = null;
    if (found.data.messagerie) {
      const fournisseur = await fournisseurDeMessagerie(found.data.provider);
      liaison = await fournisseur.reconnecter({
        channelId,
        externalAccountId: found.data.externalAccountId,
        retour,
      });
      // Le serveur de l'organisation relie par un code, que le parcours
      // demande et affiche lui-même (M51.11) : c'est lui qu'on ouvre, et il
      // ramène d'où l'on vient.
      if (liaison && liaison.mode !== "page") {
        return ok({ url: parcoursDeReconnexion(retour) });
      }
    }
    const url = liaison?.url ?? null;
    if (!url) {
      return err("INVALID_STATE", "Cette messagerie ne se reconnecte pas ici.");
    }
    revalidateChannels();
    return ok({ url });
  } catch (error) {
    // Erreur remontée du fournisseur (ex. 401 identifiants Unipile) → toast, pas 500.
    if (isDomainError(error)) return err(error.code, error.message);
    return err("INVALID_STATE", "La reconnexion de la messagerie a échoué.");
  }
}
