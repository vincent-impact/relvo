import { z } from "zod";

// LA FORME D'UNE ANALYSE DE LECTURE (`analyse-de-lecture.ts`) — ce que la ligne
// d'une lecture garde, et comment on le relit. À part, sans rien d'autre :
// l'annonce de la fin d'une lecture (`questions.ts`) la lit aussi.

const propose = z.object({
  nom: z.string().trim().min(1).max(60),
  raison: z.string().trim().max(200),
});

/**
 * Un sujet que Relvo désigne pour un dossier à ajouter, et OÙ IL ÉTAIT quand il
 * l'a désigné : s'il a bougé depuis, c'est le dirigeant qui l'a rangé — il ne
 * se déplace plus.
 */
const designe = z.object({
  id: z.uuid(),
  dossier: z.uuid().nullable(),
});

/** Un dossier à ajouter, avec les sujets qui y entreraient. */
const dossierAAjouter = propose.extend({
  sujets: z.array(designe).max(40).default([]),
});

/** Ce que la ligne de la lecture garde. */
export const analyseDeLectureSchema = z.object({
  activityId: z.uuid(),
  /** Une phrase : ce que Relvo a compris de l'activité. */
  constat: z.string().trim().max(400),
  dossiersAAjouter: z.array(dossierAAjouter).max(12),
  dossiersARetirer: z.array(propose).max(12),
  motsAAjouter: z.array(propose).max(12),
  motsARetirer: z.array(propose).max(12),
});
export type AnalyseDeLecture = z.infer<typeof analyseDeLectureSchema>;

/** L'analyse gardée, relue sans lui faire confiance ; null s'il n'y en a pas. */
export function lireLAnalyse(brut: unknown): AnalyseDeLecture | null {
  const lu = analyseDeLectureSchema.safeParse(brut);
  return lu.success ? lu.data : null;
}

/** L'analyse garde-t-elle de quoi proposer ? */
export function analyseDitQuelqueChose(brut: unknown): boolean {
  const a = lireLAnalyse(brut);
  return a
    ? a.dossiersAAjouter.length +
        a.dossiersARetirer.length +
        a.motsAAjouter.length +
        a.motsARetirer.length >
        0
    : false;
}
