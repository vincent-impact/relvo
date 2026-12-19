"use server";

import {
  type ActionResult,
  type SendWhatsAppReplyInput,
  err,
  isDomainError,
  ok,
  prepareChannelConnection,
  sendWhatsAppReply,
  setChannelActivities,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { revalidateTenantData } from "@/server/cached";
import { domainAction } from "@/lib/action-result";
import { relireApresEnvoi } from "@/server/actions/email";
import {
  createWhatsAppHostedAuthLink,
  unipileWhatsAppSender,
} from "@/server/unipile";
import {
  type RetourConnexion,
  activiteDuRetour,
  estUnRetour,
} from "@/server/courrier/retour";
import { urlsDeConnexion } from "@/server/unipile/retour";

// Server Actions M6 — connexion d'un compte WhatsApp (hosted auth QR Unipile) et
// envoi sortant dans un fil existant. Calque `actions/email.ts`.

/**
 * Démarre la connexion d'un compte WhatsApp : prépare un Channel `whatsapp` +
 * sa config `pending` — ou reprend celui qu'un retour en arrière a laissé sans
 * compte (PITFALLS #70) —, puis génère un lien de hosted auth Unipile (écran
 * QR code). Le client redirige vers l'URL renvoyée ; le webhook `notify`
 * finalisera la connexion (externalAccountId + statut connected), comme pour
 * l'email. `retour` : la page où l'on revient — depuis la fiche d'une ACTIVITÉ
 * (M45.6), WhatsApp la sert : le lien se pose avec le canal préparé, comme
 * pour une boîte e-mail.
 */
export async function connectWhatsAppChannelAction(
  retour: RetourConnexion = "canaux",
): Promise<ActionResult<{ url: string }>> {
  if (!estUnRetour(retour)) {
    return err("VALIDATION", "Page de retour inconnue.");
  }
  const activite = activiteDuRetour(retour);
  const created = await domainAction(async (db) => {
    const prepare = await prepareChannelConnection(db, {
      type: "whatsapp",
      name: "WhatsApp",
    });
    if (activite) {
      await setChannelActivities(db, {
        channelId: prepare.channel.id,
        activityIds: [activite],
      });
    }
    return prepare;
  });
  if (!created.ok) return created;

  try {
    const url = await createWhatsAppHostedAuthLink({
      channelId: created.data.channel.id,
      ...urlsDeConnexion(retour),
    });
    if (!url) {
      return err(
        "INVALID_STATE",
        "Intégration WhatsApp non configurée (UNIPILE_DSN / UNIPILE_API_KEY).",
      );
    }
    revalidatePath("/canaux");
    revalidatePath("/activites", "layout");
    revalidateTenantData();
    return ok({ url });
  } catch (error) {
    if (isDomainError(error)) return err(error.code, error.message);
    return err("INVALID_STATE", "La connexion WhatsApp a échoué.");
  }
}

/** Envoie une réponse WhatsApp dans un fil existant (déclenché par l'utilisateur). */
export async function sendWhatsAppReplyAction(
  input: SendWhatsAppReplyInput,
): Promise<ActionResult<{ id: string }>> {
  const result = await domainAction(async (db) => {
    const message = await sendWhatsAppReply(db, unipileWhatsAppSender, input);
    return { id: message.id };
  });
  if (result.ok) {
    if (input.subjectId) revalidatePath(`/sujets/${input.subjectId}`);
    revalidatePath("/conversations/[id]", "page");
    // Comme l'e-mail : Relvo relit après l'envoi, hors du chemin de la réponse.
    await relireApresEnvoi(result.data.id);
  }
  return result;
}
