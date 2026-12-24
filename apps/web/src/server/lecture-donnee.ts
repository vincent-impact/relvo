import {
  type TenantDb,
  enrichSubjects,
  propositionsDeLecture,
} from "@relvo/db";
import {
  type SubjectRowData,
  toSubjectRowData,
} from "@/components/shared/subject-row";
import type { PropositionsDeLaLecture } from "@/lib/propositions-de-lecture";

// CE QU'UNE LECTURE A DONNÉ, pour les écrans qui le montrent — le dernier
// écran de « Relier une boîte e-mail » et l'annonce de la fin d'une lecture,
// dans son échange : les sujets qu'elle a ouverts, et — finie — ce qu'elle
// propose pour l'activité (`propositionsDeLecture`, dans le domaine). Lu une
// fois, ici : les deux écrans disent la même chose.

/** Les sujets montrés sous une lecture : les plus récents. */
export const SUJETS_DE_LA_LECTURE = 5;

export type LectureDonnee = {
  /** Les sujets ouverts depuis qu'elle lit, les plus récents d'abord. */
  sujets: SubjectRowData[];
  /** Ce qu'elle propose ; rien tant qu'elle n'a pas fini — le domaine le tient. */
  propositions: PropositionsDeLaLecture;
};

export async function ceQueLaLectureADonne(
  db: TenantDb,
  lecture: { id: string; requestedAt: Date },
): Promise<LectureDonnee> {
  const [nes, propositions] = await Promise.all([
    // Les sujets ouverts depuis que la lecture a été demandée : ceux de son
    // échange, les plus récents d'abord.
    db.subject.findMany({
      where: {
        createdAt: { gte: lecture.requestedAt },
        status: { in: ["open", "validated"] },
      },
      orderBy: { createdAt: "desc" },
      take: SUJETS_DE_LA_LECTURE,
    }),
    propositionsDeLecture(db, lecture.id),
  ]);
  return {
    sujets: (await enrichSubjects(db, nes)).map(toSubjectRowData),
    propositions,
  };
}
