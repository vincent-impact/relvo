import { type NatureCle, libelleDeNature } from "@/lib/conversation-row";
import { initialsFor } from "@/lib/display";
import { type RepondreA, aUnSeul, designer } from "@/lib/repondre-a";
import { jourDecale, jourParis } from "@relvo/db/temps";

// LA PAGE D'UNE CONVERSATION — ses règles (M42, planches `P-*`). Module PUR :
// ce que l'en-tête dit, dans quel ordre, avec quels mots. Les composants ne
// font que poser.

export type GenreDeConversation = "personne" | "groupe" | "fil";

export type QuiDeLaPage = {
  genre: GenreDeConversation;
  /** Le nom de la conversation, tel que sa ligne le dit. */
  titre: string;
  contact: { name: string; company: string | null } | null;
  /** L'adresse ou le numéro de la personne, lisible. */
  identifiant: string | null;
  /** Groupe ou fil à plusieurs : combien y parlent. */
  participants: number;
};

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

/**
 * La ligne sous le nom (M42.1, `P-Fil`, `P-Plusieurs`, `P-WhatsApp`). Avec une
 * personne : l'autre nom que sa fiche porte — son entreprise, ou elle-même
 * quand la conversation est au nom de l'entreprise —, puis son adresse ou son
 * numéro. À plusieurs : ce que c'est, et combien y parlent.
 */
export function sousTitreDeLaPage(qui: QuiDeLaPage): string {
  if (qui.genre === "groupe") {
    return `Groupe · ${pluriel(qui.participants, "participant")}`;
  }
  if (qui.genre === "fil") {
    return `Fil à plusieurs · ${pluriel(qui.participants, "participant")}`;
  }
  const meme = (a: string | null | undefined) =>
    !a || a.trim().toLowerCase() === qui.titre.trim().toLowerCase();
  const autreNom = !meme(qui.contact?.company)
    ? qui.contact!.company
    : !meme(qui.contact?.name)
      ? qui.contact!.name
      : null;
  const identifiant = meme(qui.identifiant) ? null : qui.identifiant;
  return [autreNom, identifiant].filter(Boolean).join(" · ");
}

/** Ce que le disque de l'en-tête montre : des initiales, ou le pictogramme du genre. */
export function disqueDeLaPage(
  qui: Pick<QuiDeLaPage, "genre" | "titre" | "contact">,
): { initiales: string } | { picto: GenreDeConversation } {
  if (qui.genre !== "personne") return { picto: qui.genre };
  const initiales = initialsFor(qui.titre) ?? initialsFor(qui.contact?.name);
  return initiales ? { initiales } : { picto: "personne" };
}

/**
 * Par où la conversation est arrivée : « Reçu sur contact@exemple.fr » pour une boîte
 * e-mail ; la messagerie se nomme seule (« WhatsApp »).
 */
export const provenanceDeLaPage = (boite: string, canal: string) =>
  canal === "email" ? `Reçu sur ${boite}` : boite;

/**
 * La ligne de l'en-tête réduit, sous le nom (`P-Decision`) : la provenance,
 * puis la nature que Relvo a posée.
 */
