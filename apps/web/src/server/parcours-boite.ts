import {
  type TenantDb,
  boiteCourte,
  enrichTasks,
  getLatestChannelCatchup,
  isNeverConnected,
} from "@relvo/db";
import type { BoiteReliee } from "@/components/parcours/relier-une-boite";
import { carteDepuisRattrapage } from "@/components/shared/carte-vivante";
import { activitesCochees } from "@/lib/parcours-boite";
import { toTaskItemData } from "@/lib/task-item-data";
import { carteEnAttente } from "@/server/lecture-en-cours";

// CE QUE LE PARCOURS « RELIER UNE BOÎTE E-MAIL » LIT DU COMPTE (M46.5), une
// fois revenu de Google : la boîte que ce passage reliait — si elle l'est —,
// ce qu'elle sert déjà, où en est sa première lecture, et les premières
// tâches que Relvo en a tirées.

/** Les tâches montrées sous la lecture ; le reste est sur l'accueil. */
const PREMIERES_TACHES = 3;

/**
 * La boîte du passage en cours ; `null` tant qu'elle n'est pas reliée chez son
 * fournisseur — un canal préparé puis laissé en route n'est pas une boîte
 * (`PITFALLS.md` #70) — ou qu'elle a été retirée depuis.
 */
export async function boiteDuParcours(
  db: TenantDb,
  e: {
    channelId: string | null;
    /** L'activité d'où le parcours est parti. */
    voulue: string | null;
    activites: readonly { id: string }[];
  },
): Promise<BoiteReliee | null> {
  if (!e.channelId) return null;
  const canal = await db.channel.findFirst({
    where: { id: e.channelId, type: "email" },
    select: {
      id: true,
      type: true,
      identifier: true,
      config: { select: { externalAccountId: true } },
      activities: { select: { activityId: true } },
    },
  });
  if (!canal || isNeverConnected(canal)) return null;

  const rattrapage = await getLatestChannelCatchup(db, canal.id);
  // Les tâches nées depuis que la lecture a été demandée, dans l'ordre où
  // Relvo les a relevées : ce sont « les premières ».
  const nees = rattrapage
    ? await db.task.findMany({
        where: {
          status: "open",
          sourceActor: "ai",
          createdAt: { gte: rattrapage.requestedAt },
        },
        orderBy: { createdAt: "asc" },
        take: PREMIERES_TACHES,
      })
    : [];
  return {
    id: canal.id,
    courte: boiteCourte(canal),
    cochees: activitesCochees({
      servies: canal.activities.map((a) => a.activityId),
      voulue: e.voulue,
      toutes: e.activites,
    }),
    lecture: rattrapage
      ? carteDepuisRattrapage(rattrapage, null)
      : // Le retour de Google vient d'avoir lieu : la lecture naît à l'instant.
        carteEnAttente(null),
    taches: (await enrichTasks(db, nees)).map(toTaskItemData),
  };
}
