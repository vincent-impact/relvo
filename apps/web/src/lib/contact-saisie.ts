import type { ActiviteDeContact, RoleDeContact } from "@/lib/contacts";
import { ROLES } from "@/lib/contacts";

// MODIFIER ET CRÉER UN CONTACT (M44.8, planches `M-Contact-Modifier`,
// `M-Contact-Nouveau`) — ce que le formulaire tient, ce qu'il refuse, et ce
// qu'il envoie. Module pur : l'écran de modification et la feuille « Nouveau
// contact » lisent les mêmes règles, tenues par `contact-saisie.test.ts`.
//
// Ce qui ne change pas ne part pas : le rôle et les activités ne s'envoient que
// si le dirigeant y a touché — sa correction l'emporte ensuite sur ce que Relvo
// poserait, et confirmer sans rien changer n'est pas corriger.

export type SaisieDeContact = {
  firstName: string;
  lastName: string;
  company: string;
  /** Un seul, ou aucun : « autre » ne se choisit pas, il se déduit. */
  role: RoleDeContact | null;
  /** Les activités qu'il sert — une, le plus souvent. */
  activites: string[];
  /** La principale d'abord ; toujours au moins un champ, même vide. */
  emails: string[];
  phones: string[];
};

const auMoinsUn = (valeurs: (string | null)[]) => {
  const liste = valeurs.map((v) => v ?? "").filter((v, i) => i === 0 || v);
  return liste.length > 0 ? liste : [""];
};

/** La saisie d'une fiche qui existe. */
export function saisieDuContact(
  contact: {
    firstName: string | null;
    lastName: string;
    company: string | null;
    role: string | null;
    email: string | null;
    additionalEmails: string[];
    phone: string | null;
    additionalPhones: string[];
  },
  activites: { id: string }[],
): SaisieDeContact {
  return {
    firstName: contact.firstName ?? "",
    lastName: contact.lastName,
    company: contact.company ?? "",
    role: ROLES.find((r) => r.role === contact.role)?.role ?? null,
    activites: activites.map((a) => a.id),
    emails: auMoinsUn([contact.email, ...contact.additionalEmails]),
    phones: auMoinsUn([contact.phone, ...contact.additionalPhones]),
  };
}

/** « Prénom Nom » : le dernier mot est le nom, le reste le prénom. */
export function decouperLeNom(entier: string | null | undefined): {
  firstName: string;
  lastName: string;
} {
  const mots = (entier ?? "").trim().split(/\s+/).filter(Boolean);
  return mots.length <= 1
    ? { firstName: "", lastName: mots[0] ?? "" }
    : { firstName: mots.slice(0, -1).join(" "), lastName: mots.at(-1)! };
}

/** Ce qu'on sait déjà de quelqu'un qu'on enregistre depuis une conversation. */
export type ContactConnu = {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
};

/**
 * La saisie d'un nouveau contact. La première activité du compte est prise
 * d'office — on la change d'un toucher ; sans activité proposée, aucune : Relvo
 * la posera d'après la boîte où il écrira.
 */
export function nouvelleSaisie(
  activites: Pick<ActiviteDeContact, "id">[],
  connu: ContactConnu = {},
): SaisieDeContact {
  return {
    ...decouperLeNom(connu.name),
    company: "",
    role: null,
    activites: activites[0] ? [activites[0].id] : [],
    emails: [connu.email?.trim() ?? ""],
    phones: [connu.phone?.trim() ?? ""],
  };
}

/** Prendre ou lâcher une puce. */
export const basculer = <T>(liste: T[], valeur: T): T[] =>
  liste.includes(valeur)
    ? liste.filter((v) => v !== valeur)
    : [...liste, valeur];

const E_MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type RefusDeSaisie = {
  lastName?: string;
  /** Un refus par champ d'adresse, à son rang. */
  emails?: (string | null)[];
};

/** Ce que le formulaire refuse, champ par champ — ou rien. */
export function refusDeSaisie(saisie: SaisieDeContact): RefusDeSaisie | null {
  const refus: RefusDeSaisie = {};
  if (!saisie.lastName.trim()) refus.lastName = "Le nom est requis.";
  const emails = saisie.emails.map((e) =>
    e.trim() && !E_MAIL.test(e.trim())
      ? "Cette adresse n'est pas complète."
      : null,
  );
  if (emails.some(Boolean)) refus.emails = emails;
  return Object.keys(refus).length > 0 ? refus : null;
}

const propres = (valeurs: string[]) => [
  ...new Set(valeurs.map((v) => v.trim()).filter(Boolean)),
];

/** Les champs de la fiche, tels que le domaine les attend. */
export function ficheAEnregistrer(saisie: SaisieDeContact) {
  const [email = null, ...additionalEmails] = propres(
    saisie.emails.map((e) => e.toLowerCase()),
  );
  const [phone = null, ...additionalPhones] = propres(saisie.phones);
  return {
    firstName: saisie.firstName.trim() || null,
    lastName: saisie.lastName.trim(),
    company: saisie.company.trim() || null,
    email,
    additionalEmails,
    phone,
    additionalPhones,
  };
}

/**
 * Le rôle à envoyer, ou `undefined` s'il n'a pas bougé. Lâcher le rôle posé,
 * c'est dire « aucun de ceux-là » : `other`, que Relvo ne récrira pas.
 */
export function roleAEnregistrer(
  saisie: SaisieDeContact,
  avant: SaisieDeContact,
): RoleDeContact | "other" | undefined {
  return saisie.role === avant.role ? undefined : (saisie.role ?? "other");
}

/** Les activités à envoyer — le jeu entier —, ou `null` s'il n'a pas bougé. */
export function activitesAEnregistrer(
  saisie: SaisieDeContact,
  avant: SaisieDeContact,
): string[] | null {
  const memes =
    saisie.activites.length === avant.activites.length &&
    saisie.activites.every((id) => avant.activites.includes(id));
  return memes ? null : saisie.activites;
}

/** Ce que coûte la suppression : rien de ce qu'on a échangé ne part avec lui. */
export function coutDeSupprimer(nom: string) {
  return {
    question: `Supprimer « ${nom} » ?`,
    phrase:
      "Il sort de l'annuaire. Ses conversations et ses sujets restent, sans son nom.",
    confirmer: "Supprimer le contact",
    garder: "Garder le contact",
  };
}
