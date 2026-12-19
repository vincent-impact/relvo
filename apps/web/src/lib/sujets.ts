// LA PAGE SUJETS, L'ESPACE DE TRAVAIL (M39, planches `S-*`, `W-*`) — ses
// règles, pures. Une seule liste, que trois cases chiffrées choisissent : En
// cours · Terminés · Corbeille. Chaque case compte CE QUE SA LISTE MONTRE —
// des totaux, qui suivent ce qui restreint la liste.

import { ACTIVITES } from "@/lib/activites";
import type { EtatDeSujet } from "@/lib/sujet-ligne";

export type CaseDeSujets = "encours" | "termines" | "corbeille";

export const CASES_DE_SUJETS: { cle: CaseDeSujets; mot: string }[] = [
  { cle: "encours", mot: "En cours" },
  { cle: "termines", mot: "Terminés" },
  { cle: "corbeille", mot: "Corbeille" },
];

/** Les trois listes de la page, par case. */
export type ListesDeSujets<S> = Record<CaseDeSujets, S[]>;

/** Les trois compteurs, d'après les trois listes que la page montre. */
export function compteursDesSujets<S>(
  listes: ListesDeSujets<S>,
): Record<CaseDeSujets, number> {
  return {
    encours: listes.encours.length,
    termines: listes.termines.length,
    corbeille: listes.corbeille.length,
  };
}

/**
 * La case qu'une adresse ouvre (`?statut=`) : un lien peut mener aux terminés
 * ou à la corbeille ; tout le reste ouvre « En cours ».
 */
export function caseDemandee(statut: string | null | undefined): CaseDeSujets {
  if (statut === "valide") return "termines";
  if (statut === "ferme") return "corbeille";
  return "encours";
}

// ── Les pastilles d'activité (M39.2) ─────────────────────────────────────────

/** Un dossier d'une activité : ce que le filtre et la recherche en montrent. */
export type DossierDeSujets = { id: string; name: string; icon: string | null };

/** Une activité, telle que la page la montre : son nom, la clé de sa couleur, ses dossiers. */
export type ActiviteDeSujets = {
  id: string;
  name: string;
  color: string;
  dossiers: DossierDeSujets[];
};

/**
 * Les pastilles ne se montrent qu'à partir de deux activités : avec une
 * seule, il n'y a rien à choisir, et la page n'en parle pas.
 */
export const pastillesVisibles = (activites: readonly unknown[]) =>
  activites.length > 1;

/**
 * L'activité regardée, d'après l'adresse (`?activite=`) : une activité du
 * compte, ou « Toutes » (`null`) — aussi quand l'adresse en nomme une qui
 * n'existe plus, ou qu'il n'y a pas de pastilles.
 */
export function activiteRegardee(
  demandee: string | null | undefined,
  activites: readonly ActiviteDeSujets[],
): string | null {
  if (!pastillesVisibles(activites)) return null;
  return activites.some((a) => a.id === demandee) ? demandee! : null;
}

/** Les sujets d'une activité ; « Toutes » les garde tous. */
export function deLActivite<S extends { activityId?: string | null }>(
  sujets: readonly S[],
  activite: string | null,
): S[] {
  return activite
    ? sujets.filter((s) => s.activityId === activite)
    : [...sujets];
}

// ── La recherche et les filtres (M39.5, planches `W-*`) ──────────────────────

/** « Sans dossier », dans le filtre Dossier : un état normal, dans chaque activité. */
export const SANS_DOSSIER = "sans";

/** Les états par lesquels on filtre, dans l'ordre de la feuille. */
export const ETATS_A_FILTRER: EtatDeSujet[] = [
  "urgent",
  "nouveau",
  "attente",
  "a-terminer",
];

/** Ce qui restreint la liste : trois filtres qu'on pose, et ce qu'on tape. */
export type FiltresDeSujets = {
  /** L'identifiant d'un contact. */
  contact: string | null;
  /** L'identifiant d'un dossier, ou `SANS_DOSSIER`. */
  dossier: string | null;
  etat: EtatDeSujet | null;
  /** Ce qu'on tape dans la recherche. */
  q: string;
};

export const AUCUN_FILTRE: FiltresDeSujets = {
  contact: null,
  dossier: null,
  etat: null,
  q: "",
};

/** Ce qu'un sujet donne à lire à la recherche et aux filtres. */
export type SujetFiltrable = {
  title: string;
  activityId?: string | null;
  contacts?: { id: string; name: string }[];
  folderName?: string | null;
  folderChainIds?: string[];
  urgent: boolean;
  isNew: boolean;
  waitingForReply: boolean;
  resolutionSuggested: boolean;
};

/** Sans casse ni accent : « Clés » se trouve en tapant « cle ». */
export function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * L'activité dont le filtre propose les dossiers : celle qu'on regarde, ou la
 * seule du compte. Sur « Toutes », aucune — un dossier appartient à une
 * activité, et la feuille le dit.
 */
