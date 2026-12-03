import type { OrigineSujet } from "./contexte";
import {
  NATURES_DE_BRUIT,
  type NatureLecture,
  type SortieLecture,
  type TacheLecture,
} from "./schema";

// LE CODE DÉCIDE (M31.9) — une fonction PURE applique les réponses du modèle
// aux cinq questions. Les trois premières disent où va le message, et chacune
// n'est écoutée que si la précédente a échoué :
//
//   1. CONTINUITÉ — forte sur l'actualité, LIEN CITÉ, il entre dans le sujet
//      de l'actualité ; sinon — la continuité n'est pas forte, ou l'actualité
//      n'a pas de sujet — un sujet précédent de la conversation, sur preuve :
//      il emporte alors les messages de l'actualité sans sujet qu'il reprend ;
//   2. LIAISON — sinon un sujet ouvert ailleurs, quand le lien est fort et que
//      la chose commune est nommée ;
//   3. OUVERTURE — sinon un nouveau sujet, s'il le mérite.
//   Sinon le message reste sans sujet : sa tâche éventuelle vit dans la
//   conversation.
//
// L'ACTION et la RÉSOLUTION valent pour tout message. Une conversation
// personnelle ou indésirable n'ouvre ni ne rejoint aucun sujet, et ne crée
// aucune tâche. Rien n'est écrit ici : la fonction rend ce qu'il faut faire.

export type CheminLecture =
  /** Il continue l'actualité, et entre dans son sujet. */
  | "entre-c0"
  /** Il reprend un sujet précédent de la conversation. */
  | "entre-precedent"
  /** Il rejoint le sujet où sont déjà les messages de son fil d'e-mails. */
  | "entre-fil"
  /** Il parle de la même chose qu'un sujet ouvert ailleurs. */
  | "entre-liaison"
  | "nouveau"
  /** Un nouveau sujet, marqué « proche de » un autre. */
  | "nouveau-proche"
  /** Un nouveau sujet né d'une actualité sans sujet : il emporte ses messages. */
  | "nouveau-actualite"
  | "sans-sujet";

/**
 * Pourquoi un lien que le modèle dit « fort » ne rattache pas — la décision le
 * garde, pour que la liaison se règle sur des faits et non sur un compte brut.
 */
export type LienEcarte =
  /** Il ne désigne aucun sujet qui lui a été montré. */
  | "reference-inconnue"
  /** Il désigne le sujet de l'actualité : c'est la continuité qui en juge. */
  | "sujet-de-l-actualite"
  /** La chose commune n'est pas nommée. */
  | "chose-non-nommee"
  | "creux"
  /** La conversation est personnelle ou indésirable. */
  | "nature"
  /** Une continuité forte avec l'actualité, ou un sujet précédent, l'emporte. */
  | "continuite"
  | "precedent";

export type EntreeDecision<S extends { etat: "open" | "validated" }, T> = {
  /** La nature tenue par la conversation, ou null si elle n'en a pas encore. */
  natureTenue: NatureLecture | null;
  /** La conversation a une actualité : sans elle, la continuité n'est pas posée. */
  aActualite: boolean;
  sujetActu: S | null;
  /** Ce que le contexte a montré (`contexteLecture`). */
  listes: ReadonlyMap<string, S>;
  origine: ReadonlyMap<string, OrigineSujet>;
  tacheDe: ReadonlyMap<string, T>;
  /**
   * Les titres de TOUTES les tâches ouvertes de la conversation — pas
   * seulement celles qui ont été montrées : une tâche déjà ouverte n'est
   * jamais recréée, même quand le modèle l'oublie.
   */
  tachesOuvertes?: readonly string[];
  sortie: SortieLecture;
};

