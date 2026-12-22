// LES PARCOURS (M46, 05 §11.11) — ce par quoi Relvo explique, demande et
// annonce : une suite d'écrans plein écran, sans dock, une idée par écran, une
// seule action en bas. Ici, ce qui se décide sans écran : la liste des
// parcours, où l'on y reprend, ce que dit sa barre, lequel Relvo ouvre de
// lui-même, lequel suit. Pur — un test le tient (`parcours.test.ts`).
//
// ÉCRIRE UN NOUVEAU PARCOURS (M46.10) : une entrée dans `PARCOURS`, ses écrans
// dans `components/parcours/`, et son nom dans la table de la route
// (`app/(shell)/parcours/[cle]`). Le moteur — l'état par compte, la reprise,
// le cadre d'un écran — ne se touche pas. Une mise à jour porte `depuis` :
// Relvo l'ouvre une fois aux comptes qui existaient ce jour-là.
//
// La première mise à jour, « Ce qui change » (M46.9), s'annonce à chaque
// compte LE JOUR OÙ IL PASSE AUX ACTIVITÉS, pas à une date du calendrier
// (`AU_PASSAGE`) : les comptes passent un par un, et elle montre ce que le
// passage a fait.

export type IconeDeParcours =
  | "decouvrir"
  | "activite"
  | "boite"
  | "whatsapp"
  | "installer"
  | "nouveaute";

export type Parcours = {
  /** Son nom dans l'adresse et dans l'état du compte. Ne change jamais. */
  cle: string;
  nom: string;
  icone: IconeDeParcours;
  /** Ses écrans, ceux que compte la barre d'avancement. */
  ecrans: number;
  /** Ce que sa ligne en dit : « 6 écrans », « 5 étapes ». */
  taille: string;
  /**
   * Une MISE À JOUR : le jour où elle est annoncée (AAAA-MM-JJ). Relvo l'ouvre
   * une fois aux comptes créés avant ; un compte né après n'a rien à apprendre
   * d'elle. Absent : un parcours de la chaîne, qu'on ouvre soi-même.
   * `AU_PASSAGE` : elle s'annonce au compte quand il passe aux activités.
   */
  depuis?: string;
};

/** Une mise à jour qui s'annonce au compte le jour où il passe aux activités (M37). */
export const AU_PASSAGE = "passage";

/** Ce qu'on sait du compte pour décider de ses parcours. */
export type CompteAuxParcours = {
  creeLe: Date;
  /**
   * Le passage aux activités QUI S'ANNONCE à ce compte (`passageAAnnoncer`) ;
   * rien s'il est né avec elles, ou s'il n'était jamais entré avant.
   */
  passeLe?: Date | null;
};

/**
 * Ce parcours CONCERNE-T-IL ce compte ? La chaîne, toujours. Une mise à jour,
 * seulement s'il existait quand elle s'annonce : avant son jour, ou — pour
 * celle du passage — s'il est passé.
 */
export function concerne(
  parcours: Pick<Parcours, "depuis">,
  compte: CompteAuxParcours,
): boolean {
  if (parcours.depuis === undefined) return true;
  if (parcours.depuis === AU_PASSAGE) return compte.passeLe != null;
  return compte.creeLe.getTime() < Date.parse(`${parcours.depuis}T00:00:00Z`);
}

/** Ce que le compte a gardé d'un parcours (`EtatDeParcours` du domaine). */
export type EtatDeParcours = {
  cle: string;
  etape: number;
  brouillon?: unknown;
  proposeLe: Date | null;
  faitLe: Date | null;
};

export const DECOUVRIR: Parcours = {
  cle: "decouvrir",
  nom: "Découvrir Relvo",
  icone: "decouvrir",
  ecrans: 6,
  taille: "6 écrans",
};

/** « Créer une activité » (M46.4) : il se rejoue pour chaque activité. */
export const ACTIVITE: Parcours = {
  cle: "activite",
  nom: "Créer une activité",
  icone: "activite",
  ecrans: 6,
  taille: "6 étapes",
};

/**
 * « Relier une boîte e-mail » (M46.5) : il se rejoue pour chaque boîte. Sept
 * écrans, six étapes : le dernier regarde Relvo lire, il ne demande rien.
 */
export const BOITE: Parcours = {
  cle: "boite",
  nom: "Relier une boîte e-mail",
  icone: "boite",
  ecrans: 7,
  taille: "6 étapes",
};

