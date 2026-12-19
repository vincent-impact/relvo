"use server";

import {
  type ActionResult,
  DomainError,
  deleteChannel,
  err,
  isDomainError,
  isNeverConnected,
  ok,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { revalidateTenantData } from "@/server/cached";
import { domainAction } from "@/lib/action-result";
import { connectEmailChannelAction } from "@/server/actions/email";
import { fournisseurDe } from "@/server/courrier";
import { type RetourConnexion, estUnRetour } from "@/server/courrier/retour";
import { demarrerConnexionGmail } from "@/server/gmail/connexion";
import { gmailConfigure } from "@/server/gmail/oauth";
import {
  createReconnectHostedAuthLink,
  createWhatsAppHostedAuthLink,
} from "@/server/unipile";
import { urlsDeConnexion } from "@/server/unipile/retour";
import { effacerLesFichiersSupprimes } from "@/server/nettoyage";

// Server Actions Channels (M3.6) — onglet Paramètres → Canaux (M5/M6).

function revalidateChannels() {
  revalidatePath("/canaux");
  revalidatePath("/activites", "layout");
  // Les états vides lisent le nombre de boîtes depuis le cache tenant (M19.9).
  revalidateTenantData();
}

export async function deleteChannelAction(id: string) {
  const result = await domainAction((db) => deleteChannel(db, id));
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
  depuis: RetourConnexion = "canaux",
): Promise<ActionResult<{ url: string }>> {
  const retour: RetourConnexion = estUnRetour(depuis) ? depuis : "canaux";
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
    return { externalAccountId, provider: channel.config?.provider ?? null };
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
    const url = await createReconnectHostedAuthLink({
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

/**
 * REPREND la connexion d'un canal JAMAIS CONNECTÉ (PITFALLS #70) : l'utilisateur
 * est revenu en arrière de la page du fournisseur, le canal est resté « en
 * attente » sans compte externe. On rouvre la page du fournisseur sur le MÊME
 * canal : WhatsApp chez l'agrégateur, une boîte e-mail par le consentement
 * Google — l'e-mail, c'est Gmail (M24), même pour un canal préparé avant ;
 * `prepareChannelConnection` reprend l'orphelin sous ce fournisseur. Rien
 * n'est supprimé, rien n'est créé ; le retour finalise comme pour une première
 * connexion.
 */
export async function reprendreConnexionAction(
  channelId: string,
): Promise<ActionResult<{ url: string }>> {
  const found = await domainAction(async (db) => {
    const channel = await db.channel.findFirst({
      where: { id: channelId },
      include: { config: true },
    });
    if (!channel) throw new DomainError("NOT_FOUND", "Messagerie introuvable.");
    if (!isNeverConnected(channel)) {
      throw new DomainError(
        "INVALID_STATE",
        "Cette messagerie est déjà reliée — utilisez « Reconnecter ».",
      );
    }
    return { type: channel.type };
  });
  if (!found.ok) return found;
  if (found.data.type === "email") return connectEmailChannelAction("canaux");

  try {
    const url = await createWhatsAppHostedAuthLink({
      channelId,
      ...urlsDeConnexion("canaux"),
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
    if (isDomainError(error)) return err(error.code, error.message);
    return err("INVALID_STATE", "La messagerie n'a pas pu être reliée.");
  }
}

/**
 * DÉMARRE LA MIGRATION d'une boîte de l'agrégateur vers le relais Gmail
 * (M24.9) : le consentement Google rouvert sur l'adresse de ce canal — le
 * retour exige cette adresse et, voyant un canal de l'agrégateur, le bascule
 * (`migrateChannelToGmail`) au lieu d'en finaliser un nouveau. Rien ne change
 * tant que le dirigeant n'est pas revenu de Google : sa boîte continue par
 * l'agrégateur. Depuis la page des canaux ou depuis la question de Relvo dans
 * l'échange.
 */
export async function migrerBoiteAction(
  channelId: string,
  retour: RetourConnexion = "canaux",
): Promise<ActionResult<{ url: string }>> {
  if (!gmailConfigure()) {
    return err(
      "INVALID_STATE",
      "Le relais Gmail n'est pas configuré (GMAIL_CLIENT_ID / GMAIL_CLIENT_SECRET).",
    );
  }
  const found = await domainAction(async (db) => {
    const channel = await db.channel.findFirst({
      where: { id: channelId },
      select: {
        type: true,
        identifier: true,
        config: { select: { externalAccountId: true, provider: true } },
      },
    });
    if (!channel) throw new DomainError("NOT_FOUND", "Messagerie introuvable.");
    if (channel.type !== "email" || !channel.config?.externalAccountId) {
      throw new DomainError(
        "INVALID_STATE",
        "Cette boîte n'est pas connectée : rien à migrer.",
      );
    }
    if (channel.config.provider !== "unipile") {
      throw new DomainError(
        "INVALID_STATE",
        "Cette boîte est déjà lue par le relais Gmail.",
      );
    }
    return { adresse: channel.identifier.trim().toLowerCase() };
  });
  if (!found.ok) return found;
  try {
    const url = await demarrerConnexionGmail({
      channelId,
      retour,
      adresse: found.data.adresse,
    });
    return ok({ url });
  } catch (error) {
    if (isDomainError(error)) return err(error.code, error.message);
    return err("INVALID_STATE", "La migration de la boîte a échoué.");
  }
}
