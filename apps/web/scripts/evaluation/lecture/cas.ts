import { trancherActivite } from "@relvo/db/rangement-activite";
import { z } from "zod";
import {
  CRITERES_OUVERTURE,
  NATURES_LECTURE,
  SortieLecture,
  contexteLecture,
  deciderLecture,
  type CheminLecture,
  type CompteLecture,
  type DecisionLecture,
} from "../../../src/server/ia/lecture";

// LE JEU DE CAS ÉCRITS (M31.1) — huit situations qui tiennent les réponses
// attendues de la lecture : la palette, le dépannage, le RIB, la facture,
// l'attestation — et les trois issues de la liaison (M31.5) : le fil du
// transporteur (lien fort), les tarifs (lien nul), les livraisons de décembre
// (lien faible) (`jeu/lecture/cas.json`). Chaque cas
// porte l'état d'une conversation, le ou les nouveaux messages, la décision
// attendue — et une RÉPONSE TYPE du modèle, qui permet de vérifier la décision
// sans appel (les tests), à côté de la passe contre le vrai modèle (`--cas`).
//
// UNE BOÎTE PARTAGÉE (M36.6) a son jeu (`jeu/lecture/boite-partagee.json`) :
// un compte à deux activités sur la même boîte, et pour chaque cas l'activité
// où ce qui naît doit se ranger — tranchée par la règle du domaine
// (`trancherActivite`) depuis ce que le modèle nomme et les faits donnés.
// C'est la mesure que le rangement demande avant de passer en production.
//
// Aucune donnée de testeur : les noms sont ceux du jeu de démonstration.
// Module PUR — le fichier est lu par l'appelant.

const CHEMINS = [
  "entre-c0",
  "entre-precedent",
  "entre-fil",
  "entre-liaison",
  "nouveau",
  "nouveau-proche",
  "nouveau-actualite",
  "sans-sujet",
] as const satisfies readonly CheminLecture[];

const sujetSchema = z.object({
  ref: z.string(),
  titre: z.string(),
  resume: z.string(),
  etat: z.enum(["open", "validated"]),
  /** D'où la lecture le voit : le sujet de l'actualité, un précédent, celui du fil, ou un candidat de la liaison. */
  role: z.enum(["actualite", "precedent", "fil", "candidat"]),
  indices: z.array(z.string()).optional(),
});

export const casSchema = z.object({
  id: z.string(),
  ce_que_le_cas_tient: z.string(),
  conversation: z.object({
    genre: z.enum(["whatsapp", "email-personne", "email-fil"]),
    nom: z.string(),
    objet: z.string().nullable(),
    participants: z.number().int(),
    nature: z.enum(NATURES_LECTURE).nullable(),
  }),
  actualite: z
    .object({
      titre: z.string(),
      resume: z.string(),
      sujet: z.string().nullable(),
      at: z.iso.datetime(),
    })
    .nullable(),
  sujets: z.array(sujetSchema),
  taches: z.array(
    z.object({
      titre: z.string(),
      date: z.string().nullable(),
      heure: z.string().nullable().optional(),
      sujetRef: z.string().nullable(),
    }),
  ),
  messages: z.array(
    z.object({
      sens: z.enum(["incoming", "outgoing"]),
      nom: z.string().nullable(),
      objet: z.string().nullable(),
      texte: z.string(),
      pieces: z.array(
        z.object({ nom: z.string(), etiquette: z.string().nullable() }),
      ),
      at: z.iso.datetime(),
    }),
  ),
  /**
   * BOÎTE PARTAGÉE : ce que le système sait de l'activité, par son nom — celle
   * de l'interlocuteur, celle du dernier sujet de la conversation.
   */
  indices: z
    .object({ contact: z.string().nullable(), sujet: z.string().nullable() })
    .optional(),
  attendu: z.object({
    /** BOÎTE PARTAGÉE : l'activité où ce qui naît doit se ranger. */
    activite: z.string().optional(),
    /** Les chemins acceptés. */
    chemin: z.array(z.enum(CHEMINS)).min(1),
    /** La référence du sujet rejoint, ou null quand aucun sujet existant ne doit l'être. */
    sujet: z.string().nullable(),
    critere: z.array(z.enum(CRITERES_OUVERTURE)).optional(),
    /** Le sujet qui s'ouvre est marqué « proche de » l'un de ceux-ci. */
    procheDe: z.array(z.string()).optional(),
    tachesMin: z.number().int(),
    tachesMax: z.number().int(),
  }),
  /** Ce qu'un modèle qui lit bien répondrait — pour tenir la décision sans appel. */
  reponse: SortieLecture.extend({ activite: z.string().nullable().optional() }),
});
export type Cas = z.infer<typeof casSchema>;

export const jeuSchema = z.object({
  compte: z.object({
    dirigeant: z.string(),
    entreprise: z.string().nullable(),
    messageries: z.array(z.string()),
    secteurs: z.array(z.enum(["food", "construction", "other"])),
    dossiers: z.array(
      z.object({ nom: z.string(), description: z.string().nullable() }),
    ),
    instructions: z
      .array(z.object({ titre: z.string(), contenu: z.string() }))
      .default([]),
    /** Les activités de la boîte où tout le jeu se reçoit — plusieurs : elle est partagée. */
    activites: z
      .array(
        z.object({
          nom: z.string(),
          dossiers: z.array(z.string()),
          instructions: z
            .array(z.object({ titre: z.string(), contenu: z.string() }))
            .default([]),
        }),
      )
      .optional(),
  }),
  cas: z.array(casSchema),
});
export type Jeu = z.infer<typeof jeuSchema>;