/**
 * « Relier WhatsApp » (M46.7) : trois écrans, deux étapes — le dernier dit
 * que c'est relié. Un seul WhatsApp par compte : relié, il sort de la chaîne.
 */
export const WHATSAPP: Parcours = {
  cle: "whatsapp",
  nom: "Relier WhatsApp",
  icone: "whatsapp",
  ecrans: 3,
  taille: "2 étapes",
};

/**
 * « Installer Relvo » (M46.8) : sur iPhone, quatre écrans et trois étapes — le
 * dernier dit que c'est fait et demande les notifications. Ailleurs, le
 * téléphone installe d'un geste : ses écrans se comptent dans
 * `lib/parcours-installer.ts`.
 */
export const INSTALLER: Parcours = {
  cle: "installer",
  nom: "Installer Relvo",
  icone: "installer",
  ecrans: 4,
  taille: "3 étapes",
};

/**
 * « Ce qui change » (M46.9) : la mise à jour qui suit le passage d'un compte
 * aux activités. Huit écrans ; un compte né avec les activités ne le voit pas.
 */
export const CE_QUI_CHANGE: Parcours = {
  cle: "ce-qui-change",
  nom: "Ce qui change",
  icone: "nouveaute",
  ecrans: 8,
  taille: "8 étapes",
  depuis: AU_PASSAGE,
};

/** Tous les parcours, dans l'ordre où la page Parcours les liste. */
export const PARCOURS: readonly Parcours[] = [
  DECOUVRIR,
  ACTIVITE,
  BOITE,
  WHATSAPP,
  INSTALLER,
  CE_QUI_CHANGE,
];

/** La page Paramètres › Parcours. */
export const LES_PARCOURS = "/parcours";

/**
 * LE PASSAGE QUI S'ANNONCE, ou null. « Ce qui change » ne parle qu'à qui
 * CONNAISSAIT RELVO AVANT son passage aux activités : il en avait vu la
 * présentation — le premier parcours de la chaîne. Un compte ouvert qui
 * n'était jamais entré passe comme les autres, mais il découvre Relvo : il n'a
 * rien à apprendre de ce qui a changé, ni ce jour-là ni ensuite.
 */
export function passageAAnnoncer(
  passeLe: Date | null | undefined,
  etats: readonly EtatDeParcours[],
  registre: readonly Parcours[] = PARCOURS,
): Date | null {
  if (!passeLe) return null;
  const premier = registre.find((p) => !p.depuis);
  const vu = etats.find((e) => e.cle === premier?.cle);
  const dates = [vu?.proposeLe, vu?.faitLe].flatMap((d) =>
    d ? [d.getTime()] : [],
  );
  if (dates.length === 0) return null;
  return Math.min(...dates) <= passeLe.getTime() ? passeLe : null;
}

/** Un parcours par sa clé, ou null. */
export function parcoursDe(
  cle: string,
  registre: readonly Parcours[] = PARCOURS,
): Parcours | null {
  return registre.find((p) => p.cle === cle) ?? null;
}

/**
 * L'adresse d'un parcours. `retour` dit où ramène la croix — la page d'où on
 * l'a ouvert ; sans lui, l'accueil.
 */
export function adresseDuParcours(cle: string, retour?: string): string {
  const base = `${LES_PARCOURS}/${cle}`;
  return retour ? `${base}?retour=${encodeURIComponent(retour)}` : base;
}

/**
 * Où ramène un parcours qu'on quitte : un chemin de l'application, jamais une
 * adresse venue d'ailleurs — et jamais un parcours, qui bouclerait.
 */
export function retourSur(retour: string | null | undefined): string {
  if (!retour || !retour.startsWith("/") || retour.startsWith("//")) return "/";
  if (retour.includes("\\")) return "/";
  if (retour === LES_PARCOURS) return retour;
  return retour.startsWith(`${LES_PARCOURS}/`) ? "/" : retour;
}

/**
 * L'écran où le parcours s'ouvre : là où on l'a quitté. Un écran qui n'existe
 * plus — le parcours a raccourci depuis — ramène au premier.
 */
export function ecranDeDepart(
  parcours: Pick<Parcours, "ecrans">,
  etat: Pick<EtatDeParcours, "etape"> | null,
): number {
  const e = etat?.etape ?? 0;
  return Number.isInteger(e) && e > 0 && e < parcours.ecrans ? e : 0;
}

