// La page Paramètres (01 §11, invariant n° 40) : ce qu'elle ouvre, dans
// l'ordre. Pur : la page (`app/(shell)/(app)/parametres`) le rend, un test le
// tient — et tient que chaque entrée allume l'onglet Paramètres du dock.
//
// Le compte ouvre le Profil et « Se déconnecter » ferme la page : ni l'un ni
// l'autre n'est une entrée.

import { ASSISTANT } from "@/lib/assistant";
import { BILAN } from "@/lib/bilan";
import { ACTIVITES } from "@/lib/construction";
import { LES_PARCOURS } from "@/lib/parcours";

export type IconeParametres =
  | "activites"
  | "contacts"
  | "bilan"
  | "parcours"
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
    href: "/contacts",
    label: "Contacts",
    dire: "Votre annuaire et vos groupes",
    icone: "contacts",
  },
  {
    href: BILAN,
    label: "Bilan",
    dire: "Où vous en êtes, et ce que Relvo a fait",
    icone: "bilan",
  },
  {
    href: LES_PARCOURS,
    label: "Parcours",
    dire: "Ce que Relvo explique, pas à pas",
    icone: "parcours",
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

/**
 * « 3 activités · 6 boîtes e-mail · WhatsApp » (planche `M-Menu`) : ce que la
 * page Activités tient — les activités, et les messageries qui les relient.
 * Rien tant que le compte n'a ni activité ni messagerie.
 */
export function direDesActivites(
  c: Pick<ChiffresDeParametres, "activites" | "boitesEmail" | "whatsapp">,
): string | null {
  const mots = [
    c.activites > 0 ? compte(c.activites, "activité", "activités") : null,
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
  /** Ce qui reste à y faire, en pastille — ou rien. */
  reste: number | null;
};

/** Où le compte en est de ses parcours (`bilanDesParcours`). */
export type ParcoursDeParametres = { aFaire: number; direReste: string };

/**
 * Les lignes de la page, avec ce qu'elles COMPTENT : sous Activités, combien
 * le compte en a et ses messageries — ou, d'abord, la boîte qui est à
 * reconnecter (planche `M-Menu-Alerte`) : c'est dans une activité qu'elle se
 * reconnecte ; sous Contacts, l'annuaire ; sous Bilan, la semaine en cours
 * (« Cette semaine : 9 tâches faites », `direDeLaSemaine`) ; sous Parcours,
 * combien restent à faire, en pastille (planche `M-Menu`) — « Tous faits »
 * sinon. Une ligne qui n'a rien à compter garde sa phrase.
 */
export function lignesDeParametres(
  admin: boolean,
  chiffres: ChiffresDeParametres,
  parcours: ParcoursDeParametres | null = null,
  semaine: string | null = null,
): LigneDeParametres[] {
  const alerte = alerteDesMessageries(chiffres.boitesAReconnecter);
  const comptes: Record<string, string | null> = {
    [ACTIVITES]: alerte ?? direDesActivites(chiffres),
    "/contacts": direDesContacts(chiffres),
    [BILAN]: semaine,
    [LES_PARCOURS]: parcours?.direReste ?? null,
  };
  return entreesParametres(admin).map((entree) => ({
    ...entree,
    dire: comptes[entree.href] ?? entree.dire,
    alerte: entree.href === ACTIVITES && alerte !== null,
    reste:
      entree.href === LES_PARCOURS && parcours && parcours.aFaire > 0
        ? parcours.aFaire
        : null,
  }));
}

/** Les initiales du compte, pour son disque. */
export function initiales(prenom: string, nom: string): string {
  return `${prenom.trim().charAt(0)}${nom.trim().charAt(0)}`.toUpperCase();
}
