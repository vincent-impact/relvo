import type {
  BoiteDeConversations,
  ConversationFilter,
  PresenceDeSujet,
  TriageNature,
} from "@relvo/db";
import { NATURE_LABELS } from "@/lib/conversation-row";

// CE QU'ON REGARDE SUR LA PAGE CONVERSATIONS — l'adresse le porte (`?filtre=`,
// `?boite=`, `?nature=`, `?sujet=`) : la page est linkable, le retour arrière
// retrouve la même liste, et c'est la BASE qui filtre — jamais le navigateur
// sur une liste tronquée par la pagination. Module pur : la page, la feuille
// des filtres et l'action du défilement lisent les mêmes règles.

// LE RANG (M32.1) : à traiter (une tâche ouverte tient à la conversation), à
// classer (toutes les autres), ignorées. Les anciens liens
// `?filtre=sans-sujet` et `?filtre=suivies` mènent à « à classer ».
const RANGS = {
  "a-traiter": "a_traiter",
  "a-classer": "a_classer",
  ignorees: "ignored",
} as const satisfies Record<string, ConversationFilter>;

export type RangDeConversations = keyof typeof RANGS;

const ANCIENS_RANGS: Record<string, RangDeConversations> = {
  "sans-sujet": "a-classer",
  suivies: "a-classer",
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
  /** La boîte par où elle est arrivée : une adresse reliée, ou la messagerie. */
  boite: string | null;
  nature: NatureFiltree | null;
  sujet: PresenceDeSujet | null;
};

export const AUCUN_FILTRE: FiltresDeConversations = {
  boite: null,
  nature: null,
  sujet: null,
};

export type RegardSurConversations = {
  rang: RangDeConversations;
  filtres: FiltresDeConversations;
};

/**
 * Ce que l'adresse demande, ramené à ce qui existe : un rang inconnu ouvre
 * « à traiter », une boîte que le compte n'a pas ne filtre rien. L'ancien
 * `?canal=whatsapp` vaut la messagerie.
 */
export function regardDemande(
  demande: {
    filtre?: string | null;
    boite?: string | null;
    canal?: string | null;
    nature?: string | null;
    sujet?: string | null;
  },
  boites: readonly BoiteDeConversations[],
): RegardSurConversations {
  const f = demande.filtre ?? "";
  const boite =
    demande.boite ?? (demande.canal === "whatsapp" ? "whatsapp" : null);
  return {
    rang:
      f in RANGS
        ? (f as RangDeConversations)
        : (ANCIENS_RANGS[f] ?? "a-traiter"),
    filtres: {
      boite: boites.some((b) => b.id === boite) ? boite : null,
      nature:
        demande.nature && demande.nature in NATURES
          ? (demande.nature as NatureFiltree)
          : null,
      sujet:
        demande.sujet === "avec" || demande.sujet === "sans"
          ? demande.sujet
          : null,
    },
  };
}

/** Un filtre posé, tel qu'il se lit sous la recherche. */
export type FiltrePose = { cle: keyof FiltresDeConversations; mot: string };

/** Les filtres posés, dans l'ordre de la feuille — chacun se retire d'un toucher. */
export function filtresPoses(
  f: FiltresDeConversations,
  boites: readonly BoiteDeConversations[],
): FiltrePose[] {
  const boite = boites.find((b) => b.id === f.boite);
  return [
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
} {
  const { boite, nature, sujet } = regard.filtres;
  return {
    filter: RANGS[regard.rang],
    boite: boite ?? undefined,
    nature: nature ? NATURES[nature] : undefined,
    sujet: sujet ?? undefined,
  };
}

/** L'adresse de la page pour ce regard — rien d'écrit pour ce qui ne filtre pas. */
export function adresseDesConversations(
  regard: RegardSurConversations,
): string {
  const q = new URLSearchParams({ filtre: regard.rang });
  const { boite, nature, sujet } = regard.filtres;
  if (boite) q.set("boite", boite);
  if (nature) q.set("nature", nature);
  if (sujet) q.set("sujet", sujet);
  return `/conversations?${q.toString()}`;
}

/** « 54 conversations », « 1 conversation », « Aucune conversation ». */
export const compteDeConversations = (n: number) =>
  n === 0 ? "Aucune conversation" : `${n} conversation${n > 1 ? "s" : ""}`;
