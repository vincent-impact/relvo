import type { LanguageModel } from "ai";
import { extract, type ResultatIa } from "../client";
import { NIVEAU_RETENU } from "../config";
import { prefixeStable, type Contexte } from "../contexte/profils";
import {
  SortieLecture,
  SortieLectureActivites,
  SortieLectureGroupe,
  SortieLectureGroupeActivites,
  type AvecActivite,
} from "./schema";

// UNE LECTURE, UN APPEL (M31.2) — le seul endroit où la lecture sollicite le
// modèle : le tier de l'extraction (ses sorties écrivent sans revue humaine),
// le raisonnement minimal, le cache ADRESSÉ par le compte comme tous les
// autres appels, et la taille de la partie fixe rendue avec la mesure — c'est
// ce qui rend visible un cache silencieusement cassé (`05 §10.5`).
//
// Sur une BOÎTE PARTAGÉE (M36.6), la sortie porte un champ de plus, l'activité :
// l'appelant le dit (`partagee`), d'après ce que le contexte a assemblé.
//
// Reçu ou envoyé, e-mail ou salve : le même appel. Rien n'est écrit ici, ni
// décision ni journal — l'appelant consigne la mesure et applique la décision
// (`./decision`).
//
// ⚠️ Deux appelants : le banc d'essai (`eval:lecture`), et la lecture en
// production (`../pipeline/lecture`), qui ne tourne que pour un compte basculé.

export async function lireMessages(args: {
  /** L'identifiant du compte : la clé de cache. */
  compteId: string;
  /** L'appel assemblé par `contexteLecture`. */
  contexte: Contexte;
  /** Sans latence exigée — le rattrapage : tarif différé du fournisseur. */
  lot?: boolean;
  /** Le banc d'essai se nomme lui-même au compteur. */
  sollicitation?: "lecture" | "banc-essai";
  abortSignal?: AbortSignal;
  /** La boîte sert plusieurs activités : la sortie nomme celle des messages. */
  partagee?: boolean;
  /** Tests uniquement : un modèle simulé. */
  modele?: LanguageModel;
}): Promise<ResultatIa<AvecActivite<SortieLecture>>> {
  return extract<AvecActivite<SortieLecture>>({
    sollicitation: args.sollicitation ?? "lecture",
    schema: args.partagee ? SortieLectureActivites : SortieLecture,
    nomSchema: args.partagee ? "lecture-activites" : "lecture",
    system: args.contexte.system,
    prompt: args.contexte.prompt,
    reasoning: NIVEAU_RETENU.extraction,
    cacheCle: args.compteId,
    prefixeStable: prefixeStable(args.contexte),
    lot: args.lot ?? false,
    abortSignal: args.abortSignal,
    modele: args.modele,
  });
}

/**
 * LA LECTURE D'UN GROUPE (M34.1) — le même appel, avec la sortie d'un groupe :
 * les messages désignés, et le message de chaque tâche. Le contexte porte déjà
 * la consigne du groupe (`contexteLecture`).
 *
 * Deux appelants : la lecture d'un groupe en production
 * (`../pipeline/lecture-groupe`, M34.4), et le banc d'essai
 * (`eval:lecture --groupes`).
 */
export async function lireGroupe(args: {
  compteId: string;
  contexte: Contexte;
  /** Sans latence exigée — les lectures du matin et de la mi-journée. */
  lot?: boolean;
  sollicitation?: "lecture" | "banc-essai";
  abortSignal?: AbortSignal;
  /** La boîte sert plusieurs activités : la sortie nomme celle des messages. */
  partagee?: boolean;
  /** Tests uniquement : un modèle simulé. */
  modele?: LanguageModel;
}): Promise<ResultatIa<AvecActivite<SortieLectureGroupe>>> {
  return extract<AvecActivite<SortieLectureGroupe>>({
    sollicitation: args.sollicitation ?? "lecture",
    schema: args.partagee ? SortieLectureGroupeActivites : SortieLectureGroupe,
    nomSchema: args.partagee ? "lecture-groupe-activites" : "lecture-groupe",
    system: args.contexte.system,
    prompt: args.contexte.prompt,
    reasoning: NIVEAU_RETENU.extraction,
    cacheCle: args.compteId,
    prefixeStable: prefixeStable(args.contexte),
    lot: args.lot ?? false,
    abortSignal: args.abortSignal,
    modele: args.modele,
  });
}