export function activiteDesDossiers(
  activite: string | null,
  activites: readonly ActiviteDeSujets[],
): ActiviteDeSujets | null {
  if (activites.length === 1) return activites[0]!;
  return activites.find((a) => a.id === activite) ?? null;
}

/**
 * Les filtres qu'une adresse pose (`?contact=`, `?dossier=`, `?etat=`, `?q=`).
 * Un dossier ne tient que dans SON activité : changer d'activité, ou revenir
 * sur « Toutes », le retire. Un état inconnu ne filtre rien.
 */
export function filtresDemandes(
  demande: {
    contact?: string | null;
    dossier?: string | null;
    etat?: string | null;
    q?: string | null;
  },
  activite: string | null,
  activites: readonly ActiviteDeSujets[],
): FiltresDeSujets {
  const hote = activiteDesDossiers(activite, activites);
  const dossier =
    hote &&
    demande.dossier &&
    (demande.dossier === SANS_DOSSIER ||
      hote.dossiers.some((d) => d.id === demande.dossier))
      ? demande.dossier
      : null;
  const etat = ETATS_A_FILTRER.find((e) => e === demande.etat) ?? null;
  return {
    contact: demande.contact || null,
    dossier,
    etat,
    q: demande.q ?? "",
  };
}

/** Le nombre de filtres POSÉS — ce que porte le bouton ; la recherche n'en est pas un. */
export const filtresPoses = (f: FiltresDeSujets) =>
  [f.contact, f.dossier, f.etat].filter(Boolean).length;

/** Quelque chose restreint la liste : un filtre, ou ce qu'on tape. */
export const listeRestreinte = (f: FiltresDeSujets) =>
  filtresPoses(f) > 0 || normaliser(f.q) !== "";

const aLEtat = (s: SujetFiltrable, etat: EtatDeSujet) =>
  etat === "urgent"
    ? s.urgent
    : etat === "nouveau"
      ? s.isNew
      : etat === "attente"
        ? s.waitingForReply
        : s.resolutionSuggested;

/** Ce qu'on tape se cherche dans l'intitulé, les contacts et le dossier. */
function porteLeTexte(s: SujetFiltrable, q: string): boolean {
  return [s.title, s.folderName ?? "", ...(s.contacts ?? []).map((c) => c.name)]
    .map(normaliser)
    .some((t) => t.includes(q));
}

/** Les sujets que les filtres et la recherche laissent. */
export function filtrer<S extends SujetFiltrable>(
  sujets: readonly S[],
  filtres: FiltresDeSujets,
): S[] {
  const q = normaliser(filtres.q);
  return sujets.filter((s) => {
    if (
      filtres.contact &&
      !(s.contacts ?? []).some((c) => c.id === filtres.contact)
    ) {
      return false;
    }
    if (filtres.dossier) {
      const chaine = s.folderChainIds ?? [];
      if (
        filtres.dossier === SANS_DOSSIER
          ? chaine.length > 0
          : !chaine.includes(filtres.dossier)
      ) {
        return false;
      }
    }
    if (filtres.etat && !aLEtat(s, filtres.etat)) return false;
    return q === "" || porteLeTexte(s, q);
  });
}

/** Un contact que des sujets nomment, et combien. */
export type ContactDeSujets = { id: string; name: string; sujets: number };

/** Les contacts des sujets qu'on regarde — les plus présents d'abord, puis par nom. */
export function contactsDesSujets(
  sujets: readonly SujetFiltrable[],
): ContactDeSujets[] {
  const parId = new Map<string, ContactDeSujets>();
  for (const s of sujets) {
    for (const c of s.contacts ?? []) {
      const deja = parId.get(c.id);
      if (deja) deja.sujets += 1;
      else parId.set(c.id, { ...c, sujets: 1 });
    }
  }
  return [...parId.values()].sort(
    (a, b) => b.sujets - a.sujets || a.name.localeCompare(b.name, "fr"),
  );
}

/** Ce que la recherche propose pendant qu'on tape. */
export type Suggestion =
  | {
      genre: "dossier";
      id: string;
      nom: string;
      icon: string | null;
      activite: { id: string; name: string; color: string };
    }
  | { genre: "contact"; id: string; nom: string }
  | { genre: "sujet"; id: string; nom: string };

/** À partir de combien de lettres la recherche propose. */
export const SUGGESTIONS_DES = 2;
/** Combien de propositions par genre. */
export const SUGGESTIONS_PAR_GENRE = 3;

