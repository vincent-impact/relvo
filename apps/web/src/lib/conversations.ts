import type {
  BoiteDeConversations,
  ConversationFilter,
  PresenceDeSujet,
  TriageNature,
} from "@relvo/db";
import { ACTIVITES } from "@/lib/activites";
import { NATURE_LABELS, SUJETS_NOMMES } from "@/lib/conversation-row";

// CE QU'ON REGARDE SUR LA PAGE CONVERSATIONS — l'adresse le porte (`?filtre=`,
// `?boite=`, `?nature=`, `?sujet=`, et pour la recherche `?q=`, `?contact=`,
// `?nourrit=`, `?dossier=`) : la page est linkable, le retour arrière
// retrouve la même liste, et c'est la BASE qui filtre — jamais le navigateur
// sur une liste tronquée par la pagination. Module pur : la page, la feuille
// des filtres et l'action du défilement lisent les mêmes règles.

// CE QU'ON AFFICHE (M41.1) : une seule liste — toutes les conversations sauf
// les ignorées. « Afficher » la restreint à ce qui est à traiter (une tâche
// ouverte tient à la conversation), ou montre les ignorées à la place. Tout
// autre `?filtre=` — les anciens liens `a-classer`, `sans-sujet`, `suivies` —
// mène à la liste entière.
const AFFICHAGES = {
  "a-traiter": "a_traiter",
  ignorees: "ignored",
} as const satisfies Record<string, ConversationFilter>;

export type AffichageDeConversations = keyof typeof AFFICHAGES;

/** Ce que « Afficher » propose, après « Tout », dans l'ordre de la feuille. */
export const AFFICHAGES_A_CHOISIR = Object.keys(
  AFFICHAGES,
) as AffichageDeConversations[];

export const MOT_D_AFFICHAGE: Record<AffichageDeConversations, string> = {
  "a-traiter": "À traiter",
  ignorees: "Ignorées",
};

/** La nature par laquelle on filtre, telle que l'adresse l'écrit. */
const NATURES = {
  professionnel: "professional",
  personnel: "personal",
  publicite: "advertising",
  automatique: "automatic",
  indesirable: "unwanted",
} as const satisfies Record<string, TriageNature>;

export type NatureFiltree = keyof typeof NATURES;

/** Les natures qu'une feuille propose, dans l'ordre où elle les montre. */
export const NATURES_A_FILTRER = Object.keys(NATURES) as NatureFiltree[];

export const motDeNature = (n: NatureFiltree) => NATURE_LABELS[NATURES[n]];

/** Avec ou sans sujet en cours. */
export const MOT_DE_PRESENCE: Record<PresenceDeSujet, string> = {
  avec: "Avec sujet",
  sans: "Sans sujet",
};

/** Les filtres posés sur la liste — `null` : celui-là ne filtre rien. */
export type FiltresDeConversations = {
  /** Ce qu'on affiche — `null` : tout, sans les ignorées. */
  afficher: AffichageDeConversations | null;
  /** La boîte par où elle est arrivée : une adresse reliée, ou la messagerie. */
  boite: string | null;
  nature: NatureFiltree | null;
  sujet: PresenceDeSujet | null;
  // Ce que la recherche a fait choisir (M41.3) — un identifiant chacun.
  /** Avec ce contact. */
  contact: string | null;
  /** Celles qui nourrissent ce sujet. */
  nourrit: string | null;
  /** Celles qui nourrissent un sujet de ce dossier. */
  dossier: string | null;
};

export const AUCUN_FILTRE: FiltresDeConversations = {
  afficher: null,
  boite: null,
  nature: null,
  sujet: null,
  contact: null,
  nourrit: null,
  dossier: null,
};

/** Le nom de ce que la recherche a fait choisir — `null` : le compte ne l'a pas. */
export type NomsDesFiltres = {
  contact: string | null;
  sujet: string | null;
  dossier: string | null;
};

export const AUCUN_NOM: NomsDesFiltres = {
  contact: null,
  sujet: null,
  dossier: null,
};

export type RegardSurConversations = {
  filtres: FiltresDeConversations;
  /** Ce qu'on tape dans la recherche. */
  q: string;
};

/**
 * Ce que l'adresse demande, ramené à ce qui existe : un affichage inconnu
 * montre toute la liste, une boîte que le compte n'a pas ne filtre rien, et un
 * contact, un sujet ou un dossier que la page ne sait pas nommer non plus.
 * L'ancien `?canal=whatsapp` vaut la messagerie.
 */
