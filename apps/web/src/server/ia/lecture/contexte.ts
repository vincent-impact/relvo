import { horodatageParis } from "@relvo/db/temps";
import { blocMessage } from "../contexte/couches";
import { activiteDe } from "./candidats";
import { coucheInstant } from "../contexte/instant";
import type { Contexte } from "../contexte/profils";
import { blocCompteLecture, type CompteLecture } from "./compte";
import { consignesDeLecture } from "./consignes";
import type { NatureLecture } from "./schema";

// LE CONTEXTE DE LA LECTURE (M31.2) — un appel, deux parties.
//
//   · LA PARTIE FIXE, en tête, relue en cache : les consignes (le message
//     système, identique pour tous les comptes), puis le compte et ses
//     dossiers (`./compte`), qui ouvrent le message suivant.
//   · LA PARTIE VARIABLE, toujours à la fin : la conversation et sa nature,
//     son actualité et le sujet de cette actualité, ses deux sujets
//     précédents, les candidats de la liaison (avec leur résumé et les objets
//     de leurs e-mails), ses tâches ouvertes, les faits
//     que le code connaît, le ou les nouveaux messages, puis la date et
//     l'heure.
//
// REÇU OU ENVOYÉ, MÊME CHEMIN : un message du dirigeant se lit comme un
// message reçu — son en-tête le dit, et une salve peut mêler les deux.
//
// Les messages sont des DONNÉES : délimités, nettoyés de leurs citations et de
// leur signature, plafonnés — par les briques du pipeline (`../contexte`).
// Tout est à L'HEURE FRANÇAISE (PITFALLS #55).
//
// Le contexte dépend de l'état de la conversation : une section sans matière
// n'est pas écrite. Module PUR. Il rend, avec l'appel, de quoi relire les
// réponses du modèle : à quel sujet renvoie une référence, d'où elle lui a été
// montrée, quelle tâche désigne « T2 ».

export type GenreConversation =
  | "whatsapp"
  /** Un groupe de messagerie (M34.1) : plusieurs auteurs, des messages désignés. */
  | "whatsapp-groupe"
  | "email-personne"
  | "email-fil";

/** La conversation passe par la messagerie — une personne, ou un groupe. */
export function estMessagerie(genre: GenreConversation): boolean {
  return genre === "whatsapp" || genre === "whatsapp-groupe";
}

/** Ce qu'une lecture montre d'un sujet. */
export type SujetMontre = {
  ref: string;
  titre: string;
  resume: string;
  etat: "open" | "validated";
  /** Quand il a bougé pour la dernière fois (ms) — dit avec un sujet précédent. */
  at?: number;
};

export type TacheMontree = {
  titre: string;
  /** AAAA-MM-JJ, ou null. */
  date: string | null;
  /** HH:MM, quand la tâche a une heure. */
  heure?: string | null;
  /** La référence de son sujet, ou null : une tâche peut vivre sans sujet. */
  sujetRef: string | null;
  /** Quand elle est née (ms) — les plus récentes sont montrées. */
  at: number;
};

export type MessageLu = {
  sens: "incoming" | "outgoing";
  /** Nom d'affichage de l'expéditeur, sinon son adresse. */
  nom: string | null;
  objet: string | null;
  texte: string;
  /** Ses pièces jointes, par leur nom — et l'étiquette que Relvo leur a posée. */
  pieces: readonly { nom: string; etiquette: string | null }[];
  /** ISO 8601. */
  at: string;
};

/** D'où un sujet a été montré au modèle : c'est ce qui dit par quel chemin un message peut y entrer. */
export type OrigineSujet = "precedent" | "fil" | "liaison";

