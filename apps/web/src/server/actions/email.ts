"use server";

import {
  type ActionResult,
  type SendEmailReplyInput,
  err,
  ok,
  sendEmailReply,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { domainAction } from "@/lib/action-result";
import { getCurrentAccountId } from "@/server/auth-context";
import { trierConversation } from "@/server/ia/pipeline/tri";
import { courrierEmailSender } from "@/server/courrier";
import {
  type RetourConnexion,
  activiteDuRetour,
  estUnRetour,
} from "@/server/courrier/retour";
import { relierUneBoiteGmail } from "@/server/gmail/relier";

// Server Actions M5/M24 — connexion d'une boîte e-mail et envoi sortant depuis
// la vraie adresse de l'utilisateur.

/**
 * Démarre la connexion d'une boîte e-mail (`relierUneBoiteGmail`) et rend
 * l'URL de Google. `retour` : la page où l'utilisateur revient — la fiche
 * d'une ACTIVITÉ (M45.3) : la boîte qu'on relie de là la sert.
 */
export async function connectEmailChannelAction(
  retour: RetourConnexion = "activites",
): Promise<ActionResult<{ url: string }>> {
  if (!estUnRetour(retour)) {
    return err("VALIDATION", "Page de retour inconnue.");
  }
  const r = await relierUneBoiteGmail(retour, activiteDuRetour(retour));
  return r.ok ? ok({ url: r.data.url }) : r;
}

/**
 * Envoie une réponse email (brouillon du composer déclenché par l'utilisateur).
 * La tâche de réponse et le marqueur « En attente » suivent mécaniquement
 * (`createMessage`) ; puis, APRÈS la réponse à l'écran, Relvo RELIT le sujet à
 * la lumière de ce qui vient de partir — c'est ce qui fait dire à la fiche
 * « En attente : … » plutôt que « valider le devis » une fois le devis validé.
 * L'échec de la relecture ne touche pas à l'envoi, déjà fait.
 */
export async function sendEmailReplyAction(
  input: SendEmailReplyInput,
): Promise<ActionResult<{ id: string }>> {
  const result = await domainAction(async (db) => {
    const message = await sendEmailReply(db, courrierEmailSender, input);
    return { id: message.id };
  });
  if (result.ok) {
    if (input.subjectId) revalidatePath(`/sujets/${input.subjectId}`);
    revalidatePath("/conversations/[id]", "page");
    await relireApresEnvoi(result.data.id);
  }
  return result;
}

/**
 * Ce que Relvo relit après un envoi, hors du chemin de la réponse (le compte
 * se lit AVANT le différé) : la lecture de la conversation où le message est
 * parti, avec ou sans sujet (M32.10) — d'un groupe à son rythme.
 */
export async function relireApresEnvoi(messageId: string) {
  const accountId = await getCurrentAccountId();
  if (!accountId) return;
  after(async () => {
    const resultat = await trierConversation({ accountId, messageId });
    console.info("[ia] relecture après envoi", {
      accountId,
      messageId,
      ...resultat,
    });
  });
}
