import {
  type TenantDb,
  getLatestChannelCatchup,
  isNeverConnected,
  lectureEstFinie,
  nomDeBoite,
  tachesRelevees,
} from "@relvo/db";
import type { BoiteReliee } from "@/components/parcours/relier-une-boite";
import { carteDepuisRattrapage } from "@/lib/carte-vivante";
import { activitesCochees } from "@/lib/parcours-boite";
import { AUCUNE_PROPOSITION } from "@/lib/propositions-de-lecture";
import { ceQueLaLectureADonne } from "@/server/lecture-donnee";
import { carteEnAttente } from "@/server/lecture-en-cours";

// CE QUE LE PARCOURS « RELIER UNE BOÎTE E-MAIL » LIT DU COMPTE (M46.5), une
// fois revenu de Google : la boîte que ce passage reliait — si elle l'est —,
// ce qu'elle sert déjà, où en est sa première lecture, les sujets que Relvo
// en a ouverts, et — la lecture finie — les dossiers qu'elle suggère.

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
  const finie = rattrapage ? lectureEstFinie(rattrapage) : false;
  const [donne, aFaire] = rattrapage
    ? await Promise.all([
        ceQueLaLectureADonne(db, rattrapage),
        db.task.count({ where: tachesRelevees(rattrapage) }),
      ])
    : [{ sujets: [], propositions: AUCUNE_PROPOSITION }, 0];
  return {
    id: canal.id,
    nom: nomDeBoite(canal),
    cochees: activitesCochees({
      servies: canal.activities.map((a) => a.activityId),
      voulue: e.voulue,
      toutes: e.activites,
    }),
    lecture: rattrapage
      ? carteDepuisRattrapage(rattrapage, null)
      : // Le retour de Google vient d'avoir lieu : la lecture naît à l'instant.
        carteEnAttente(null),
    finie,
    sujets: donne.sujets,
    aFaire,
    propositions: donne.propositions,
  };
}