export type EntreeContexte<S extends SujetMontre, T extends TacheMontree> = {
  /** Le compte et ses dossiers — stable d'un appel à l'autre, relu en cache. */
  compte: CompteLecture;
  conversation: {
    genre: GenreConversation;
    /** L'interlocuteur, les participants d'un fil, ou le titre d'un groupe. */
    nom: string;
    /** L'objet d'un fil à plusieurs. */
    objet: string | null;
    participants: number;
    /** GROUPE : combien de membres il compte, quand on le sait — donné à sa première lecture. */
    membres?: number | null;
    nature: NatureLecture | null;
  };
  actualite: { titre: string; resume: string; at: number } | null;
  /** Le sujet de l'actualité, s'il y en a un. */
  sujetActu: S | null;
  /** Les sujets précédents de la conversation, du plus récent au plus ancien. */
  precedents: readonly S[];
  /** Le sujet où sont rangés les messages précédents du même fil d'e-mails. */
  sujetDuFil: S | null;
  /**
   * Les candidats de la liaison, proposés par le code — chacun avec ses
   * indices, et les objets des e-mails qu'il porte déjà (`proposerCandidats`).
   */
  candidats: readonly {
    sujet: S;
    indices: readonly string[];
    objets?: readonly string[];
  }[];
  taches: readonly T[];
  messages: readonly MessageLu[];
  /**
   * BOÎTE PARTAGÉE (M36.6) : ce que le système sait de l'activité, par son
   * nom — celle dont relève l'interlocuteur, celle du dernier sujet de la
   * conversation. Donnés comme des faits ; le contenu reste le premier juge.
   */
  indicesActivite?: { contact: string | null; sujet: string | null };
  /** L'instant de la lecture (ms) : la date et l'heure données au modèle. */
  at: number;
};

export type ContexteLecture<S, T> = {
  /** L'appel, couche par couche : la partie fixe (`produit`, `compte`), puis la variable. */
  contexte: Contexte;
  /** Le message de l'appel — `contexte.prompt`. */
  prompt: string;
  /** Référence → sujet, pour tout sujet montré. */
  listes: Map<string, S>;
  origine: Map<string, OrigineSujet>;
  /** « T1 », « T2 »… → la tâche montrée. */
  tacheDe: Map<string, T>;
  /** Les sujets précédents effectivement montrés, celui du fil compris. */
  montres: S[];
  /** Un fait a été donné : l'e-mail répond dans un fil déjà rangé. */
  faitFil: boolean;
  /**
   * Les messages montrés, dans l'ordre de leur numéro : le message n° k est
   * `messages[premier + k - 1]` de ce qui a été donné à lire. Dans un groupe,
   * c'est par ce numéro que Relvo désigne un message.
   */
  premier: number;
  messagesMontres: number;
};

/** Sujets précédents montrés à la lecture (C1, C2). */
export const PRECEDENTS_MONTRES = 2;
/** Tâches ouvertes montrées, les plus récentes. */
export const TACHES_MONTREES = 8;
/** Messages d'une salve montrés, les derniers. */
export const MESSAGES_MONTRES = 15;
/** Caractères gardés d'un message, par canal. */
export const PLAFOND_TEXTE = { email: 2000, whatsapp: 500 } as const;
/**
 * Un groupe lu depuis la dernière fois (M34.1) : les derniers messages, courts.
 * Ce qui s'est dit avant eux n'est pas montré, et ne le sera pas.
 */
export const GROUPE_MONTRE = { messages: 40, texte: 600 } as const;

const ETAT: Record<SujetMontre["etat"], string> = {
  open: "ouvert",
  validated: "validé",
};

/** Caractères du résumé montrés : un sujet précédent, un candidat de la liaison. */
export const RESUME_MONTRE = { precedent: 300, candidat: 300 } as const;

/**
 * UN FIL DÉJÀ RANGÉ (M31.4) — un e-mail qui répond dans un fil dont les
 * messages précédents sont dans un sujet PART de ce sujet : dans une
 * conversation sans actualité, il fait l'actualité de départ, sans appel au
 * modèle. Il n'y ENTRE pas pour autant : seulement sur une continuité forte.
 * Quand la conversation a déjà une actualité, elle reste, et le sujet du fil
 * est montré parmi les sujets précédents, avec le fait.
 */
export function partirDuFil<S extends SujetMontre>(e: {
  actualite: { titre: string; resume: string; at: number } | null;
  sujetActu: S | null;
  sujetDuFil: S | null;
  /** L'instant de la lecture (ms) — la date de l'actualité de départ, faute de mieux. */
  at: number;
}): {
  actualite: { titre: string; resume: string; at: number } | null;
  sujetActu: S | null;
  /** L'actualité rendue est celle du fil : la conversation n'en avait pas. */
  duFil: boolean;
} {
  if (e.actualite || !e.sujetDuFil) {
    return { actualite: e.actualite, sujetActu: e.sujetActu, duFil: false };
  }
  return {
    actualite: {
      titre: e.sujetDuFil.titre.slice(0, 60),
      resume: e.sujetDuFil.resume.slice(0, 200),
      at: e.sujetDuFil.at ?? e.at,
    },
    sujetActu: e.sujetDuFil,
    duFil: true,
  };
}

