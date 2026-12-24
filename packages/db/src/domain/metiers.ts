import type { Sector } from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { slugify } from "./helpers";

// LES MÉTIERS ET LEURS DOSSIERS TYPES (M36.12, M46.4). Une activité a un
// métier, ou n'en a pas — une association, la vie personnelle. Le parcours
// « Créer une activité » propose ceux-ci, et chacun vient avec ses dossiers :
// le dirigeant en retire, en ajoute, change une icône avant de créer.
//
// Le métier s'écrit sur l'activité EN CLAIR (`Activity.metier`) : c'est avec
// ces mots que Relvo lit ses messages. Il peut en porter PLUSIEURS, séparés
// d'une virgule — des métiers proposés, des mots que le dirigeant ajoute
// (« Restauration, Traiteur, Épicerie fine »). La clé ne sert qu'à retrouver
// les dossiers proposés. Un mot ajouté à la main ne propose aucun dossier ;
// « Ce n'est pas un métier » non plus.
//
// Les icônes sont des clés du jeu de dossiers, que le rendu tient
// (`FOLDER_ICONS`, côté application) — `metiers.test.ts` le vérifie là-bas.

export type DossierType = { nom: string; icone: string };

export type Metier = {
  cle: string;
  nom: string;
  /**
   * Le SECTEUR dont il relève : celui dont Relvo charge le socle — son
   * vocabulaire, ses acteurs, ses délais (05 §10.1). Absent : aucun socle, il
   * lit avec le mot du métier, que l'activité porte.
   */
  secteur?: Sector;
  dossiers: readonly DossierType[];
};

const ADMINISTRATIF: DossierType = { nom: "Administratif", icone: "files" };

export const METIERS: readonly Metier[] = [
  {
    cle: "restauration",
    nom: "Restauration",
    secteur: "food",
    dossiers: [
      { nom: "Clients", icone: "utensils" },
      { nom: "Fournisseurs", icone: "boxes" },
      { nom: "Équipe", icone: "users" },
      ADMINISTRATIF,
    ],
  },
  {
    cle: "batiment",
    nom: "Bâtiment",
    secteur: "construction",
    dossiers: [
      { nom: "Chantiers", icone: "wrench" },
      { nom: "Fournisseurs", icone: "boxes" },
      { nom: "Équipe", icone: "users" },
      ADMINISTRATIF,
    ],
  },
  {
    cle: "commerce",
    nom: "Commerce",
    dossiers: [
      { nom: "Clients", icone: "banknote" },
      { nom: "Fournisseurs", icone: "boxes" },
      { nom: "Équipe", icone: "users" },
      ADMINISTRATIF,
    ],
  },
  {
    cle: "coaching",
    nom: "Coaching",
    dossiers: [
      { nom: "Clients", icone: "users" },
      { nom: "Séances", icone: "calendar" },
      { nom: "Prospects", icone: "megaphone" },
      ADMINISTRATIF,
    ],
  },
  {
    cle: "sport",
    nom: "Sport",
    dossiers: [
      { nom: "Adhérents", icone: "users" },
      { nom: "Cours", icone: "calendar" },
      { nom: "Événements", icone: "megaphone" },
      ADMINISTRATIF,
    ],
  },
  {
    cle: "bien-etre",
    nom: "Bien-être",
    dossiers: [
      { nom: "Clients", icone: "users" },
      { nom: "Rendez-vous", icone: "calendar" },
      { nom: "Fournisseurs", icone: "boxes" },
      ADMINISTRATIF,
    ],
  },
  {
    cle: "developpement-web",
    nom: "Développement web",
    dossiers: [
      { nom: "Clients", icone: "building" },
      { nom: "Projets", icone: "wrench" },
      { nom: "Prospects", icone: "megaphone" },
      ADMINISTRATIF,
    ],
  },
  {
    cle: "conseil",
    nom: "Conseil",
    dossiers: [
      { nom: "Clients", icone: "building" },
      { nom: "Missions", icone: "calendar" },
      { nom: "Prospects", icone: "megaphone" },
      ADMINISTRATIF,
    ],
  },
  {
    cle: "developpement-commercial",
    nom: "Développement commercial",
    dossiers: [
      { nom: "Prospects", icone: "megaphone" },
      { nom: "Clients", icone: "building" },
      { nom: "Partenaires", icone: "users" },
      ADMINISTRATIF,
    ],
  },
  {
    cle: "immobilier",
    nom: "Immobilier",
    dossiers: [
      { nom: "Biens", icone: "building" },
      { nom: "Acquéreurs", icone: "users" },
      { nom: "Vendeurs", icone: "banknote" },
      ADMINISTRATIF,
    ],
  },
  {
    cle: "artisanat",
    nom: "Artisanat",
    dossiers: [
      { nom: "Clients", icone: "users" },
      { nom: "Commandes", icone: "boxes" },
      { nom: "Fournisseurs", icone: "truck" },
      ADMINISTRATIF,
    ],
  },
  {
    cle: "evenementiel",
    nom: "Événementiel",
    dossiers: [
      { nom: "Événements", icone: "calendar" },
      { nom: "Clients", icone: "users" },
      { nom: "Prestataires", icone: "truck" },
      ADMINISTRATIF,
    ],
  },
];

/** Les dossiers qu'un métier propose ; aucun pour un métier écrit à la main, ou sans métier. */
export function dossiersTypesDe(
  cle: string | null | undefined,
): readonly DossierType[] {
  return METIERS.find((m) => m.cle === cle)?.dossiers ?? [];
}

/** Les mots du métier d'une activité, tels qu'elle les porte : un par virgule. */
export function motsDuMetier(metier: string | null | undefined): string[] {
  return (metier ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
}

/**
 * LES SECTEURS D'UN COMPTE : ceux du métier de ses activités, et ceux que le
 * compte portait avant d'avoir des activités (`Account.sectors`, que plus rien
 * n'écrit). C'est ce qui choisit les socles de la couche Produit.
 */
export async function secteursDuCompte(
  db: TenantDb | Tx,
  dAvant: readonly Sector[],
): Promise<Sector[]> {
  const activites = await db.activity.findMany({
    where: { metier: { not: null } },
    select: { metier: true },
  });
  const secteurs = new Set<Sector>(dAvant);
  for (const a of activites) {
    // Une activité peut dire plusieurs métiers : chacun compte.
    for (const mot of motsDuMetier(a.metier)) {
      const cle = slugify(mot);
      const secteur = METIERS.find((m) => m.cle === cle)?.secteur;
      if (secteur) secteurs.add(secteur);
    }
  }
  return [...secteurs];
}
