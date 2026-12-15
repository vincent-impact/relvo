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
//
// DANS UN GROUPE (M34.1), quatre règles de plus :
//   · seuls les messages que Relvo DÉSIGNE entrent dans le sujet rejoint ou
//     ouvert — et s'il n'en désigne aucun, rien n'est rangé : c'est la règle
//     de la preuve, appliquée aux messages ;
//   · un sujet n'emporte rien d'autre : pas l'actualité sans sujet, qui ferait
//     revenir ce qui n'a pas été désigné ;
//   · une tâche suit SON message : dans le sujet s'il est désigné, sinon
//     portée par la conversation ;
//   · à sa première lecture, un groupe personnel ou indésirable est ignoré
//     aussitôt ; ensuite, toute lecture hors du champ professionnel sans sujet
//     ni tâche allonge la série qui le fait taire.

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
  /** Dans un groupe : aucun message n'est désigné pour entrer dans le sujet. */
  | "sans-message-designe"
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
  /**
   * UN GROUPE : combien de nouveaux messages ont été montrés, numérotés de 1
   * à `montres` (`contexteLecture`). Absent hors d'un groupe.
   */
  groupe?: { montres: number };
  sortie: SortieLecture & { messages_du_sujet?: readonly number[] };
};

/** Une tâche que la décision retient — dans un groupe, avec le numéro du message qui la demande. */
export type TacheDecidee = TacheLecture & {
  /** GROUPE : le message qui la demande, s'il est de ceux montrés ; null sinon. Absent hors groupe. */
  message?: number | null;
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
  taches: TacheDecidee[];
  /**
   * GROUPE : les numéros des messages qui entrent dans le sujet rejoint ou
   * ouvert — vide sans sujet. Null hors groupe : tous les messages lus entrent.
   */
  designes: number[] | null;
  /** GROUPE : le modèle rejoignait ou ouvrait un sujet sans désigner aucun message — rien n'est rangé. */
  sansDesignation: boolean;
  /** GROUPE : sa première lecture le dit personnel ou indésirable — il est ignoré aussitôt. */
  ignorer: boolean;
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

  // Dans un groupe : seuls les messages désignés entrent, et rien d'autre.
  const g = e.groupe;
  let designes: number[] | null = null;
  let sansDesignation = false;
  if (g) {
    // Un sujet né d'une actualité sans sujet n'en emporte pas les messages :
    // c'est un nouveau sujet comme un autre.
    emporteActualite = false;
    if (chemin === "nouveau-actualite") chemin = "nouveau";
    designes = [...new Set(s.messages_du_sujet ?? [])]
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= g.montres)
      .sort((a, b) => a - b);
    if ((sujet || ouvre) && designes.length === 0) {
      sansDesignation = !s.creux;
      sujet = null;
      ouvre = null;
      preuve = null;
      chemin = "sans-sujet";
    }
    if (!sujet && !ouvre) designes = [];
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
              : sansDesignation
                ? "sans-message-designe"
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
  const taches: TacheDecidee[] =
    s.creux || !peutSuivre
      ? []
      : (s.taches as readonly TacheDecidee[])
          .filter((t) => {
            const cle = titreNorme(t.titre);
            if (!cle || dejaLa.has(cle)) return false;
            dejaLa.add(cle);
            return true;
          })
          // Dans un groupe, un numéro qui ne désigne aucun message montré ne
          // vaut rien : la tâche sera portée par la conversation.
          .map((t) =>
            g
              ? {
                  ...t,
                  message:
                    typeof t.message === "number" &&
                    Number.isInteger(t.message) &&
                    t.message >= 1 &&
                    t.message <= g.montres
                      ? t.message
                      : null,
                }
              : t,
          );
  const rejoint = sujet !== null || ouvre !== null;
  /** Les tâches qui vivront dans le sujet : toutes, ou dans un groupe celles d'un message désigné. */
  const dansLeSujet = taches.filter((t) => tacheDansLeSujet(t, designes));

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
    designes,
    sansDesignation,
    ignorer:
      !!g &&
      e.natureTenue === null &&
      (nature === "personnel" || nature === "indesirable"),
    reglees,
    sansObjet,
    rouvre: !!sujet && sujet.etat === "validated" && dansLeSujet.length > 0,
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
    // Un groupe n'a pas d'interlocuteur : aucune fiche ne se complète de lui.
    contact: peutSuivre && !s.creux && !g ? s.contact : null,
    merite,
    rienASur: g
      ? // Un groupe : toute lecture hors du champ professionnel, sans sujet ni tâche.
        nature !== "professionnel" && !rejoint && taches.length === 0
      : s.action === "rien_a_faire" &&
        NATURES_DE_BRUIT.includes(nature) &&
        !rejoint &&
        taches.length === 0,
  };
}

/**
 * Cette tâche vit-elle dans le sujet que la lecture rejoint ou ouvre ? Hors
 * d'un groupe, toujours. Dans un groupe, seulement si son message est désigné.
 */
export function tacheDansLeSujet(
  t: TacheDecidee,
  designes: readonly number[] | null,
): boolean {
  if (designes === null) return true;
  return typeof t.message === "number" && designes.includes(t.message);
}

/**
 * LE GARDE-FOU DES SUJETS NÉS DES GROUPES (M34) — la lecture voulait ouvrir un
 * sujet, et le compte a déjà pris ceux de cette lecture du matin ou de la
 * mi-journée : les messages restent sans sujet, les tâches naissent quand
 * même, portées par la conversation, et le dirigeant ouvre ce qu'il veut
 * suivre. Un rattachement à un sujet existant n'est jamais retenu.
 */
export function sansOuverture<S, T>(
  d: DecisionLecture<S, T>,
): DecisionLecture<S, T> {
  if (!d.ouvre) return d;
  return {
    ...d,
    chemin: "sans-sujet",
    ouvre: null,
    preuve: null,
    designes: d.designes && [],
    emporteActualite: false,
    rouvre: false,
    sujetRegle: false,
    attente: null,
    urgent: null,
  };
}
