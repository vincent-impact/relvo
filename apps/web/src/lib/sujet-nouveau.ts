import type { ActiviteDeSujets, DossierDeSujets } from "@/lib/sujets";

// ─────────────────────────────────────────────────────────────────────────────
// OUVRIR UN SUJET À LA MAIN (M39.9, planches `S-Creer-Sujet`,
// `S-Creer-Sujet-Choix`) — les règles de la feuille « Nouveau sujet », sans
// React : dans quelle activité le sujet s'ouvre, quels dossiers elle propose,
// et ce qui part au domaine.
//
// Un sujet a UNE activité, et son dossier est un dossier de CETTE activité :
// la feuille ne laisse donc jamais choisir l'un sans l'autre, et changer
// d'activité retire le dossier.
// ─────────────────────────────────────────────────────────────────────────────

/** L'interlocuteur qu'on peut nommer : un contact du compte. */
export type InterlocuteurPossible = {
  id: string;
  name: string;
  company: string | null;
};

export type ActiviteDuNouveauSujet = {
  /** Où le sujet s'ouvrira ; aucune pour un compte qui n'a pas d'activité. */
  activite: ActiviteDeSujets | null;
  /** La pastille ne se montre que s'il y a un choix à faire. */
  aChoisir: boolean;
};

/**
 * L'activité du sujet qu'on ouvre : celle qu'on vient de choisir dans la
 * feuille ; sinon celle qu'on regarde sur la page ; sinon la première du
 * compte. Une activité inconnue ne compte pas.
 */
export function activiteDuNouveauSujet({
  activites,
  regardee,
  choisie,
}: {
  activites: readonly ActiviteDeSujets[];
  /** L'activité dont la page montre les sujets — aucune sous « Toutes ». */
  regardee: string | null;
  /** Celle que le dirigeant a prise dans la feuille. */
  choisie: string | null;
}): ActiviteDuNouveauSujet {
  const trouver = (id: string | null) =>
    id ? (activites.find((a) => a.id === id) ?? null) : null;
  return {
    activite: trouver(choisie) ?? trouver(regardee) ?? activites[0] ?? null,
    aChoisir: activites.length > 1,
  };
}

/** Le dossier choisi, s'il est bien de cette activité — sinon aucun. */
export function dossierDuNouveauSujet(
  activite: ActiviteDeSujets | null,
  dossierId: string | null,
): DossierDeSujets | null {
  if (!activite || !dossierId) return null;
  return activite.dossiers.find((d) => d.id === dossierId) ?? null;
}

/** Les contacts qu'une recherche retient, par nom ou par entreprise. */
export function interlocuteursTrouves(
  contacts: readonly InterlocuteurPossible[],
  recherche: string,
): InterlocuteurPossible[] {
  const q = sansAccent(recherche);
  if (!q) return [...contacts];
  return contacts.filter(
    (c) =>
      sansAccent(c.name).includes(q) || sansAccent(c.company ?? "").includes(q),
  );
}

const sansAccent = (texte: string) =>
  texte
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();

/**
 * Ce qui part au domaine — rien tant que le sujet n'a pas d'intitulé. Le
 * dossier n'est gardé que s'il est de l'activité ; l'urgence est la seule
 * priorité qui se pose à la main.
 */
export function nouveauSujet({
  intitule,
  activite,
  dossierId,
  interlocuteurId,
  urgent,
}: {
  intitule: string;
  activite: ActiviteDeSujets | null;
  dossierId: string | null;
  interlocuteurId: string | null;
  urgent: boolean;
}): {
  title: string;
  activityId: string | null;
  folderId: string | null;
  contactIds: string[];
  priority: "urgent" | "normal";
} | null {
  const title = intitule.trim();
  if (!title) return null;
  return {
    title,
    activityId: activite?.id ?? null,
    folderId: dossierDuNouveauSujet(activite, dossierId)?.id ?? null,
    contactIds: interlocuteurId ? [interlocuteurId] : [],
    priority: urgent ? "urgent" : "normal",
  };
}