function ligneSujet(s: SujetMontre, resume = 0): string {
  return `- ${s.ref} · ${s.titre} (${ETAT[s.etat]})${resume && s.resume ? ` — ${s.resume.slice(0, resume)}` : ""}`;
}

/**
 * Un candidat de la liaison : de quoi NOMMER la chose commune — son résumé
 * entier, les objets des e-mails qu'il porte déjà —, puis les indices.
 */
function ligneCandidat(k: {
  sujet: SujetMontre;
  indices: readonly string[];
  objets?: readonly string[];
}): string {
  const objets = k.objets?.length
    ? ` [objets de ses e-mails : ${k.objets.map((o) => `« ${o} »`).join(", ")}]`
    : "";
  return `${ligneSujet(k.sujet, RESUME_MONTRE.candidat)}${objets} [indices : ${k.indices.join(", ")}]`;
}

/**
 * Budgets en jetons (estimés) de la PARTIE FIXE — dépassement = test rouge.
 * Les consignes sont payées par tous les comptes à chaque lecture ; le compte
 * porte ses dossiers, chemin et description, et
 * les instructions du dirigeant — pour tout le compte, puis par dossier —,
 * bornées (M31.12).
 */
export const BUDGET_LECTURE = {
  consignes: 3_500,
  compte: 2_900,
  /** La consigne d'un groupe, ajoutée aux cinq questions pour lui seul. */
  groupe: 850,
  /** Celle d'une boîte partagée, ajoutée pour elle seule (M36.6). */
  activites: 350,
} as const;

