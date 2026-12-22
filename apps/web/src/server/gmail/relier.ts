import {
  type ActionResult,
  boiteAPasserAuRelais,
  err,
  isDomainError,
  ok,
  prepareChannelConnection,
  setChannelActivities,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { revalidateTenantData } from "@/server/cached";
import type { RetourConnexion } from "@/server/courrier/retour";
import { demarrerConnexionGmail } from "./connexion";
import { gmailConfigure } from "./oauth";

/**
 * RELIE UNE BOÎTE E-MAIL — par le RELAIS GMAIL, et par lui seul (M24.2 ;
 * `ecarts`, « L'e-mail, c'est Gmail ») : prépare un canal `email` de
 * fournisseur `gmail` et sa configuration `pending` — ou REPREND celui qu'un
 * retour en arrière a laissé sans compte (PITFALLS #70), jamais un second —,
 * pose l'état du consentement et rend l'URL de Google, avec le canal préparé.
 * Le navigateur y va ; `/api/gmail/retour` finalise (adresse, jetons chiffrés,
 * statut connecté) et ramène à `retour`.
 *
 * `activite` : l'activité d'où on la relie. La boîte la sert, elle et elle
 * seule — le lien se pose avec le canal préparé, une boîte jamais connectée ne
 * comptant nulle part.
 *
 * Écrit une fois pour les deux départs : la fiche d'une activité quand elle
 * reconnecte (M45.5), le parcours « Relier une boîte e-mail » (M46.5).
 */
export async function relierUneBoiteGmail(
  retour: RetourConnexion,
  activite: string | null,
): Promise<ActionResult<{ url: string; channelId: string }>> {
  if (!gmailConfigure()) {
    return err(
      "INVALID_STATE",
      "Le relais Gmail n'est pas configuré (GMAIL_CLIENT_ID / GMAIL_CLIENT_SECRET).",
    );
  }
  const created = await domainAction(async (db) => {
    const prepare = await prepareChannelConnection(db, {
      type: "email",
      name: "Boîte Gmail",
      provider: "gmail",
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
    const channelId = created.data.channel.id;
    const url = await demarrerConnexionGmail({ channelId, retour });
    revalidatePath("/activites", "layout");
    // Les états vides lisent le nombre de boîtes depuis le cache tenant
    // (M19.9) : une boîte reliée doit cesser d'être demandée tout de suite.
    revalidateTenantData();
    return ok({ url, channelId });
  } catch (error) {
    if (isDomainError(error)) return err(error.code, error.message);
    return err("INVALID_STATE", "La connexion de la boîte email a échoué.");
  }
}

/**
 * RELIE À NOUVEAU UNE BOÎTE DE L'AGRÉGATEUR, pour la passer au relais (M24.9,
 * M45.10) : le consentement Google s'ouvre sur l'adresse de CE canal — le
 * retour exige cette adresse et, voyant un canal de l'agrégateur, le bascule
 * (`migrateChannelToGmail`) au lieu d'en finaliser un nouveau. Rien ne change
 * tant que le dirigeant n'est pas revenu de Google : sa boîte continue par
 * l'agrégateur. Le geste n'existe que pour une boîte que Relvo a proposé de
 * relier (`boiteAPasserAuRelais`) ; rien n'est préparé ni écrit ici.
 */
export async function passerUneBoiteAuRelais(
  channelId: string,
  retour: RetourConnexion,
): Promise<ActionResult<{ url: string }>> {
  if (!gmailConfigure()) {
    return err(
      "INVALID_STATE",
      "Le relais Gmail n'est pas configuré (GMAIL_CLIENT_ID / GMAIL_CLIENT_SECRET).",
    );
  }
  const boite = await domainAction((db) => boiteAPasserAuRelais(db, channelId));
  if (!boite.ok) return boite;
  try {
    const url = await demarrerConnexionGmail({
      channelId,
      retour,
      adresse: boite.data.adresse,
    });
    return ok({ url });
  } catch (error) {
    if (isDomainError(error)) return err(error.code, error.message);
    return err("INVALID_STATE", "La connexion de la boîte email a échoué.");
  }
}
