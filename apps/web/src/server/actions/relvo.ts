"use server";

import { revalidatePath } from "next/cache";
import {
  type Annulation,
  type AnswerQuestionInput,
  answerQuestion,
  defaireGeste,
  dismissQuestion,
  requestChannelCatchup,
} from "@relvo/db";
import { domainAction } from "@/lib/action-result";
import { migrerBoiteAction } from "@/server/actions/channels";
import { getTenantDb } from "@/server/auth-context";
import { revalidateTenantData } from "@/server/cached";
import { noterAnnulation } from "@/server/echanges";
import { lancerTranche } from "@/server/ia/pipeline/rattrapage";

// Server Actions de l'ÉCHANGE avec Relvo : défaire un geste depuis son bloc
// dans le fil (M10.10), répondre à une question de Relvo ou l'écarter (M18.9).
// La logique vit dans le domaine ; ici la session, et le cache à invalider —
// le badge du bouton, l'accueil, les sujets.

export async function annulerGesteAction(
  annulation: Annulation,
  /** L'échange et l'appel d'outil d'où vient le geste : l'historique retient qu'il est défait (M43.3). */
  origine?: { echangeId: string; appel: string },
) {
  const result = await domainAction((db) => defaireGeste(db, annulation));
  if (result.ok && origine) {
    try {
      await noterAnnulation(
        await getTenantDb(),
        origine.echangeId,
        origine.appel,
      );
    } catch (err) {
      console.error("[relvo] annulation non retenue dans l'échange", err);
    }
  }
  if (result.ok) {
    revalidatePath("/");
    revalidatePath("/fil");
    revalidatePath("/memoire");
    revalidatePath("/sujets/[id]", "page");
    revalidateTenantData();
  }
  return result;
}

const CHAT = { source: "chat" as const };

/** Répond à une question de Relvo depuis l'échange (05 §11.12) — la même fonction que la fiche. */
export async function repondreQuestionAction(
  id: string,
  input: AnswerQuestionInput,
) {
  const result = await domainAction((db) =>
    answerQuestion(db, id, input, CHAT),
  );
  if (result.ok && result.data.outcome.kind === "lecture-etendue") {
    // « Lisez deux semaines de plus » (05 §11.11) : la lecture suivante sur
    // le même canal, même mécanique ; la carte vivante repart dans l'échange.
    const { channelId, since } = result.data.outcome;
    const db = await getTenantDb();
    const catchup = await requestChannelCatchup(db, { channelId, since });
    await lancerTranche(catchup.id).catch((e) =>
      console.error("[ia] lecture étendue non lancée", e),
    );
  }
  if (result.ok) {
    revalidatePath("/");
    revalidatePath("/memoire");
    revalidatePath("/relvo");
    revalidateTenantData();
  }
  return result;
}

/**
 * La boîte à passer au relais Gmail (M24.9), depuis la question de Relvo :
 * le consentement Google rouvert sur ce canal, retour dans l'échange. La
 * question n'est pas répondue ici : c'est la bascule qui la ferme.
 */
export async function migrerBoiteDepuisEchangeAction(channelId: string) {
  return migrerBoiteAction(channelId, "relvo");
}

/** Écarte une question : jamais reposée. */
export async function ecarterQuestionAction(id: string) {
  const result = await domainAction((db) => dismissQuestion(db, id, CHAT));
  if (result.ok) {
    revalidatePath("/");
    revalidatePath("/relvo");
    revalidateTenantData();
  }
  return result;
}