export function regardDemande(
  demande: {
    filtre?: string | null;
    boite?: string | null;
    canal?: string | null;
    nature?: string | null;
    sujet?: string | null;
    q?: string | null;
    contact?: string | null;
    nourrit?: string | null;
    dossier?: string | null;
  },
  boites: readonly BoiteDeConversations[],
  noms: NomsDesFiltres = AUCUN_NOM,
): RegardSurConversations {
  const f = demande.filtre ?? "";
  const boite =
    demande.boite ?? (demande.canal === "whatsapp" ? "whatsapp" : null);
  return {
    filtres: {
      afficher: f in AFFICHAGES ? (f as AffichageDeConversations) : null,
      boite: boites.some((b) => b.id === boite) ? boite : null,
      nature:
        demande.nature && demande.nature in NATURES
          ? (demande.nature as NatureFiltree)
          : null,
      sujet:
        demande.sujet === "avec" || demande.sujet === "sans"
          ? demande.sujet
          : null,
      contact: (noms.contact && demande.contact) || null,
      nourrit: (noms.sujet && demande.nourrit) || null,
      dossier: (noms.dossier && demande.dossier) || null,
    },
    q: demande.q ?? "",
  };
}

/** Un filtre posé, tel qu'il se lit sous la recherche. */
export type FiltrePose = { cle: keyof FiltresDeConversations; mot: string };

/**
 * Les filtres posés — ce que la recherche a fait choisir, puis ceux de la
 * feuille dans son ordre ; chacun se retire d'un toucher. Ce qu'on tape n'en
 * est pas un.
 */
export function filtresPoses(
  f: FiltresDeConversations,
  boites: readonly BoiteDeConversations[],
  noms: NomsDesFiltres = AUCUN_NOM,
): FiltrePose[] {
  const boite = boites.find((b) => b.id === f.boite);
  return [
    ...(f.dossier && noms.dossier
      ? [{ cle: "dossier" as const, mot: `Dossier : ${noms.dossier}` }]
      : []),
    ...(f.contact && noms.contact
      ? [{ cle: "contact" as const, mot: `Contact : ${noms.contact}` }]
      : []),
    ...(f.nourrit && noms.sujet
      ? [{ cle: "nourrit" as const, mot: `Sujet : ${noms.sujet}` }]
      : []),
    ...(f.afficher
      ? [{ cle: "afficher" as const, mot: MOT_D_AFFICHAGE[f.afficher] }]
      : []),
    ...(boite ? [{ cle: "boite" as const, mot: boite.mot }] : []),
    ...(f.nature
      ? [{ cle: "nature" as const, mot: motDeNature(f.nature) }]
      : []),
    ...(f.sujet
      ? [{ cle: "sujet" as const, mot: MOT_DE_PRESENCE[f.sujet] }]
      : []),
  ];
}

/** Ce que la base reçoit pour ce regard — la liste, ses totaux, le défilement. */
export function criteresDe(regard: RegardSurConversations): {
  filter: ConversationFilter;
  boite?: string;
  nature?: TriageNature;
  sujet?: PresenceDeSujet;
  q?: string;
  contactId?: string;
  subjectId?: string;
  folderId?: string;
} {
  const { afficher, boite, nature, sujet, contact, nourrit, dossier } =
    regard.filtres;
  return {
    filter: afficher ? AFFICHAGES[afficher] : "toutes",
    boite: boite ?? undefined,
    nature: nature ? NATURES[nature] : undefined,
    sujet: sujet ?? undefined,
    q: regard.q.trim() || undefined,
    contactId: contact ?? undefined,
    subjectId: nourrit ?? undefined,
    folderId: dossier ?? undefined,
  };
}

/** L'adresse de la page pour ce regard — rien d'écrit pour ce qui ne filtre pas. */
export function adresseDesConversations(
  regard: RegardSurConversations,
): string {
  const q = new URLSearchParams();
  const { afficher, boite, nature, sujet, contact, nourrit, dossier } =
    regard.filtres;
  if (afficher) q.set("filtre", afficher);
  if (boite) q.set("boite", boite);
  if (nature) q.set("nature", nature);
  if (sujet) q.set("sujet", sujet);
  if (dossier) q.set("dossier", dossier);
  if (contact) q.set("contact", contact);
  if (nourrit) q.set("nourrit", nourrit);
  if (regard.q.trim()) q.set("q", regard.q);
  const suite = q.toString();
  return suite ? `/conversations?${suite}` : "/conversations";
}

/** « 54 conversations », « 1 conversation », « Aucune conversation ». */
export const compteDeConversations = (n: number) =>
  n === 0 ? "Aucune conversation" : `${n} conversation${n > 1 ? "s" : ""}`;