export type DecisionLecture<S, T> = {
  chemin: CheminLecture;
  /** Le sujet EXISTANT que le message rejoint, ou null. */
  sujet: S | null;
  /** Le sujet à OUVRIR, ou null. */
  ouvre: {
    titre: string | null;
    dossier: string | null;
    critere: SortieLecture["critere"];
    /** Le sujet dont il est « proche » — un lien faible, qui ne rattache pas. */
    procheDe: S | null;
    /** Un nom libre, quand aucun dossier du compte ne convient. */
    dossierPropose: string | null;
    /** Les clés d'étiquettes rendues — le domaine ne garde que celles du registre. */
    etiquettes: string[];
    /** Ce qui manque à Relvo pour bien suivre ce sujet. */
    question: string | null;
  } | null;
  /** La preuve gardée avec le rattachement : le lien cité, ou la chose commune nommée. */
  preuve: string | null;
  /** Le modèle a dit le lien « fort » et le message n'entre pas par la liaison : pourquoi. */
  lienEcarte: LienEcarte | null;
  /** La continuité avec l'actualité est forte : l'actualité se prolonge, sinon une autre commence. */
  forte: boolean;
  /** Le sujet rejoint ou ouvert emporte les messages de l'actualité sans sujet qu'il continue. */
  emporteActualite: boolean;
  /** La nature de la conversation après cette lecture : la tenue, sinon celle que le modèle pose. */
  nature: NatureLecture;
  /** Les tâches à créer — aucune pour un message creux. */
  taches: TacheLecture[];
  reglees: T[];
  sansObjet: T[];
  /** Un sujet validé se rouvre : une tâche y naît. */
  rouvre: boolean;
  /** Le sujet rejoint est proposé à la validation : plus rien n'y est attendu. */
  sujetRegle: boolean;
  /**
   * Où en est le sujet rejoint ou ouvert (M31.12) : en cours, ou en attente
   * d'un tiers NOMMÉ — une attente sans dire de qui n'est pas posée. Null sans
   * sujet, pour un message creux, et quand le sujet est dit réglé.
   */
  attente: { enAttente: boolean; de: string | null } | null;
  /** La chose presse : le sujet rejoint ou ouvert passe en priorité. Null sans sujet. */
  urgent: boolean | null;
  /** L'interlocuteur tel que les messages le donnent à lire, ou null. */
  contact: SortieLecture["contact"];
  /** Le modèle dit que cela mérite un sujet, et rien ne s'y oppose. */
  merite: boolean;
  /** Un « rien à faire » de bruit, sans sujet ni tâche : il allonge la série d'ignorance. */
  rienASur: boolean;
};

/** La référence d'un sujet dans ce que le modèle écrit, ou null. */
export function referenceDans(texte: string | null): string | null {
  return texte?.match(/(SUB-\d+|N-\d+)/)?.[1] ?? null;
}

/** Les identifiants de tâche (« T1 ») d'une liste rendue par le modèle, sans doublon. */
export function identifiantsDeTaches(liste: readonly string[]): string[] {
  return [
    ...new Set(
      liste.map((x) => x.match(/T\d+/)?.[0]).filter((x): x is string => !!x),
    ),
  ];
}