/** La barre d'avancement : un trait par écran, pleins jusqu'à celui qu'on regarde. */
export function barreDAvancement(
  ecrans: number,
  courant: number,
): { pleins: boolean[]; dire: string } {
  const ici = Math.min(Math.max(courant, 0), Math.max(ecrans - 1, 0));
  return {
    pleins: Array.from({ length: ecrans }, (_, i) => i <= ici),
    dire: `Étape ${ici + 1} sur ${ecrans}`,
  };
}

/** Le nom d'un parcours en tête de ses écrans : « Parcours · Découvrir Relvo ». */
export function enTeteDuParcours(parcours: Pick<Parcours, "nom">): string {
  return `Parcours · ${parcours.nom}`;
}

/** Ce qu'une ligne dit d'un parcours sous son nom : « Parcours · 3 étapes ». */
export function tailleDuParcours(parcours: Pick<Parcours, "taille">): string {
  return `Parcours · ${parcours.taille}`;
}

const faits = (etats: readonly EtatDeParcours[]) =>
  new Set(etats.filter((e) => e.faitLe).map((e) => e.cle));

/**
 * LE PARCOURS QUE RELVO OUVRE DE LUI-MÊME, ou null. Un seul à la fois, et
 * chacun une seule fois par compte (`proposeLe`) :
 *
 * • pour un compte qui vient de passer aux activités, ce que le passage a
 *   changé — avant tout le reste : il connaît Relvo, c'est sa nouvelle forme
 *   qu'il découvre (un compte qui n'était jamais entré n'a pas de passage à
 *   s'entendre annoncer — `passageAAnnoncer`) ;
 * • le premier de la chaîne, à la première connexion ;
 * • puis chaque mise à jour, dans l'ordre, pour un compte qui existait le jour
 *   où elle est annoncée.
 *
 * Un compte qui arrive ne voit pas les mises à jour d'avant lui.
 */
export function parcoursAOuvrir(
  compte: CompteAuxParcours,
  etats: readonly EtatDeParcours[],
  registre: readonly Parcours[] = PARCOURS,
): Parcours | null {
  const vus = new Set(
    etats.filter((e) => e.proposeLe || e.faitLe).map((e) => e.cle),
  );
  const aOuvrir = (p: Parcours) => !vus.has(p.cle) && concerne(p, compte);
  const duPassage = registre.find((p) => p.depuis === AU_PASSAGE && aOuvrir(p));
  if (duPassage) return duPassage;
  const premier = registre.find((p) => !p.depuis);
  if (premier && !vus.has(premier.cle)) return premier;
  return registre.find((p) => p.depuis !== undefined && aOuvrir(p)) ?? null;
}

/**
 * LE PARCOURS SUIVANT (M46.11) : dans la chaîne, le premier après celui-ci qui
 * n'est pas fait ; null quand tout est joué. `dejaFaits` ajoute ce que les
 * faits du compte disent — une boîte reliée sans passer par son parcours.
 */
export function parcoursSuivant(
  cle: string,
  etats: readonly EtatDeParcours[],
  registre: readonly Parcours[] = PARCOURS,
  dejaFaits: readonly string[] = [],
): Parcours | null {
  const joues = faits(etats);
  for (const c of dejaFaits) joues.add(c);
  const chaine = registre.filter((p) => !p.depuis);
  const ici = chaine.findIndex((p) => p.cle === cle);
  return (
    chaine.slice(ici + 1).find((p) => !joues.has(p.cle)) ??
    // Une mise à jour ne fait pas partie de la chaîne : après elle, on reprend
    // la chaîne où le compte en est.
    (ici === -1 ? chaine.find((p) => !joues.has(p.cle)) : undefined) ??
    null
  );
}

/**
 * LA CHAÎNE EST JOUÉE — combien de parcours elle compte, ou null tant qu'il en
 * reste un. `sauf` est celui qu'on termine à l'instant ; `dejaFaits`, ce que
 * les faits du compte disent.
 */
export function chaineJouee(
  etats: readonly EtatDeParcours[],
  dejaFaits: readonly string[] = [],
  sauf?: string,
  registre: readonly Parcours[] = PARCOURS,
): number | null {
  const joues = faits(etats);
  for (const c of dejaFaits) joues.add(c);
  if (sauf) joues.add(sauf);
  const chaine = registre.filter((p) => !p.depuis);
  return chaine.every((p) => joues.has(p.cle)) ? chaine.length : null;
}
