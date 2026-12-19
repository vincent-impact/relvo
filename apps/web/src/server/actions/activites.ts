"use server";

import {
  type ActionResult,
  createFolderInActivity,
  moveFolderToActivity,
  serveActivity,
  setChannelActivities,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { reconnectChannelAction } from "@/server/actions/channels";
import { connectEmailChannelAction } from "@/server/actions/email";
import { connectWhatsAppChannelAction } from "@/server/actions/whatsapp";
import { retourVersLActivite } from "@/server/courrier/retour";

// Server Actions de l'ESPACE DE CONSTRUCTION (M45) — ce qu'on fait depuis la
// page Activités et la fiche d'une activité. Les règles sont dans le domaine ;
// ici, on valide ce qui arrive et on dit aux pages de se relire.

/**
 * RELIE UNE BOÎTE E-MAIL depuis la fiche d'une activité (M45.3) : le
 * consentement Google s'ouvre, et la boîte SERT CETTE ACTIVITÉ — c'est de là
 * qu'on l'a reliée. Le retour ramène à la fiche.
 */
export async function relierUneBoiteAction(
  activityId: string,
): Promise<ActionResult<{ url: string }>> {
  return connectEmailChannelAction(retourVersLActivite(activityId));
}

/** Ce que les pages de construction montrent a changé. */
function relireLesActivites() {
  revalidatePath("/activites", "layout");
  revalidatePath("/parametres");
}

/** Un dossier a changé : la page Sujets le montre aussi. */
function relireLesDossiers() {
  relireLesActivites();
  revalidatePath("/fil");
}

/**
 * CE QU'UNE BOÎTE SERT (M45.4) : le jeu entier de ses activités, d'un geste —
 * la feuille « contact@ sert à ». Ce qui est déjà rangé ne bouge pas : seule la
 * réception à venir suit (`setChannelActivities`, journalisé).
 */
export async function servirLesActivitesAction(
  channelId: string,
  activityIds: string[],
): Promise<ActionResult<{ id: string; name: string }[]>> {
  const r = await domainAction((db) =>
    setChannelActivities(db, { channelId, activityIds }),
  );
  if (r.ok) relireLesActivites();
  return r;
}

/**
 * RECONNECTE UNE BOÎTE depuis la fiche d'une activité (M45.5) : la même boîte,
 * chez son fournisseur — rien n'est supprimé —, et le retour ramène à la fiche.
 */
export async function reconnecterUneBoiteAction(
  channelId: string,
  activityId: string,
): Promise<ActionResult<{ url: string }>> {
  return reconnectChannelAction(channelId, retourVersLActivite(activityId));
}

/**
 * L'INTERRUPTEUR D'UNE ACTIVITÉ SUR WHATSAPP (M45.6) — sur sa ligne, dans la
 * fiche d'une activité, et dans sa feuille : branché, il y range ; débranché,
 * il n'y range plus rien, et ce qui y est reste (`serveActivity`, journalisé).
 */
export async function brancherWhatsAppAction(
  channelId: string,
  activityId: string,
  sert: boolean,
): Promise<ActionResult<{ id: string; name: string }[]>> {
  const r = await domainAction((db) =>
    serveActivity(db, { channelId, activityId, sert }),
  );
  if (r.ok) relireLesActivites();
  return r;
}

/**
 * RELIE WHATSAPP depuis la fiche d'une activité (M45.6) : l'écran du code à
 * scanner s'ouvre chez l'agrégateur, WhatsApp sert cette activité, et le
 * retour ramène à la fiche.
 */
export async function relierWhatsAppAction(
  activityId: string,
): Promise<ActionResult<{ url: string }>> {
  return connectWhatsAppChannelAction(retourVersLActivite(activityId));
}

/**
 * CRÉE UN DOSSIER dans une activité (M45.7) : son nom, son icône. Il n'a pas
 * de couleur — c'est celle de son activité. Un nom par activité.
 */
export async function creerUnDossierAction(input: {
  activityId: string;
  name: string;
  icon: string | null;
}): Promise<ActionResult<{ id: string; name: string }>> {
  const r = await domainAction(async (db) => {
    const d = await createFolderInActivity(db, input);
    return { id: d.id, name: d.name };
  });
  if (r.ok) relireLesDossiers();
  return r;
}

/**
 * CHANGE UN DOSSIER D'ACTIVITÉ (M45.7) — par la feuille ou en le glissant : il
 * prend la couleur de sa nouvelle activité et ses sujets le suivent
 * (`moveFolderToActivity`, journalisé). Le même geste le ramène.
 */
export async function changerDActiviteAction(
  folderId: string,
  activityId: string,
): Promise<ActionResult<{ id: string; name: string }>> {
  const r = await domainAction(async (db) => {
    const d = await moveFolderToActivity(db, folderId, activityId);
    return { id: d.id, name: d.name };
  });
  if (r.ok) relireLesDossiers();
  return r;
}