/** Ce qui commence par ce qu'on tape passe devant ce qui le contient seulement. */
function lesMeilleurs<T>(
  candidats: readonly T[],
  nom: (c: T) => string,
  q: string,
): T[] {
  const debut: T[] = [];
  const dedans: T[] = [];
  for (const c of candidats) {
    const n = normaliser(nom(c));
    if (n.split(/[\s'’-]+/).some((mot) => mot.startsWith(q))) debut.push(c);
    else if (n.includes(q)) dedans.push(c);
  }
  return [...debut, ...dedans].slice(0, SUGGESTIONS_PAR_GENRE);
}

/**
 * Ce que la recherche propose : des dossiers, des contacts, des sujets — dans
 * cet ordre. Un dossier se trouve DEPUIS N'IMPORTE OÙ, et vient avec son
 * activité : le choisir pose les deux. Les contacts et les sujets sont ceux
 * de ce qu'on regarde.
 */
export function suggestions(
  texte: string,
  matiere: {
    activites: readonly ActiviteDeSujets[];
    contacts: readonly { id: string; name: string }[];
    sujets: readonly { id: string; title: string }[];
  },
  /** L'ordre des genres : la page Conversations nomme les sujets avant les contacts. */
  ordre: readonly Suggestion["genre"][] = ["dossier", "contact", "sujet"],
): Suggestion[] {
  const q = normaliser(texte);
  if (q.length < SUGGESTIONS_DES) return [];
  const dossiers = matiere.activites.flatMap((a) =>
    a.dossiers.map((d) => ({ ...d, activite: a })),
  );
  const parGenre: Record<Suggestion["genre"], () => Suggestion[]> = {
    dossier: () =>
      lesMeilleurs(dossiers, (d) => d.name, q).map((d) => ({
        genre: "dossier",
        id: d.id,
        nom: d.name,
        icon: d.icon,
        activite: {
          id: d.activite.id,
          name: d.activite.name,
          color: d.activite.color,
        },
      })),
    contact: () =>
      lesMeilleurs(matiere.contacts, (c) => c.name, q).map((c) => ({
        genre: "contact",
        id: c.id,
        nom: c.name,
      })),
    sujet: () =>
      lesMeilleurs(matiere.sujets, (s) => s.title, q).map((s) => ({
        genre: "sujet",
        id: s.id,
        nom: s.title,
      })),
  };
  return ordre.flatMap((genre) => parGenre[genre]());
}

/**
 * Ce que coûte de terminer ou de jeter un sujet dont des tâches restent à
 * faire : la confirmation dit COMBIEN — « des tâches » ne se lit pas.
 */
export const resteAFaire = (taches: number) =>
  taches > 1
    ? `Il reste ${taches} tâches à faire dans ce sujet.`
    : "Il reste 1 tâche à faire dans ce sujet.";

// ── Les listes vides (M39.10) ────────────────────────────────────────────────

/** Ce qu'une liste vide dit : ce qui est vrai, puis quoi en attendre. */
export type ListeVideDeSujets = {
  titre: string;
  detail: string;
  /** Où aller pour que la liste se remplisse, quand ce n'est pas ici. */
  lien?: { href: string; mot: string };
};

/**
 * C'est dans une liste vide qu'on apprend le geste : les terminés et la
 * corbeille disent le balayage qui les remplit. Rien en cours : Relvo ouvre
 * les sujets — encore faut-il qu'une boîte soit reliée, et sinon on y mène.
 */
export function listeVide(
  ouverte: CaseDeSujets,
  { boiteReliee }: { boiteReliee: boolean },
): ListeVideDeSujets {
  if (ouverte === "termines") {
    return {
      titre: "Aucun sujet terminé.",
      detail: "Glissez un sujet vers la droite pour le terminer.",
    };
  }
  if (ouverte === "corbeille") {
    return {
      titre: "La corbeille est vide.",
      detail: "Glissez un sujet vers la gauche pour l'y mettre.",
    };
  }
  if (!boiteReliee) {
    return {
      titre: "Aucun sujet en cours.",
      detail:
        "Relvo en ouvre un dès qu'un message le demande : reliez une boîte.",
      lien: { href: ACTIVITES, mot: "Relier une boîte" },
    };
  }
  return {
    titre: "Aucun sujet en cours.",
    detail: "Relvo en ouvre un dès qu'un message le demande.",
  };
}

/** « 2 sujets », « 1 sujet », « Aucun sujet ». */
export const compteDeSujets = (n: number) =>
  n === 0 ? "Aucun sujet" : `${n} sujet${n > 1 ? "s" : ""}`;

/** L'adresse de la page, pour ce qu'on y regarde — rien d'écrit pour ce qui est par défaut. */
export function adresseDesSujets(regard: {
  ouverte: CaseDeSujets;
  activite: string | null;
  filtres?: FiltresDeSujets;
}): string {
  const q = new URLSearchParams();
  if (regard.activite) q.set("activite", regard.activite);
  if (regard.ouverte === "termines") q.set("statut", "valide");
  if (regard.ouverte === "corbeille") q.set("statut", "ferme");
  const f = regard.filtres;
  if (f?.dossier) q.set("dossier", f.dossier);
  if (f?.contact) q.set("contact", f.contact);
  if (f?.etat) q.set("etat", f.etat);
  if (f?.q.trim()) q.set("q", f.q);
  const s = q.toString();
  return s ? `/fil?${s}` : "/fil";
}
