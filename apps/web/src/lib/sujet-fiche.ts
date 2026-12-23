import {
  type EtatDeSujet,
  ETATS_VISIBLES,
  etatsDeLigne,
  joursAvantEffacement,
  termineLe,
} from "@/lib/sujet-ligne";

// ─────────────────────────────────────────────────────────────────────────────
// LA FICHE D'UN SUJET (M40, planches `F-*`) — ce que son en-tête dit, sans
// React : où le sujet est rangé, avec qui et par quelles boîtes, ses états.
//
// La fiche dit la même chose que la ligne du sujet dans la liste
// (`lib/sujet-ligne.ts`), en plus grand : mêmes mots, mêmes dates. Seule
// l'urgence change de forme — sur la fiche, c'est un bouton.
// ─────────────────────────────────────────────────────────────────────────────

/** Où le sujet est rangé, tel que la pastille de tête le montre. */
export type RangementDeFiche = {
  /** Le nom de l'activité — absent pour un compte qui n'a pas d'activité. */
  activite: string | null;
  /** Le nom du dossier ; son chemin pour un dossier de l'ancien arbre. */
  dossier: string;
  /** La clé d'icône du dossier. */
  icone: string | null;
};

/**
 * La pastille de tête : « Activité › Dossier ». Un sujet sans dossier n'en a
 * pas — la fiche invite alors à le ranger, et ne redit pas son activité.
 */
export function rangementDeFiche(sujet: {
  activite: { name: string } | null;
  dossier: { name: string; icon: string | null } | null;
  /** Le chemin du dossier dans l'ancien arbre (« Clients › Franchises »). */
  chemin?: string | null;
}): RangementDeFiche | null {
  if (!sujet.dossier) return null;
  return {
    activite: sujet.activite?.name ?? null,
    dossier: sujet.activite
      ? sujet.dossier.name
      : (sujet.chemin ?? sujet.dossier.name),
    icone: sujet.dossier.icon,
  };
}

/** Ce qu'un lecteur d'écran dit de la pastille. */
export function nomDuRangement(r: RangementDeFiche | null): string {
  if (!r) return "Ranger dans un dossier";
  return r.activite
    ? `Activité : ${r.activite}. Dossier : ${r.dossier}. Changer`
    : `Dossier : ${r.dossier}. Changer`;
}

/**
 * Avec qui, et par où : « Atelier Lumen, Me Roche · contact@exemple.fr, direction@exemple.fr ».
 * Tous les interlocuteurs, toutes les boîtes — la ligne de la liste n'en dit
 * qu'un de chaque.
 */
export function provenanceDeFiche(
  interlocuteurs: readonly string[],
  boites: readonly string[],
): string | null {
  const parties = [interlocuteurs, boites]
    .map((noms) => [...new Set(noms.filter(Boolean))].join(", "))
    .filter(Boolean);
  return parties.length ? parties.join(" · ") : null;
}

/**
 * Les états à côté du bouton « Urgent » : ceux de la ligne, sans l'urgence —
 * qui est ce bouton — ni « Nouveau » — ouvrir la fiche, c'est l'avoir vu. Aucun
 * pour un sujet terminé ou à la corbeille, qui dit sa fin autrement.
 */
export function etatsDeFiche(sujet: {
  status: string;
  waitingForReply: boolean;
  resolutionSuggested: boolean;
}): EtatDeSujet[] {
  if (sujet.status !== "open") return [];
  return etatsDeLigne({ ...sujet, urgent: false, isNew: false }).slice(
    0,
    ETATS_VISIBLES,
  );
}

// ── Ranger (M40.7, planche `F-Ranger`) ──

/**
 * Un sujet se range dans un dossier DE SON ACTIVITÉ, ou sans dossier. Passer
 * dans une autre activité est possible : il y arrive sans dossier, ou dans un
 * des siens — jamais avec le dossier d'avant, qui ne le suit pas.
 *
 * Ce que le bandeau en dit, une fois rangé.
 */
export function sujetRange(ou: {
  activite: string;
  dossier: string | null;
  /** Il a changé d'activité : le bandeau la nomme. */
  autreActivite: boolean;
}): string {
  if (ou.autreActivite)
    return `Sujet passé dans ${ou.dossier ? `${ou.activite} › ${ou.dossier}` : ou.activite}`;
  return ou.dossier ? `Sujet rangé dans ${ou.dossier}` : "Sujet sans dossier";
}

// ── Ce que Relvo propose (M40.4, planche `F-A-Terminer`) ──

