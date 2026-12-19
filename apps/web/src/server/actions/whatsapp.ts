"use server";

import {
  type ActionResult,
  type SendWhatsAppReplyInput,
  sendWhatsAppReply,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { relireApresEnvoi } from "@/server/actions/email";
import { unipileWhatsAppSender } from "@/server/unipile";

// Server Action M6 — l'envoi sortant dans un fil WhatsApp existant. Calque
// `actions/email.ts`. WhatsApp se RELIE par son parcours (M46.7,
// `partirPourWhatsAppAction`, `server/unipile/relier.ts`).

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
