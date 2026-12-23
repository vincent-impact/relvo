import {
  motDuRole,
  type PointDActivite,
  pointsDActivite,
  quandLeDernierMessage,
} from "@/lib/contacts";
import { contactFullName, initialsFor } from "@/lib/display";

// LA FICHE D'UN CONTACT (M44.7, planche `M-Contact`) — qui c'est, son rôle et
// son activité, ce que Relvo en sait, puis ce qu'on vient y chercher : sa
// conversation, ses coordonnées, ses sujets en cours. Elle MÈNE à ce qu'on a
// échangé, elle ne le montre pas : aucun message ne se lit ici, et l'on n'y
// répond pas — la conversation reste la seule surface d'affichage et de
// réponse (invariant n° 11). Module pur : les mots et les lignes, lus par la
// page et tenus par `contact-fiche.test.ts`.

export const CONTACTS = "/contacts";

/** L'adresse d'une fiche. */
export const ficheDuContact = (id: string) => `${CONTACTS}/${id}`;

/** Où ramène la flèche : la page d'où l'on vient, si elle est de Relvo ; sinon l'annuaire. */
export function retourDeLaFiche(from: string | null | undefined): string {
  return from && from.startsWith("/") && !from.startsWith("//")
    ? from
    : CONTACTS;
}

export type EnteteDeContact = {
  nom: string;
  /** Ses initiales, ou rien quand son nom n'en est pas un (une adresse, un numéro). */
  initiales: string | null;
  entreprise: string | null;
  /** « Fournisseur », « Client » — ou rien : « autre » ne dit rien. */
  role: string | null;
  /** Créé par Relvo, pas encore vérifié : la fiche le dit (invariant n° 12). */
  aCompleter: boolean;
  activites: PointDActivite[];
};

export function enteteDeContact(
  contact: {
    firstName: string | null;
    lastName: string;
    company: string | null;
    role: string | null;
    status: string;
  },
  activites: { name: string; color: string }[],
): EnteteDeContact {
  const nom = contactFullName(contact);
  const entreprise = contact.company?.trim() || null;
  return {
    nom,
    initiales: initialsFor(nom),
    // L'entreprise ne se redit pas quand le contact EST l'entreprise.
    entreprise: entreprise && entreprise !== nom.trim() ? entreprise : null,
    role: motDuRole(contact.role),
    aCompleter: contact.status === "auto",
    activites: pointsDActivite(activites),
  };
}

export type ConversationDeFiche = {
  id: string;
  /** « Dernier message le 13 déc. · contact@exemple.fr » — quand, et par quelle boîte. */
  dessous: string;
  /** Sa page, d'où la flèche ramène à la fiche. */
  href: string;
};

/** Ses conversations : une ligne chacune, qui l'ouvre. */
export function conversationsDeFiche(
  conversations: {
    id: string;
    boite: string;
    lastMessageAt: Date | string | null;
  }[],
  contactId: string,
  now: Date,
): ConversationDeFiche[] {
  const retour = encodeURIComponent(ficheDuContact(contactId));
  return conversations.map((c) => {
    const quand = quandLeDernierMessage(c.lastMessageAt, now);
    return {
      id: c.id,
      dessous: [quand ? `Dernier message ${quand}` : null, c.boite]
        .filter(Boolean)
        .join(" · "),
      href: `/conversations/${c.id}?from=${retour}`,
    };
  });
}

/** Ce que la fiche dit de la coordonnée d'où vient son dernier message. */
export const MOT_ECRIT_D_ICI = "il vous écrit d'ici";

export type Coordonnee = {
  genre: "email" | "telephone";
  /** « E-mail », « E-mail 2 », « Téléphone ». */
  nom: string;
  valeur: string;
  /** C'est d'elle qu'est parti son dernier message. */
  ecritDIci: boolean;
  /** Une adresse écrit, un numéro appelle. */
  href: string;
};

/** Ses coordonnées : les adresses, puis les numéros — la principale d'abord. */
export function coordonneesDuContact(
  contact: {
    email: string | null;
    additionalEmails: string[];
    phone: string | null;
    additionalPhones: string[];
  },
  ecritDe: string | null,
): Coordonnee[] {
  const propres = (valeurs: (string | null)[]) => [
    ...new Set(valeurs.map((v) => v?.trim() ?? "").filter(Boolean)),
  ];
  const ligne = (
    genre: Coordonnee["genre"],
    mot: string,
    valeur: string,
    rang: number,
  ): Coordonnee => ({
    genre,
    nom: rang === 0 ? mot : `${mot} ${rang + 1}`,
    valeur,
    ecritDIci: valeur === ecritDe?.trim(),
    href:
      genre === "email"
        ? `mailto:${valeur}`
        : `tel:${valeur.replace(/[^\d+]/g, "")}`,
  });
  return [
    ...propres([contact.email, ...contact.additionalEmails]).map((v, i) =>
      ligne("email", "E-mail", v, i),
    ),
    ...propres([contact.phone, ...contact.additionalPhones]).map((v, i) =>
      ligne("telephone", "Téléphone", v, i),
    ),
  ];
}

/** « 1 sujet en cours », « 3 sujets en cours » — rien quand il n'y en a pas. */
export function compteDeSujetsEnCours(n: number): string | null {
  return n > 0 ? `${n} sujet${n > 1 ? "s" : ""} en cours` : null;
}

/** L'adresse d'un sujet ouvert depuis la fiche : sa flèche y ramène. */
export const sujetDepuisLaFiche = (subjectId: string, contactId: string) =>
  `/sujets/${subjectId}?from=${encodeURIComponent(ficheDuContact(contactId))}`;
