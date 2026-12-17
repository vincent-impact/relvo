import type { AppliquerLectureInput } from "@relvo/db";
import { NATURE_EN_BASE } from "../schemas";
import { PLAFOND_TACHES, retenirTaches } from "../pipeline/proposition";
import type { CheminLecture, DecisionLecture } from "./decision";
import type { AvecActivite, SortieLecture } from "./schema";

// DE LA DÉCISION À L'ÉCRITURE (M31.9) — ce que le domaine écrira
// (`appliquerLecture`) d'une décision de la lecture. PUR : la décision dit où
// vont les messages, ceci la met dans la forme du domaine, et rien d'autre.
//
// Deux choses sont tenues ici :
//   · les tâches passent par la retenue du pipeline (`retenirTaches`) : les
//     règles de date, les décisions qui se répondent, le plafond — les mêmes
//     que pour toute tâche que Relvo propose ;
//   · un message creux n'écrit ni actualité ni résumé de sujet ;
//   · dans un GROUPE (M34.4), les numéros que Relvo donne deviennent des
//     messages : ceux qu'il désigne pour le sujet, et celui de chaque tâche.

/** Le chemin gardé avec un rattachement à un sujet EXISTANT. */
const CHEMIN_EN_BASE = {
  "entre-c0": "continuite",
  "entre-precedent": "precedent",
  "entre-fil": "fil",
  "entre-liaison": "liaison",
} as const satisfies Partial<Record<CheminLecture, string>>;

const nonVide = (t: string | null | undefined) => t?.trim() || null;

export function ecritureDeLecture<
  S extends { id: string; etat: "open" | "validated" },
  T extends { id: string },
>(a: {
  conversationId: string;
  /** Les messages lus, dans l'ordre. */
  messageIds: string[];
  /** Le titre de l'actualité courante : celui d'un sujet à ouvrir, quand le modèle n'en donne aucun. */
  titreActualite: string | null;
  /**
   * GROUPE : les messages MONTRÉS au modèle, dans l'ordre de leur numéro — le
   * message n° k est `montres[k - 1]`. Absent hors d'un groupe.
   */
  montres?: readonly string[];
  sortie: AvecActivite<SortieLecture>;
  decision: DecisionLecture<S, T>;
}): AppliquerLectureInput {
  const { sortie: s, decision: d } = a;
  const ecarts: string[] = [];
  const messageDuNumero = (n: number | null | undefined) =>
    typeof n === "number" ? (a.montres?.[n - 1] ?? null) : null;
  // La retenue peut écarter une tâche : chacune retrouve son message par son
  // titre, la première du nom — celle que la retenue garde.
  const messageDeLaTache = new Map<string, string | null>();
  for (const t of d.taches) {
    const titre = nonVide(t.titre)?.slice(0, 300);
    if (titre && !messageDeLaTache.has(titre)) {
      messageDeLaTache.set(titre, messageDuNumero(t.message));
    }
  }
  const taches = retenirTaches(
    d.taches.map((t) => ({ ...t, provenance: null })),
    { precedents: [], instructions: [], documents: [] },
    { plafond: PLAFOND_TACHES },
    ecarts,
  );
  const actualite =
    !s.creux && nonVide(s.actualite?.titre)
      ? {
          title: s.actualite!.titre,
          summary: nonVide(s.actualite!.resume) ?? s.actualite!.titre,
        }
      : null;

  let rattachement: AppliquerLectureInput["rattachement"] = null;
  if (d.sujet && d.chemin in CHEMIN_EN_BASE) {
    rattachement = {
      vers: "sujet",
      subjectId: d.sujet.id,
      chemin: CHEMIN_EN_BASE[d.chemin as keyof typeof CHEMIN_EN_BASE],
      preuve: d.preuve ?? "",
      emporteActualite: d.emporteActualite,
      rouvre: d.rouvre,
      regle: d.sujetRegle,
    };
  } else if (d.ouvre) {
    rattachement = {
      vers: "nouveau",
      title: (
        nonVide(d.ouvre.titre) ??
        actualite?.title ??
        nonVide(a.titreActualite) ??
        "Sans titre"
      ).slice(0, 200),
      folderName: nonVide(d.ouvre.dossier)?.slice(0, 200) ?? null,
      critere: d.ouvre.critere,
      procheDeId: d.ouvre.procheDe?.id ?? null,
      emporteActualite: d.emporteActualite,
      proposedFolder: d.ouvre.dossierPropose?.slice(0, 120) ?? null,
    };
  }

  return {
    conversationId: a.conversationId,
    messageIds: a.messageIds,
    designatedMessageIds: d.designes
      ? d.designes
          .map((n) => messageDuNumero(n))
          .filter((id): id is string => !!id)
      : null,
    nature: NATURE_EN_BASE[d.nature],
    // BOÎTE PARTAGÉE : l'activité que Relvo nomme — un indice, le domaine tranche.
    ...(s.activite !== undefined
      ? { activite: nonVide(s.activite)?.slice(0, 200) ?? null }
      : {}),
    forte: d.forte,
    lienActualite: d.forte ? (nonVide(s.lien)?.slice(0, 500) ?? null) : null,
    rattachement,
    actualite,
    resumeSujet:
      rattachement && !s.creux ? (nonVide(s.resume_sujet) ?? null) : null,
    tasks: taches.map((t) => ({
      title: t.titre,
      kind: t.type,
      startDate: t.date,
      startTime: t.heure,
      endDate: t.dateFin,
      endTime: t.heureFin,
      reason: t.raison,
      decisions: t.decisions,
      ...(d.designes
        ? { messageId: messageDeLaTache.get(t.titre) ?? null }
        : {}),
    })),
    priority:
      rattachement && d.urgent !== null
        ? d.urgent
          ? "urgent"
          : "normal"
        : null,
    attente: rattachement
      ? d.attente && { ...d.attente, de: d.attente.de?.slice(0, 500) ?? null }
      : null,
    contact: d.contact
      ? {
          firstName: nonVide(d.contact.prenom)?.slice(0, 120) ?? null,
          lastName: nonVide(d.contact.nom)?.slice(0, 120) ?? null,
          company: nonVide(d.contact.entreprise)?.slice(0, 200) ?? null,
          role: d.contact.role,
          phone: nonVide(d.contact.telephone)?.slice(0, 60) ?? null,
          email: nonVide(d.contact.email)?.slice(0, 320) ?? null,
        }
      : null,
    completedTaskIds: d.reglees.map((t) => t.id),
    obsoleteTaskIds: d.sansObjet.map((t) => t.id),
    rienASur: d.rienASur,
    proposal: {
      ...s,
      chemin: d.chemin,
      lienEcarte: d.lienEcarte,
      ecarts,
    },
  };
}