export function contexteLecture<S extends SujetMontre, T extends TacheMontree>(
  e: EntreeContexte<S, T>,
): ContexteLecture<S, T> {
  const listes = new Map<string, S>();
  const origine = new Map<string, OrigineSujet>();
  const v: string[] = [];
  const c = e.conversation;
  const groupe = c.genre === "whatsapp-groupe";
  // La boîte du message sert plusieurs activités : le modèle dit laquelle.
  const partagee = (e.compte.activites?.length ?? 0) > 1;
  const canal =
    c.genre === "whatsapp"
      ? "WhatsApp"
      : c.genre === "email-fil"
        ? `e-mail, fil à plusieurs « ${c.objet ?? "sans objet"} » (${c.participants} participants)`
        : "e-mail";
  v.push(
    `# La conversation`,
    groupe
      ? `Canal : WhatsApp, groupe « ${c.nom} »${c.membres ? ` (${c.membres} membres)` : ""}. L'auteur est nommé dans chaque message.`
      : `Canal : ${canal}. Interlocuteur : ${c.nom}.`,
    `Nature tenue : ${c.nature ?? (groupe ? "inconnue — c'est ta première lecture de ce groupe" : "inconnue")}.`,
  );

  if (e.actualite) {
    v.push(
      `\n# Son actualité (au ${horodatageParis(new Date(e.actualite.at))})`,
      `Titre : ${e.actualite.titre}`,
      `Résumé : ${e.actualite.resume}`,
      `Sujet de l'actualité : ${e.sujetActu ? ligneSujet(e.sujetActu).slice(2) : "aucun"}`,
    );
    if (e.sujetActu) listes.set(e.sujetActu.ref, e.sujetActu);
  } else {
    v.push(
      `\n# Son actualité`,
      `Aucune : cette conversation n'a pas encore d'actualité.`,
    );
  }

  // C1, C2 : les deux sujets précédents, puis celui du fil s'il n'y est pas.
  const precedents = e.precedents
    .filter((s) => s !== e.sujetActu)
    .slice(0, PRECEDENTS_MONTRES);
  const montres = [...precedents];
  for (const s of precedents) origine.set(s.ref, "precedent");
  const faits: string[] = [];
  if (e.sujetDuFil) {
    faits.push(
      `Cet e-mail répond dans un fil dont les messages précédents sont dans le sujet ${e.sujetDuFil.ref}.`,
    );
    if (e.sujetDuFil !== e.sujetActu && !montres.includes(e.sujetDuFil)) {
      montres.push(e.sujetDuFil);
      origine.set(e.sujetDuFil.ref, "fil");
    }
  }
  if (partagee && e.indicesActivite?.contact) {
    faits.push(
      `${groupe ? "L'auteur de ces messages" : "L'interlocuteur"} relève de l'activité « ${e.indicesActivite.contact} ».`,
    );
  }
  if (partagee && e.indicesActivite?.sujet) {
    faits.push(
      `Le dernier sujet de cette conversation relève de l'activité « ${e.indicesActivite.sujet} ».`,
    );
  }
  if (montres.length) {
    v.push(
      `\n# Sujets précédents de la conversation`,
      ...montres.map(
        (s) =>
          `${ligneSujet(s, RESUME_MONTRE.precedent)}${s.at === undefined ? "" : ` [${activiteDe(Math.max(0, (e.at - s.at) / 86_400_000))}]`}`,
      ),
    );
  }

  if (e.candidats.length) {
    v.push(
      `\n# Sujets ouverts ailleurs (candidats à la liaison)`,
      ...e.candidats.map(ligneCandidat),
    );
  }
  for (const k of e.candidats) origine.set(k.sujet.ref, "liaison");
  for (const s of [...montres, ...e.candidats.map((k) => k.sujet)]) {
    listes.set(s.ref, s);
  }

  // Les tâches ouvertes : pour ne pas les recréer, et pour les régler.
  const ouvertes = [...e.taches]
    .sort((a, b) => b.at - a.at)
    .slice(0, TACHES_MONTREES);
  const tacheDe = new Map<string, T>();
  if (ouvertes.length) {
    v.push(`\n# Tâches ouvertes de la conversation`);
    ouvertes.forEach((t, i) => {
      const cle = `T${i + 1}`;
      tacheDe.set(cle, t);
      const quand = t.date
        ? `pour le ${t.date.slice(0, 10)}${t.heure ? ` à ${t.heure}` : ""}`
        : "sans date";
      v.push(`- ${cle} · ${t.titre} (${quand}, ${t.sujetRef ?? "sans sujet"})`);
    });
  }

  if (faits.length) v.push(`\n# Faits établis`, ...faits.map((x) => `- ${x}`));

  v.push(
    groupe
      ? `\n# Nouveaux messages (depuis ta dernière lecture)`
      : `\n# Nouveaux messages`,
  );
  const plafond = groupe
    ? GROUPE_MONTRE.texte
    : c.genre === "whatsapp"
      ? PLAFOND_TEXTE.whatsapp
      : PLAFOND_TEXTE.email;
  const aMontrer = e.messages.slice(
    -(groupe ? GROUPE_MONTRE.messages : MESSAGES_MONTRES),
  );
  aMontrer.forEach((m, i) => {
    const sortant = m.sens === "outgoing";
    v.push(
      blocMessage(
        {
          // Un envoi se lit « Envoyé par moi à : <l'interlocuteur> » ; dans
          // un groupe, un message sans auteur connu n'est pas « du groupe ».
          expediteur: sortant
            ? c.nom
            : (m.nom ?? (groupe ? "un membre du groupe" : c.nom)),
          recuLe: m.at,
          objet: m.objet,
          contenu:
            m.texte.trim() ||
            (m.pieces.length ? "(pièce jointe sans texte)" : "(vide)"),
          sens: sortant ? "sortant" : "entrant",
          piecesJointes: m.pieces,
        },
        i,
        plafond,
      ),
    );
  });

  const couches: Contexte["couches"] = {
    produit: consignesDeLecture(groupe, partagee),
    compte: blocCompteLecture(e.compte),
    domaine: "",
    situation: v.join("\n"),
    instant: coucheInstant(new Date(e.at).toISOString()),
  };
  // Du plus stable au plus volatil : le compte, puis tout ce qui change.
  const prompt = [
    couches.compte,
    couches.situation,
    couches.instant,
    `Rends l'objet.`,
  ].join("\n\n");

  return {
    contexte: { system: couches.produit, prompt, couches },
    prompt,
    listes,
    origine,
    tacheDe,
    montres,
    faitFil: faits.length > 0,
    premier: e.messages.length - aMontrer.length,
    messagesMontres: aMontrer.length,
  };
}
