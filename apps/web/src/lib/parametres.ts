// La page Paramètres (01 §11, invariant n° 40) : ce qu'elle ouvre, dans
// l'ordre. Pur : la page (`app/(shell)/(app)/parametres`) le rend, un test le
// tient — et tient que chaque entrée allume l'onglet Paramètres du dock.
//
// Le compte ouvre le Profil et « Se déconnecter » ferme la page : ni l'un ni
// l'autre n'est une entrée.

import { ASSISTANT } from "@/lib/assistant";
import { ACTIVITES } from "@/lib/construction";

export type IconeParametres =
  | "activites"
  | "messageries"
  | "contacts"
  | "assistant"
  | "backoffice";

export type EntreeParametres = {
  href: string;
  label: string;
  /** Ce que la page tient, en une ligne — jamais un chiffre non compté. */
  dire: string;
  icone: IconeParametres;
};

export const PARAMETRES = "/parametres";
export const PROFIL = "/profil";
/** Changer son mot de passe : un écran poussé depuis le Profil. */
export const MOT_DE_PASSE = "/profil/mot-de-passe";
/** Le tunnel « mot de passe oublié », ouvert avec ou sans session. */
export const MOT_DE_PASSE_OUBLIE = "/mot-de-passe-oublie";

/** La ligne « Mot de passe » du Profil : un compte entré par Google n'en a pas encore. */
export function ligneDuMotDePasse(aUnMotDePasse: boolean): string {
  return aUnMotDePasse ? "Le changer" : "En définir un";
}

export const ENTREES_PARAMETRES: EntreeParametres[] = [
  {
    href: ACTIVITES,
    label: "Activités",
    dire: "Vos activités, leurs dossiers, leurs messageries",
    icone: "activites",
  },
  {
    href: "/canaux",
    label: "Messageries",
    dire: "Vos boîtes e-mail et WhatsApp",
    icone: "messageries",
  },
  {
    href: "/contacts",
    label: "Contacts",
    dire: "Votre annuaire et vos groupes",
    icone: "contacts",
  },
  {
    href: ASSISTANT,
    label: "Assistant",
    dire: "Sa lecture, les notifications, l’espace",
    icone: "assistant",
  },
];

/** Pour les seuls administrateurs, en dernier : on change de zone. */
export const ENTREE_BACKOFFICE: EntreeParametres = {
  href: "/admin",
  label: "Backoffice",
  dire: "Les comptes, le stockage",
  icone: "backoffice",
};

export function entreesParametres(admin: boolean): EntreeParametres[] {
  return admin
    ? [...ENTREES_PARAMETRES, ENTREE_BACKOFFICE]
    : ENTREES_PARAMETRES;
}

/** Ce que la page compte (`chiffresDeParametres`, dans le domaine). */
export type ChiffresDeParametres = {
  activites: number;
  boitesEmail: number;
  whatsapp: boolean;
  boitesAReconnecter: number;
  contacts: number;
  groupes: number;
};

const compte = (n: number, un: string, plusieurs: string) =>
  `${n} ${n > 1 ? plusieurs : un}`;

/** « 3 activités » — ou rien tant que le compte n'en a pas. */
export function direDesActivites(
  c: Pick<ChiffresDeParametres, "activites">,
): string | null {
  return c.activites > 0 ? compte(c.activites, "activité", "activités") : null;
}

/** « 6 boîtes e-mail · WhatsApp » — ou rien tant qu'aucune boîte n'est reliée. */
export function direDesMessageries(
  c: Pick<ChiffresDeParametres, "boitesEmail" | "whatsapp">,
): string | null {
  const mots = [
    c.boitesEmail > 0
      ? compte(c.boitesEmail, "boîte e-mail", "boîtes e-mail")
      : null,
    c.whatsapp ? "WhatsApp" : null,
  ].filter(Boolean);
  return mots.length > 0 ? mots.join(" · ") : null;
}

/** « 1 boîte à reconnecter » — ce qui demande l'attention, ou rien. */
export function alerteDesMessageries(aReconnecter: number): string | null {
  return aReconnecter > 0
    ? `${compte(aReconnecter, "boîte", "boîtes")} à reconnecter`
    : null;
}

/** « 128 contacts · 6 groupes » — ou rien tant que l'annuaire est vide. */
export function direDesContacts(
  c: Pick<ChiffresDeParametres, "contacts" | "groupes">,
): string | null {
  const mots = [
    c.contacts > 0 ? compte(c.contacts, "contact", "contacts") : null,
    c.groupes > 0 ? compte(c.groupes, "groupe", "groupes") : null,
  ].filter(Boolean);
  return mots.length > 0 ? mots.join(" · ") : null;
}

export type LigneDeParametres = EntreeParametres & {
  /** La ligne demande l'attention : sa phrase le dit, en ambre. */
  alerte: boolean;
};

/**
 * Les lignes de la page, avec ce qu'elles COMPTENT : sous Activités, combien
 * le compte en a ; sous Messageries, les
 * boîtes reliées — ou, d'abord, celle qui est à reconnecter ; sous Contacts,
 * l'annuaire. Une ligne qui n'a rien à compter garde sa phrase.
 */
export function lignesDeParametres(
  admin: boolean,
  chiffres: ChiffresDeParametres,
): LigneDeParametres[] {
  const alerte = alerteDesMessageries(chiffres.boitesAReconnecter);
  const comptes: Record<string, string | null> = {
    [ACTIVITES]: direDesActivites(chiffres),
    "/canaux": alerte ?? direDesMessageries(chiffres),
    "/contacts": direDesContacts(chiffres),
  };
  return entreesParametres(admin).map((entree) => ({
    ...entree,
    dire: comptes[entree.href] ?? entree.dire,
    alerte: entree.href === "/canaux" && alerte !== null,
  }));
}

/** Les initiales du compte, pour son disque. */
export function initiales(prenom: string, nom: string): string {
  return `${prenom.trim().charAt(0)}${nom.trim().charAt(0)}`.toUpperCase();
}