/**
 * La ligne de compte, au-dessus de la liste : combien elle en montre — et,
 * pour les ignorées, ce que c'est d'être ignorée. Rien à compter, rien à
 * dire : l'état vide parle à sa place.
 */
export function phraseDuCompte(
  n: number,
  afficher: AffichageDeConversations | null,
): string | null {
  if (n === 0) return null;
  if (afficher !== "ignorees") return compteDeConversations(n);
  return n > 1
    ? `${n} conversations ignorées. Elles ne reçoivent plus rien.`
    : "1 conversation ignorée. Elle ne reçoit plus rien.";
}

/** Ce qu'on tape, ou un filtre : la liste n'est plus toute la liste. */
export const listeRestreinte = (regard: RegardSurConversations) =>
  regard.q.trim() !== "" || Object.values(regard.filtres).some(Boolean);

/** Combien de temps après la dernière lettre la recherche part. */
export const DELAI_DE_RECHERCHE_MS = 250;

// LES GESTES (M41.6, planches `C-Geste-*`) : vers la gauche on ignore — ou,
// quand on affiche les ignorées, on réactive — ; vers la droite on classe.

/**
 * Ce que coûte d'ignorer une conversation — `null` quand aucun sujet en cours
 * ne s'en nourrit : le geste part alors sans question. Les sujets sont NOMMÉS,
 * jamais « un ou plusieurs sujets » ; au-delà de ce qu'une ligne en nomme, on
 * compte les autres.
 */
export function coutDIgnorer(
  sujets: readonly { title: string }[],
): string | null {
  if (sujets.length === 0) return null;
  const noms = sujets.slice(0, SUJETS_NOMMES).map((s) => `« ${s.title} »`);
  const fin = "Rien n'est supprimé.";
  if (sujets.length === 1) {
    return `Le sujet ${noms[0]} ne recevra plus ses messages. ${fin}`;
  }
  const reste = sujets.length - noms.length;
  const liste =
    reste > 0
      ? `${noms.join(", ")} et ${reste} autre${reste > 1 ? "s" : ""}`
      : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`;
  return `Les sujets ${liste} ne recevront plus ses messages. ${fin}`;
}

// LES ÉTATS VIDES (M41.7, planches `C-Vide`, `C-Vide-Filtre`).

/** Ce qu'une liste vide dit : son état, puis ce qu'il faut en attendre. */
export type ListeVideDeConversations = {
  /** Ce dont on parle — il choisit le pictogramme. */
  genre: "filtre" | AffichageDeConversations | "tout";
  titre: string;
  detail: string;
  /** Où aller pour que la liste se remplisse. */
  lien?: { href: string; mot: string };
};

/**
 * « Rien à traiter » — le travail est fait — n'est pas « aucune ne
 * correspond » — un filtre de trop —, ni « aucune conversation » — rien n'est
 * encore arrivé. Confondre ferait croire à une perte le jour où la réception
 * tombe en panne. Dès qu'on tape ou qu'un filtre autre qu'« Afficher » est
 * posé, c'est lui qu'on invite à retirer ; sinon la liste dit son état, et les
 * ignorées apprennent le geste qui les remplit.
 */
export function listeVide(
  regard: RegardSurConversations,
  { boiteReliee }: { boiteReliee: boolean },
): ListeVideDeConversations {
  const { afficher } = regard.filtres;
  if (
    listeRestreinte({
      ...regard,
      filtres: { ...regard.filtres, afficher: null },
    })
  ) {
    return {
      genre: "filtre",
      titre: "Aucune conversation ne correspond.",
      detail: "Retirez un filtre pour en voir davantage.",
    };
  }
  if (afficher === "a-traiter") {
    return {
      genre: "a-traiter",
      titre: "Rien à traiter.",
      detail: "Relvo vous prévient dès qu'un message demande quelque chose.",
    };
  }
  if (afficher === "ignorees") {
    return {
      genre: "ignorees",
      titre: "Aucune conversation ignorée.",
      detail: "Glissez une conversation vers la gauche pour l'ignorer.",
    };
  }
  if (!boiteReliee) {
    return {
      genre: "tout",
      titre: "Aucune conversation.",
      detail: "Elles arrivent avec votre courrier : reliez une boîte.",
      lien: { href: ACTIVITES, mot: "Relier une boîte" },
    };
  }
  return {
    genre: "tout",
    titre: "Aucune conversation.",
    detail: "Elles apparaissent ici dès qu'un message arrive.",
  };
}
