import type { LanguageModel } from "ai";
import {
  garderLAnalyse,
  logAiSolicitation,
  matiereDeLAnalyse,
  type TenantDb,
} from "@relvo/db";
import {
  CONSIGNE_D_ANALYSE,
  matiereEnClair,
  SortieAnalyse,
  sujetsDesignes,
} from "../analyse/consignes";
import { extract } from "../client";
import { NIVEAU_RETENU } from "../config";

// L'ANALYSE D'UNE LECTURE (M46.5, 05 §9.6) — quand Relvo a fini de lire une
// boîte, il relit ce qu'il a trouvé et propose d'ajuster l'activité qu'elle
// sert : des dossiers à ajouter — avec les sujets qui y entreraient — ou à
// retirer, des mots à ajouter ou à retirer à son métier. UN appel, une fois par lecture, juste avant qu'elle se close —
// l'écran qui la regarde voit ainsi la fin et ses propositions ensemble.
//
// Le modèle PROPOSE ; le domaine passe ce qu'il rend au crible du compte
// (`garderLAnalyse`) ; le dirigeant prend, ou non, chaque proposition. Rien
// ne se crée d'ici.
//
// Un échec ne retient pas la lecture : elle se clôt sans proposition, et les
// dossiers que ses sujets appelaient se proposent quand même.

export type IssueDAnalyse = "analysee" | "rien-a-analyser" | "echec";

export async function analyserLaLecture(args: {
  db: TenantDb;
  accountId: string;
  lectureId: string;
  /** Tests uniquement : un modèle simulé. */
  modele?: LanguageModel;
}): Promise<{ issue: IssueDAnalyse; coutEur: number }> {
  const { db, accountId, lectureId } = args;
  try {
    // Une boîte partagée, une lecture trop mince : pas de quoi le dire.
    const matiere = await matiereDeLAnalyse(db, lectureId);
    if (!matiere) return { issue: "rien-a-analyser", coutEur: 0 };
    const { sortie, mesure } = await extract<SortieAnalyse>({
      sollicitation: "analyse-de-lecture",
      schema: SortieAnalyse,
      nomSchema: "analyse-de-lecture",
      system: CONSIGNE_D_ANALYSE,
      prompt: matiereEnClair(matiere),
      reasoning: NIVEAU_RETENU.extraction,
      cacheCle: accountId,
      modele: args.modele,
    });
    // Un coût est un coût, même si la suite échoue.
    await logAiSolicitation(db, mesure);
    await garderLAnalyse(db, lectureId, matiere.activite.id, {
      constat: sortie.constat.slice(0, 400),
      // Chaque dossier à ajouter garde les sujets que le modèle y désigne.
      dossiersAAjouter: sortie.dossiers_a_ajouter.slice(0, 12).flatMap((p) =>
        propres([p]).map((propre) => ({
          ...propre,
          sujets: sujetsDesignes(p.sujets, matiere.sujets),
        })),
      ),
      dossiersARetirer: propres(sortie.dossiers_a_retirer),
      motsAAjouter: propres(sortie.mots_a_ajouter),
      motsARetirer: propres(sortie.mots_a_retirer),
    });
    return { issue: "analysee", coutEur: mesure.cout.eur };
  } catch (e) {
    console.error("[ia] analyse de lecture interrompue", { lectureId }, e);
    return { issue: "echec", coutEur: 0 };
  }
}

/** Ce que le modèle rend, borné avant d'entrer dans le domaine. */
function propres(liste: { nom: string; raison: string }[]) {
  return liste
    .map((p) => ({
      nom: p.nom.trim().slice(0, 60),
      raison: p.raison.trim().slice(0, 200),
    }))
    .filter((p) => p.nom !== "")
    .slice(0, 12);
}
