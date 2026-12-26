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
import { ECHEC_DU_RETRAIT } from "@/lib/construction";
import { fournisseurDe } from "@/server/courrier";
import { type RetourConnexion, estUnRetour } from "@/server/courrier/retour";
import { demarrerConnexionGmail } from "@/server/gmail/connexion";
import { fournisseurDeMessagerie } from "@/server/messagerie";
import { createReconnectHostedAuthLink } from "@/server/unipile";
import { urlsDeConnexion } from "@/server/unipile/retour";
import { effacerLesFichiersSupprimes } from "@/server/nettoyage";

// Server Actions Channels (M3.6) — les messageries d'un compte, depuis la fiche
// d'une activité (M45) et depuis l'échange avec Relvo.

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
    // le compte chez son fournisseur s'il y en avait un (best-effort, hors
    // transaction) — l'agrégateur ou le relais Gmail, par le même contrat.
    if (result.data.externalAccountId) {
      const fournisseur = await fournisseurDe(result.data.provider);
      await fournisseur.supprimerCompte(
        result.data.externalAccountId,
        result.data.connectionData,
      );
    }
    revalidateChannels();
  }
  return result;
}

/**
 * Reconnecte un canal EXISTANT (M6quater) — ré-authentifie le même compte
 * sans rien supprimer. Chez l'agrégateur : le lien de hosted auth en mode
 * reconnect, le webhook `notify` finalise ; e-mail et WhatsApp. Par le relais
 * Gmail (M24.2) : le consentement Google rouvert sur la même adresse, et le
 * retour exige cette adresse — une autre boîte est refusée.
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
    // WhatsApp se reconnecte par le fournisseur de sa messagerie (M51.4) ;
    // une boîte que l'agrégateur lit encore, par sa page à lui.
    const url = found.data.messagerie
      ? ((
          await (
            await fournisseurDeMessagerie(found.data.provider)
          ).reconnecter({
            channelId,
            externalAccountId: found.data.externalAccountId,
            retour,
          })
        )?.url ?? null)
      : await createReconnectHostedAuthLink({
          channelId,
          accountId: found.data.externalAccountId,
          ...urlsDeConnexion(retour),
        });
    if (!url) {
      return err(
        "INVALID_STATE",
        "Intégration non configurée (UNIPILE_DSN / UNIPILE_API_KEY).",
      );
    }
    revalidateChannels();
    return ok({ url });
  } catch (error) {
    // Erreur remontée du fournisseur (ex. 401 identifiants Unipile) → toast, pas 500.
    if (isDomainError(error)) return err(error.code, error.message);
    return err("INVALID_STATE", "La reconnexion de la messagerie a échoué.");
  }
}
