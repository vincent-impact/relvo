"use server";

import {
  type ActionResult,
  createFolderInActivity,
  deleteActivity,
  deleteFolderInActivity,
  moveFolderToActivity,
  serveActivity,
  setChannelActivities,
  updateActivity,
  type UpdateActivityInput,
  updateFolderInActivity,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { revalidateTenantData } from "@/server/cached";
import { reconnectChannelAction } from "@/server/actions/channels";
import { retourVersLActivite } from "@/server/courrier/retour";

// Server Actions de l'ESPACE DE CONSTRUCTION (M45) — ce qu'on fait depuis la
// page Activités et la fiche d'une activité. Les règles sont dans le domaine ;
// ici, on valide ce qui arrive et on dit aux pages de se relire.

/** Ce que les pages de construction montrent a changé. */
function relireLesActivites() {
  revalidatePath("/activites", "layout");
  revalidatePath("/parametres");
}

/**
 * Un dossier ou une activité a changé : chaque ligne de sujet porte son
 * dossier et la couleur de son activité — tout le compte se relit.
 */
function relireLesDossiers() {
  relireLesActivites();
  revalidatePath("/fil");
  revalidateTenantData();
}

/**
 * CE QU'UNE BOÎTE SERT (M45.4) : le jeu entier de ses activités, d'un geste —
 * la feuille « contact@exemple.fr sert à ». Ce qui est déjà rangé ne bouge pas : seule la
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
 * Sans activité — le compte attend les siennes (M37) —, il ramène à la page
 * Activités, d'où l'on est parti.
 */
export async function reconnecterUneBoiteAction(
  channelId: string,
  activityId: string | null,
): Promise<ActionResult<{ url: string }>> {
  return reconnectChannelAction(
    channelId,
    activityId ? retourVersLActivite(activityId) : "activites",
  );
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

/**
 * MODIFIE UN DOSSIER (M45.11) — son nom, son icône, depuis son menu. Il n'a
 * pas de couleur : c'est celle de son activité (`updateFolderInActivity`,
 * journalisé).
 */
export async function modifierLeDossierAction(
  folderId: string,
  change: { name?: string; icon?: string | null },
): Promise<ActionResult<{ id: string; name: string }>> {
  const r = await domainAction(async (db) => {
    const d = await updateFolderInActivity(db, folderId, change);
    return { id: d.id, name: d.name };
  });
  if (r.ok) relireLesDossiers();
  return r;
}

/**
 * SUPPRIME UN DOSSIER (M45.11) : rien n'est effacé — ses sujets restent dans
 * son activité, sans dossier (`deleteFolderInActivity`, journalisé).
 */
export async function supprimerLeDossierAction(
  folderId: string,
): Promise<ActionResult<{ id: string }>> {
  const r = await domainAction((db) => deleteFolderInActivity(db, folderId));
  if (r.ok) relireLesDossiers();
  return r;
}

/**
 * MODIFIE UNE ACTIVITÉ (M45.8, M45.12) — son nom, sa couleur, son métier,
 * depuis le menu de sa fiche : ce qui a changé, et rien d'autre
 * (`updateActivity`, journalisé).
 */
export async function modifierLActiviteAction(
  id: string,
  change: { name?: string; color?: string; metier?: string | null },
): Promise<ActionResult<{ id: string; name: string }>> {
  const r = await domainAction(async (db) => {
    // La palette est jugée par le domaine : une clé inconnue est refusée.
    const a = await updateActivity(db, id, change as UpdateActivityInput);
    return { id: a.id, name: a.name };
  });
  if (r.ok) {
    relireLesDossiers();
    // Les tâches, les contacts, les conversations portent sa couleur.
    if (change.color !== undefined) revalidatePath("/", "layout");
  }
  return r;
}

/**
 * SUPPRIME UNE ACTIVITÉ (M45.8, M36.9) : rien n'est effacé — ses dossiers, ses
 * sujets, ses instructions, ses boîtes et ses contacts rejoignent l'activité
 * que le dirigeant choisit (`deleteActivity`, journalisé avec son bilan).
 */
export async function supprimerLActiviteAction(
  id: string,
  versActivityId: string,
): Promise<ActionResult<{ vers: string }>> {
  const r = await domainAction(async (db) => {
    const bilan = await deleteActivity(db, { id, versActivityId });
    return { vers: bilan.vers.name };
  });
  if (r.ok) {
    relireLesDossiers();
    // Les tâches, les contacts, les conversations portaient sa couleur.
    revalidatePath("/", "layout");
  }
  return r;
}
