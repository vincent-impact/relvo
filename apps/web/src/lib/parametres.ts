// La page Paramètres (01 §11, invariant n° 40) : ce qu'elle ouvre, dans
// l'ordre. Pur : la page (`app/(shell)/(app)/parametres`) le rend, un test le
// tient — et tient que chaque entrée allume l'onglet Paramètres du dock.
//
// Le compte ouvre le Profil et « Se déconnecter » ferme la page : ni l'un ni
// l'autre n'est une entrée.

import { ASSISTANT } from "@/lib/assistant";

export type IconeParametres =
  | "messageries"
  | "contacts"
  | "assistant"
  | "rechercher"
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
  {
    href: "/recherche",
    label: "Rechercher",
    dire: "Un sujet, par son titre ou un contact",
    icone: "rechercher",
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

/** Les initiales du compte, pour son disque. */
export function initiales(prenom: string, nom: string): string {
  return `${prenom.trim().charAt(0)}${nom.trim().charAt(0)}`.toUpperCase();
}
