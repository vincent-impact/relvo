"use server";

import {
  type ActionResult,
  createFolderInActivity,
  deleteFolderInActivity,
  err,
  moveFolderToActivity,
  serveActivity,
  setChannelActivities,
  supprimerLActivite,
  updateActivity,
  type UpdateActivityInput,
  updateFolderInActivity,
} from "@relvo/db";
import { revalidatePath } from "next/cache";
import { domainAction } from "@/lib/action-result";
import { ECHEC_DE_LA_SUPPRESSION } from "@/lib/construction";
import { revalidateTenantData } from "@/server/cached";
import { reconnectChannelAction } from "@/server/actions/channels";
import { fournisseurDe } from "@/server/courrier";
import { retourVersLActivite } from "@/server/courrier/retour";
import { effacerLesFichiersSupprimes } from "@/server/nettoyage";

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
 * SUPPRIME UNE ACTIVITÉ ET EFFACE TOUT CE QU'ELLE PORTE (`supprimerLActivite`,
 * journalisé avec son bilan) : ses dossiers, ses sujets, leurs tâches, ses
 * instructions, les conversations qui lui tiennent, ses contacts — et les
 * messageries qui ne servent qu'elle, déconnectées ICI chez leur fournisseur :
 * le domaine ne connaît pas le transport. Rien ne se déplace : qui veut garder
 * quelque chose le déplace avant.
 */
export async function supprimerLActiviteAction(
  id: string,
): Promise<ActionResult<{ nom: string }>> {
  let r: ActionResult<Awaited<ReturnType<typeof supprimerLActivite>>>;
  try {
    r = await domainAction((db) => supprimerLActivite(db, id));
  } catch (e) {
    // L'écran le dit au lieu de se casser (PITFALLS #96).
    console.error("[activites] suppression en échec", id, e);
    return err("INVALID_STATE", ECHEC_DE_LA_SUPPRESSION);
  }
  if (!r.ok) return r;
  // Les fichiers effacés quittent le stockage tout de suite, après la réponse.
  effacerLesFichiersSupprimes();
  for (const boite of r.data.retirees) {
    if (!boite.externalAccountId) continue;
    // Au mieux, hors transaction : la boîte est déjà retirée de Relvo.
    try {
      const fournisseur = await fournisseurDe(boite.provider);
      await fournisseur.supprimerCompte(
        boite.externalAccountId,
        boite.connectionData,
      );
    } catch (e) {
      console.error("[activites] messagerie non déconnectée", boite.id, e);
    }
  }
  relireLesDossiers();
  // Tout ce qui portait sa couleur, ses conversations, ses contacts : tout se relit.
  revalidatePath("/", "layout");
  // ⚠️ Ce que le domaine rend des messageries — leurs données de connexion —
  // ne sort pas d'ici : l'écran n'a besoin que du nom.
  return { ok: true, data: { nom: r.data.nom } };
}