/** Un titre de tâche ramené à ce qui le distingue : sans casse, sans accents, sans ponctuation. */
export function titreNorme(titre: string): string {
  return titre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function deciderLecture<S extends { etat: "open" | "validated" }, T>(
  e: EntreeDecision<S, T>,
): DecisionLecture<S, T> {
  const s = e.sortie;
  const nature = e.natureTenue ?? s.nature;
  const peutSuivre = nature !== "personnel" && nature !== "indesirable";
  // Forte seulement sur un lien cité, et jamais sans actualité.
  const forte = s.continuite === "forte" && e.aActualite && !!s.lien?.trim();
  const sujetActu = e.sujetActu;

  const merite = s.merite_sujet && peutSuivre && !s.creux;
  const prec =
    s.precedent && s.preuve_precedent
      ? (e.listes.get(referenceDans(s.precedent) ?? "") ?? null)
      : null;
  // Un précédent n'est jamais un candidat de la liaison montré par ailleurs.
  const refPrec = prec ? referenceDans(s.precedent) : null;
  const precValide =
    !!prec && prec !== sujetActu && e.origine.get(refPrec ?? "") !== "liaison";
  const lie = s.liaison_sujet
    ? (e.listes.get(referenceDans(s.liaison_sujet) ?? "") ?? null)
    : null;
  const lienFort =
    !!lie &&
    lie !== sujetActu &&
    s.liaison_force === "fort" &&
    !!s.liaison_commun;
  const continueSansSujet = forte && !sujetActu;

  let chemin: CheminLecture = "sans-sujet";
  let sujet: S | null = null;
  let ouvre: DecisionLecture<S, T>["ouvre"] = null;
  let preuve: string | null = null;
  let emporteActualite = false;
  const nouveau = (procheDe: S | null) => ({
    titre: s.titre_sujet,
    dossier: s.dossier,
    critere: s.critere,
    procheDe,
    dossierPropose: s.dossier?.trim()
      ? null
      : s.dossier_propose?.trim() || null,
    etiquettes: [...new Set(s.etiquettes.map((e) => e.trim()))].filter(Boolean),
    question: s.question?.trim() || null,
  });

  if (s.creux) {
    // Un message creux n'entre que s'il prolonge une actualité portée par un sujet.
    if (forte && sujetActu && peutSuivre) {
      sujet = sujetActu;
      chemin = "entre-c0";
      preuve = s.lien;
    }
  } else if (forte && sujetActu && peutSuivre) {
    sujet = sujetActu;
    chemin = "entre-c0";
    preuve = s.lien;
  } else if (precValide && peutSuivre) {
    // Ici la continuité n'est pas forte, ou l'actualité n'a pas de sujet.
    sujet = prec;
    chemin =
      e.origine.get(refPrec ?? "") === "fil" ? "entre-fil" : "entre-precedent";
    preuve = s.preuve_precedent;
    emporteActualite = continueSansSujet;
  } else if (lienFort && peutSuivre) {
    sujet = lie;
    chemin = "entre-liaison";
    preuve = s.liaison_commun;
    emporteActualite = continueSansSujet;
  } else if (merite) {
    if (continueSansSujet) {
      ouvre = nouveau(null);
      chemin = "nouveau-actualite";
      emporteActualite = true;
    } else {
      const proche =
        lie && s.liaison_force === "faible"
          ? lie
          : s.continuite === "faible"
            ? sujetActu
            : null;
      ouvre = nouveau(proche);
      chemin = proche ? "nouveau-proche" : "nouveau";
    }
  }

  let lienEcarte: LienEcarte | null = null;
  if (s.liaison_force === "fort" && chemin !== "entre-liaison") {
    lienEcarte = !lie
      ? "reference-inconnue"
      : lie === sujetActu
        ? "sujet-de-l-actualite"
        : !s.liaison_commun
          ? "chose-non-nommee"
          : s.creux
            ? "creux"
            : !peutSuivre
              ? "nature"
              : chemin === "entre-c0"
                ? "continuite"
                : "precedent";
  }

  // Résolution : une tâche réglée ne peut pas être en même temps sans objet.
  const reglees = identifiantsDeTaches(s.taches_reglees)
    .map((k) => e.tacheDe.get(k))
    .filter((t): t is T => t !== undefined);
  const sansObjet = identifiantsDeTaches(s.taches_sans_objet)
    .map((k) => e.tacheDe.get(k))
    .filter((t): t is T => t !== undefined && !reglees.includes(t));

  // Action : une tâche suit son message. Jamais une tâche déjà ouverte, ni
  // deux fois la même dans une réponse — tenu ici, pas laissé au modèle.
  const dejaLa = new Set((e.tachesOuvertes ?? []).map(titreNorme));
  const taches =
    s.creux || !peutSuivre
      ? []
      : s.taches.filter((t) => {
          const cle = titreNorme(t.titre);
          if (!cle || dejaLa.has(cle)) return false;
          dejaLa.add(cle);
          return true;
        });
  const rejoint = sujet !== null || ouvre !== null;

  return {
    chemin,
    sujet,
    ouvre,
    preuve,
    lienEcarte,
    forte,
    emporteActualite,
    nature,
    taches,
    reglees,
    sansObjet,
    rouvre: !!sujet && sujet.etat === "validated" && taches.length > 0,
    sujetRegle: s.etat_sujet === "regle" && rejoint,
    attente:
      !rejoint || s.creux || s.etat_sujet === "regle"
        ? null
        : s.etat_sujet !== "en_attente"
          ? { enAttente: false, de: null }
          : s.attente?.trim()
            ? { enAttente: true, de: s.attente.trim() }
            : null,
    urgent: rejoint && !s.creux ? s.urgent : null,
    contact: peutSuivre && !s.creux ? s.contact : null,
    merite,
    rienASur:
      s.action === "rien_a_faire" &&
      NATURES_DE_BRUIT.includes(nature) &&
      !rejoint &&
      taches.length === 0,
  };
}