/**
 * Relvo propose de terminer un sujet EN COURS quand TOUT est fait : sa
 * proposition tient, et plus aucune tâche n'est ouverte. Une tâche ajoutée
 * depuis la met en sommeil — la fiche ne dit pas « tout est fait » devant une
 * tâche à faire.
 */
export function proposeDeTerminer(sujet: {
  status: string;
  resolutionSuggested: boolean;
  tachesOuvertes: number;
}): boolean {
  return (
    sujet.status === "open" &&
    sujet.resolutionSuggested &&
    sujet.tachesOuvertes === 0
  );
}

// ── Le menu de la fiche (M40.6, planche `F-Menu`) ──

export type GesteDuMenu = "renommer" | "fusionner" | "terminer" | "corbeille";

/**
 * Ce que le menu propose, d'après l'état du sujet. En cours : les quatre
 * gestes. Terminé : on le renomme ou on le fusionne — le terminer est fait, et
 * le jeter ou le supprimer reste un geste de la liste. À la corbeille : on ne
 * peut que le renommer ; « Remettre en cours », sur la fiche, fait le reste.
 */
export function gestesDuMenu(status: string): GesteDuMenu[] {
  if (status === "open")
    return ["renommer", "fusionner", "terminer", "corbeille"];
  if (status === "validated") return ["renommer", "fusionner"];
  return ["renommer"];
}

// ── Les trois onglets (M40.3, planches `F-Taches`, `F-Conversations`, `F-Documents`) ──

export type OngletDeFiche = "informations" | "conversations" | "documents";

const MOTS_DES_ONGLETS: Record<OngletDeFiche, [un: string, plusieurs: string]> =
  {
    informations: ["Tâche", "Tâches"],
    conversations: ["Conversation", "Conversations"],
    documents: ["Document", "Documents"],
  };

/**
 * Tâches · Conversations · Documents, dans cet ordre. Chaque mot s'accorde à
 * son compte — « Tâche 1 », « Documents 4 » — ; le premier compte ce qu'il
 * RESTE à faire, les deux autres ce que le sujet porte.
 */
export function ongletsDeFiche(comptes: {
  tachesOuvertes: number;
  conversations: number;
  documents: number;
}): { cle: OngletDeFiche; mot: string; compte: number }[] {
  const parOnglet: [OngletDeFiche, number][] = [
    ["informations", comptes.tachesOuvertes],
    ["conversations", comptes.conversations],
    ["documents", comptes.documents],
  ];
  return parOnglet.map(([cle, compte]) => ({
    cle,
    mot: MOTS_DES_ONGLETS[cle][compte > 1 ? 1 : 0],
    compte,
  }));
}

/** L'onglet qu'une adresse ouvre (`?tab=`) : les tâches, à défaut. */
export function ongletDemande(tab: string | null | undefined): OngletDeFiche {
  return tab === "conversations" || tab === "documents" ? tab : "informations";
}

// ── Les états de fin (M40.5, planches `F-Termine`, `F-Corbeille`) ───────────

/** Ce que la fiche d'un sujet fini dit en tête : sa fin, et d'où il revient. */
export type FinDeFiche = {
  etat: "termine" | "corbeille";
  phrase: string;
};

/**
 * Un sujet terminé dit quand il l'a été ; un sujet à la corbeille dit ce qu'il
 * lui reste — la date que le nettoyage tient (`effaceLe`), et rien de plus si
 * le nettoyage ne passe pas. Un sujet en cours n'a pas de fin.
 */
export function finDeFiche(
  sujet: {
    status: string;
    closedAt: string | null;
    /** La date d'effacement, quand le nettoyage la promet. */
    effaceLe: string | null;
  },
  now: Date,
): FinDeFiche | null {
  if (sujet.status === "validated") {
    const quand = termineLe(sujet.closedAt, now);
    return {
      etat: "termine",
      // « Terminé le 12 déc. » : l'abréviation du mois porte déjà son point.
      phrase: quand
        ? `T${quand.slice(1)}${quand.endsWith(".") ? "" : "."}`
        : "Terminé.",
    };
  }
  if (sujet.status === "closed") {
    const jours = joursAvantEffacement(sujet.effaceLe, now);
    return {
      etat: "corbeille",
      phrase:
        jours === null
          ? "À la corbeille."
          : jours <= 1
            ? "À la corbeille. Effacé demain."
            : `À la corbeille. Effacé dans ${jours} jours.`,
    };
  }
  return null;
}