export function ligneReduite(
  boite: string,
  canal: string,
  nature: NatureCle | null,
): string {
  return [
    provenanceDeLaPage(boite, canal),
    nature ? libelleDeNature(nature, canal) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Un mot de Relvo : de quoi parlent les derniers échanges, en une phrase —
 * son résumé, à défaut son intitulé. Rien tant qu'il n'a rien lu.
 */
export function motDeRelvo(
  actualite: { title: string; summary: string } | null,
): string | null {
  if (!actualite) return null;
  return actualite.summary.trim() || actualite.title.trim() || null;
}

// ── Les trois onglets (M42.2, planches `P-Fil`, `P-Taches`, `P-Sujets`) ──

export type OngletDeConversation = "fil" | "taches" | "sujets";

/**
 * Fil · Tâches · Sujets, dans cet ordre. Le fil ne se compte pas ; les deux
 * autres s'accordent à leur compte — « Tâche 1 », « Sujets 2 » — et le disent
 * toujours, zéro compris. Les tâches se comptent TOUTES, faites comprises :
 * l'onglet dit ensuite combien le sont.
 */
export function ongletsDeConversation(n: {
  taches: number;
  sujets: number;
}): { cle: OngletDeConversation; mot: string; compte?: number }[] {
  return [
    { cle: "fil", mot: "Fil" },
    { cle: "taches", mot: n.taches > 1 ? "Tâches" : "Tâche", compte: n.taches },
    { cle: "sujets", mot: n.sujets > 1 ? "Sujets" : "Sujet", compte: n.sujets },
  ];
}

/** En tête de l'onglet Tâches : « 2 tâches, dont 1 faite », « 3 tâches ». */
export function compteDesTaches(total: number, faites: number): string {
  const taches = pluriel(total, "tâche");
  if (faites === 0) return taches;
  if (faites === total) {
    return total > 1 ? `${taches}, toutes faites` : `${taches}, faite`;
  }
  return `${taches}, dont ${pluriel(faites, "faite")}`;
}

// ── La tâche dans le fil (M42.3, planches `P-Fil`, `P-Decision`, `P-Decidee`) ──

/** Une décision que le message demande : sa question, ses choix, ce qui a été répondu. */
export type DecisionDuFil = {
  id: string;
  question: string;
  precision: string | null;
  options: string[];
  reponse: string | null;
};

/** La date d'une tâche, en un mot : à faire, aujourd'hui, demain, en retard, faite. */
export function motDeLaTache(
  t: { startDate?: string | null; overdue?: boolean },
  faite: boolean,
  maintenant: Date,
): string {
  if (faite) return "faite";
  if (t.overdue) return "en retard";
  if (!t.startDate) return "à faire";
  if (t.startDate === jourParis(maintenant)) return "aujourd'hui";
  if (t.startDate === jourParis(jourDecale(maintenant, 1))) return "demain";
  return new Date(`${t.startDate}T00:00:00.000Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** « 1 décision à prendre », « 2 décisions à prendre » ; rien quand tout est décidé. */
export function decisionsAPrendre(decisions: DecisionDuFil[]): string | null {
  const n = decisions.filter((d) => d.reponse === null).length;
  return n === 0 ? null : `${pluriel(n, "décision")} à prendre`;
}

/**
 * Où en est la réponse d'une tâche : elle ne se répond pas ici, Relvo peut la
 * rédiger, il la rédige, ou elle attend dans la zone de réponse.
 */
export type ReponseDeLaTache =
  | "aucune"
  | "a-rediger"
  | "en-redaction"
  | "preparee";

/**
 * Ce que la tâche montre sous ses décisions (M42.3, M42.4) :
 *   • rien — elle ne se répond pas dans cette conversation, ou elle est faite ;
 *   • le bouton « Rédiger la réponse », ÉTEINT tant qu'une décision manque :
 *     Relvo ne rédige pas sur une question ouverte ;
 *   • « Relvo rédige… » ;
 *   • la phrase qui dit où lire la réponse préparée — et de nouveau le bouton
 *     si une décision a changé depuis : elle ne dit plus ce qui a été décidé.
 */
export function piedDeLaTache(t: {
  faite: boolean;
  reponse: ReponseDeLaTache;
  decisions: DecisionDuFil[];
  /** Une décision a changé depuis que la réponse a été préparée. */
  changee: boolean;
}): "rien" | "attend" | "rediger" | "redige" | "preparee" {
  if (t.faite || t.reponse === "aucune") return "rien";
  if (t.reponse === "en-redaction") return "redige";
  if (t.decisions.some((d) => d.reponse === null)) return "attend";
  if (t.reponse === "preparee" && !t.changee) return "preparee";
  return "rediger";
}

// ── La zone de réponse d'un e-mail (M42.5, planches `P-Fil`, `P-Plusieurs`) ──

/** Une boîte e-mail reliée, qui peut écrire la réponse. */
export type BoiteQuiEcrit = {
  id: string;
  /** « contact@exemple.fr » — ce que la ligne « De » dit. */
  nom: string;
  /** L'adresse entière — ce que la feuille dit. */
  adresse: string;
};

/**
 * Les boîtes qui peuvent écrire la réponse : les boîtes e-mail reliées du
 * compte, celle de la conversation en tête — c'est elle qui écrit d'office,
 * et elle reste proposée même si elle n'est plus reliée (l'envoi le dira).
 */
export function boitesQuiEcrivent(
  canaux: readonly {
    id: string;
    email: boolean;
    reliee: boolean;
    nom: string;
    adresse: string;
  }[],
  celleDeLaConversation: string,
): BoiteQuiEcrit[] {
  return canaux
    .filter((c) => c.email && (c.reliee || c.id === celleDeLaConversation))
    .sort(
      (a, b) =>
        Number(b.id === celleDeLaConversation) -
        Number(a.id === celleDeLaConversation),
    )
    .map(({ id, nom, adresse }) => ({ id, nom, adresse }));
}

/** À qui part la réponse, dans un fil à plusieurs : à tous, ou à celui qui a écrit en dernier. */
export type AQuiRepondre = "tous" | "expediteur";

/** Celui à qui une réponse part : son nom, et son adresse dessous. */
export type DestinataireDeReponse = { nom: string; adresse: string | null };

/**
 * Le choix du fil à plusieurs : « Répondre à tous », ou « À Paul seulement ».
 * Vide quand il n'y a pas de choix à faire — une personne, ou un fil dont
 * personne d'autre n'a encore écrit.
 */
export function choixDeDestinataires(
  genre: GenreDeConversation,
  dernier: RepondreA | null,
): { cle: AQuiRepondre; mot: string }[] {
  if (genre !== "fil" || !dernier) return [];
  return [
    { cle: "tous", mot: "Répondre à tous" },
    { cle: "expediteur", mot: aUnSeul(dernier) },
  ];
}

/** Ceux à qui la réponse part, d'après le choix. */
export function destinatairesDeLaReponse(c: {
  tous: DestinataireDeReponse[];
  dernier: RepondreA | null;
  aQui: AQuiRepondre;
}): DestinataireDeReponse[] {
  return c.aQui === "expediteur" && c.dernier
    ? [{ nom: designer(c.dernier), adresse: c.dernier.adresse }]
    : c.tous;
}

/** L'objet dans lequel la réponse part : un objet en cours, ou un nouveau. */
export type ObjetDeReponse = { cle: string; libelle: string };

/**
 * La ligne au-dessus du champ : « De contact@exemple.fr · À Atelier Lumen ». Elle ne dit
 * l'objet que s'il n'est pas celui qu'on attend — le dernier reçu, ou celui de
 * la tâche — : « Nouvel objet », ou « Re: Facture de novembre ».
 */
export function ligneDeReponse(c: {
  de: string;
  a: DestinataireDeReponse[];
  /** L'objet choisi, `nouveau`, ou null quand on ne le choisit pas (un fil). */
  objet: ObjetDeReponse | "nouveau" | null;
  /** L'objet proposé d'office. */
  objetAttendu: string | null;
}): { de: string; a: string; objet: string | null; aLire: string } {
  const a = c.a.map((d) => d.nom).join(", ");
  const objet =
    c.objet === "nouveau"
      ? "Nouvel objet"
      : c.objet && c.objet.cle !== c.objetAttendu
        ? `Re: ${c.objet.libelle}`
        : null;
  return {
    de: c.de,
    a,
    objet,
    aLire: `De ${c.de}, à ${a}${objet ? `, ${objet}` : ""}. Changer`,
  };
}

// ── L'onglet Sujets (M42.7, planches `P-Sujets`, `P-Delier`, `P-Choisir`) ──

/** Sous le nom d'un sujet : ce que cette conversation y a rangé. */
export function messagesDansLeSujet(n: number): string {
  return n === 0
    ? "Aucun message de cette conversation"
    : `${pluriel(n, "message")} de cette conversation`;
}

/**
 * Sous la liste : ce qu'il reste à ranger. Tout est rangé, ou tant de messages
 * ne sont dans aucun sujet — c'est ce que « Ajouter à un sujet » peut prendre.
 * Rien à dire d'une conversation sans message.
 */
export function noteDesSujets(c: {
  sujets: number;
  sansSujet: number;
}): string | null {
  if (c.sansSujet > 1) {
    return `${c.sansSujet} messages de cette conversation ne sont dans aucun sujet.`;
  }
  if (c.sansSujet === 1) {
    return "1 message de cette conversation n'est dans aucun sujet.";
  }
  return c.sujets > 0
    ? "Tous les messages de cette conversation sont rangés dans un sujet."
    : null;
}

/** La barre du choix des messages : combien sont cochés. */
export function messagesCoches(n: number): string {
  if (n === 0) return "Aucun message coché";
  return n === 1 ? "1 message coché" : `${n} messages cochés`;
}

// ── La conversation ignorée (M42.8, planche `P-Ignoree`) ──

/** Qui l'a ignorée : Relvo, à la lecture, ou le dirigeant, d'un geste. */
export const motDeLIgnoree = (parRelvo: boolean) =>
  parRelvo ? "Ignorée par Relvo" : "Ignorée par vous";

// ── Le menu de la page (M42.9, planche `P-Menu`) ──

export type GesteDeConversation =
  | "contact"
  | "enregistrer"
  | "participants"
  | "ajouter"
  | "ignorer"
  | "reactiver";

/**
 * Ce que le menu propose, dans l'ordre : d'abord QUI — la fiche du contact,
 * ou de quoi l'enregistrer quand il n'en a pas ; les participants d'un groupe
 * (un fil d'e-mails les nomme déjà dans son en-tête) —, puis ranger, puis
 * faire taire. Une conversation ignorée ne se range pas : elle se réactive.
 */
export function gestesDuMenu(c: {
  genre: GenreDeConversation;
  /** L'interlocuteur a une fiche. */
  connu: boolean;
  ignoree: boolean;
}): GesteDeConversation[] {
  const qui: GesteDeConversation[] =
    c.genre === "personne"
      ? [c.connu ? "contact" : "enregistrer"]
      : c.genre === "groupe"
        ? ["participants"]
        : [];
  const suite: GesteDeConversation[] = c.ignoree
    ? ["reactiver"]
    : ["ajouter", "ignorer"];
  return [...qui, ...suite];
}

export const MOT_DU_GESTE: Record<GesteDeConversation, string> = {
  contact: "Voir la fiche du contact",
  enregistrer: "Enregistrer ce contact",
  participants: "Voir les participants",
  ajouter: "Ajouter à un sujet",
  ignorer: "Ignorer la conversation",
  reactiver: "Réactiver la conversation",
};