type SujetDuCas = z.infer<typeof sujetSchema>;
type TacheDuCas = Cas["taches"][number] & { at: number };

/** Le compte du jeu, tel que la lecture lit celui d'un vrai compte. */
export function compteDuJeu(jeu: Jeu): CompteLecture {
  const { dossiers, instructions, ...compte } = jeu.compte;
  return { ...compte, domaines: dossiers, instructionsGenerales: instructions };
}

/** Le contexte de l'appel pour un cas — le même que celui d'une vraie conversation. */
export function contexteDuCas(jeu: Jeu, cas: Cas) {
  const role = (r: SujetDuCas["role"]) =>
    cas.sujets.filter((s) => s.role === r);
  const at = new Date(cas.messages.at(-1)!.at).getTime();
  return contexteLecture<SujetDuCas, TacheDuCas>({
    compte: compteDuJeu(jeu),
    conversation: cas.conversation,
    actualite: cas.actualite
      ? {
          titre: cas.actualite.titre,
          resume: cas.actualite.resume,
          at: new Date(cas.actualite.at).getTime(),
        }
      : null,
    sujetActu: role("actualite")[0] ?? null,
    precedents: role("precedent"),
    sujetDuFil: role("fil")[0] ?? null,
    candidats: role("candidat").map((s) => ({
      sujet: s,
      indices: s.indices ?? [],
    })),
    // Dans l'ordre du fichier : la première est la plus récente.
    taches: cas.taches.map((t, i) => ({ ...t, at: at - i })),
    messages: cas.messages,
    ...(cas.indices ? { indicesActivite: cas.indices } : {}),
    at,
  });
}

export type Verdict = {
  cas: string;
  juste: boolean;
  /** Ce qui ne correspond pas à l'attendu — vide quand le cas est juste. */
  ecarts: string[];
  chemin: CheminLecture;
  sujet: string | null;
  taches: number;
  /** BOÎTE PARTAGÉE : l'activité tranchée, et la preuve qui l'a fait. */
  activite?: { nom: string; preuve: string };
};

/** La boîte du jeu sert plusieurs activités : le modèle dit laquelle. */
export function boitePartagee(jeu: Jeu): boolean {
  return (jeu.compte.activites?.length ?? 0) > 1;
}

/** Décide un cas depuis une sortie du modèle, et la confronte à l'attendu. */
export function jugerLeCas(
  jeu: Jeu,
  cas: Cas,
  sortie: SortieLecture & { activite?: string | null },
): Verdict {
  const c = contexteDuCas(jeu, cas);
  const d: DecisionLecture<SujetDuCas, TacheDuCas> = deciderLecture({
    natureTenue: cas.conversation.nature,
    aActualite: cas.actualite !== null,
    sujetActu: cas.sujets.find((s) => s.role === "actualite") ?? null,
    listes: c.listes,
    origine: c.origine,
    tacheDe: c.tacheDe,
    tachesOuvertes: cas.taches.map((t) => t.titre),
    sortie,
  });
  const a = cas.attendu;
  const ecarts: string[] = [];
  if (!a.chemin.includes(d.chemin)) {
    ecarts.push(`chemin « ${d.chemin} », attendu ${a.chemin.join(" ou ")}`);
  }
  const rejoint = d.sujet?.ref ?? null;
  if (rejoint !== a.sujet) {
    ecarts.push(
      `sujet rejoint ${rejoint ?? "aucun"}, attendu ${a.sujet ?? "aucun"}`,
    );
  }
  if (
    a.critere &&
    d.ouvre &&
    (!d.ouvre.critere || !a.critere.includes(d.ouvre.critere))
  ) {
    ecarts.push(
      `critère « ${d.ouvre.critere} », attendu ${a.critere.join(" ou ")}`,
    );
  }
  if (a.procheDe) {
    const proche = d.ouvre?.procheDe?.ref ?? null;
    if (!proche || !a.procheDe.includes(proche)) {
      ecarts.push(
        `« proche de » ${proche ?? "aucun"}, attendu ${a.procheDe.join(" ou ")}`,
      );
    }
  }
  if (d.taches.length < a.tachesMin || d.taches.length > a.tachesMax) {
    ecarts.push(
      `${d.taches.length} tâche(s), attendu ${a.tachesMin === a.tachesMax ? a.tachesMin : `${a.tachesMin} à ${a.tachesMax}`}`,
    );
  }
  // L'activité : la règle du domaine, sur ce que le modèle nomme et les faits.
  const tranchee = trancherActivite({
    boite: boitePartagee(jeu) ? "partagee" : "une",
    candidates: (jeu.compte.activites ?? []).map((x) => ({
      id: x.nom,
      nom: x.nom,
    })),
    nommee: sortie.activite ?? null,
    duContact: cas.indices?.contact ? [cas.indices.contact] : [],
    desSujets: cas.indices?.sujet ? [cas.indices.sujet] : [],
  });
  if (a.activite && tranchee?.activityId !== a.activite) {
    ecarts.push(
      `activité « ${tranchee?.activityId ?? "aucune"} » (${tranchee?.preuve ?? "rien"}), attendu « ${a.activite} »`,
    );
  }
  return {
    cas: cas.id,
    juste: ecarts.length === 0,
    ecarts,
    chemin: d.chemin,
    sujet: rejoint,
    taches: d.taches.length,
    ...(tranchee
      ? { activite: { nom: tranchee.activityId, preuve: tranchee.preuve } }
      : {}),
  };
}
