import {
  type TenantDb,
  dossiersSuggeres,
  enrichSubjects,
  getLatestChannelCatchup,
  isNeverConnected,
  lectureEstFinie,
  nomDeBoite,
  tachesRelevees,
} from "@relvo/db";
import { toSubjectRowData } from "@/components/shared/subject-row";
import type { BoiteReliee } from "@/components/parcours/relier-une-boite";
import { carteDepuisRattrapage } from "@/lib/carte-vivante";
import { activitesCochees } from "@/lib/parcours-boite";
import { carteEnAttente } from "@/server/lecture-en-cours";

// CE QUE LE PARCOURS « RELIER UNE BOÎTE E-MAIL » LIT DU COMPTE (M46.5), une
// fois revenu de Google : la boîte que ce passage reliait — si elle l'est —,
// ce qu'elle sert déjà, où en est sa première lecture, les sujets que Relvo
// en a ouverts, et — la lecture finie — les dossiers qu'elle suggère.

/** Les sujets montrés sous la lecture : les plus récents. */
export const SUJETS_DE_LA_LECTURE = 5;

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
  const [nes, aFaire, dossiers] = rattrapage
    ? await Promise.all([
        // Les sujets ouverts depuis que la lecture a été demandée : ceux de
        // son échange, les plus récents d'abord.
        db.subject.findMany({
          where: {
            createdAt: { gte: rattrapage.requestedAt },
            status: { in: ["open", "validated"] },
          },
          orderBy: { createdAt: "desc" },
          take: SUJETS_DE_LA_LECTURE,
        }),
        db.task.count({ where: tachesRelevees(rattrapage) }),
        // Ce qu'elle suggère ne se dit qu'à la fin : avant, la liste bougerait
        // sous le doigt à chaque sujet ouvert.
        finie ? dossiersSuggeres(db, rattrapage) : [],
      ])
    : [[], 0, []];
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
    sujets: (await enrichSubjects(db, nes)).map(toSubjectRowData),
    aFaire,
    dossiers,
  };
}
