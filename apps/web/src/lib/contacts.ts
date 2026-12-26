import { ACTIVITES, couleurActivite } from "@/lib/activites";
import { contactFullName, initialsFor } from "@/lib/display";

// L'ANNUAIRE (M44.5, planches `M-Contacts`, `M-Contacts-Recherche`,
// `M-Contacts-Vide`) — ce qu'une ligne dit d'un contact, comment la liste se
// range par lettre, et ce que la recherche « Nom ou entreprise » trouve. Pur :
// `components/contacts/annuaire.tsx` le rend, un test le tient.

/** Les cinq rôles qu'un contact peut tenir, dans l'ordre où on les choisit. */
export const ROLES = [
  { role: "supplier", mot: "Fournisseur" },
  { role: "customer", mot: "Client" },
  { role: "employee", mot: "Équipe" },
  { role: "administration", mot: "Administration" },
  { role: "partner", mot: "Partenaire" },
] as const;

export type RoleDeContact = (typeof ROLES)[number]["role"];

/** Le rôle, dans les mots du dirigeant ; « autre » ne dit rien, donc rien. */
export function motDuRole(role: string | null | undefined): string | null {
  return ROLES.find((r) => r.role === role)?.mot ?? null;
}

export type ActiviteDeContact = { id: string; name: string; color: string };

/** Ce que l'annuaire reçoit d'un contact (`listerAnnuaire`, dans le domaine). */
export type ContactDAnnuaire = {
  id: string;
  firstName: string | null;
  lastName: string;
  company: string | null;
  role: string | null;
  /** `auto` : Relvo a créé la fiche, le dirigeant ne l'a pas encore vérifiée. */
  status: string;
  activites: ActiviteDeContact[];
};

/** Un point d'activité au bout d'une ligne : sa teinte, et son nom pour qui ne voit pas. */
export type PointDActivite = { nom: string; couleur: string };

export function pointsDActivite(
  activites: { name: string; color: string }[],
): PointDActivite[] {
  return activites.flatMap((a) => {
    const couleur = couleurActivite(a.color);
    return couleur ? [{ nom: a.name, couleur }] : [];
  });
}

export type LigneDeContact = {
  id: string;
  nom: string;
  /** Ses initiales, ou rien quand son nom n'en est pas un (une adresse, un numéro). */
  initiales: string | null;
  /** « Atelier Lumen · Fournisseur » — son entreprise, puis son rôle. */
  dessous: string | null;
  /** Créé par Relvo, pas encore vérifié : la ligne le dit (invariant n° 12). */
  aCompleter: boolean;
  points: PointDActivite[];
};

export function ligneDeContact(contact: ContactDAnnuaire): LigneDeContact {
  const nom = contactFullName(contact);
  // L'entreprise ne se redit pas quand le contact EST l'entreprise.
  const entreprise =
    contact.company && contact.company.trim() !== nom.trim()
      ? contact.company.trim()
      : null;
  const dessous = [entreprise, motDuRole(contact.role)]
    .filter(Boolean)
    .join(" · ");
  return {
    id: contact.id,
    nom,
    initiales: initialsFor(nom),
    dessous: dessous || null,
    aCompleter: contact.status === "auto",
    points: pointsDActivite(contact.activites),
  };
}

/** Sans casse ni accent : « nim » trouve « Nîmes ». */
export const sansAccent = (texte: string) =>
  texte.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** La recherche de l'annuaire : par le nom affiché, ou par l'entreprise. */
export function chercherDesContacts(
  contacts: ContactDAnnuaire[],
  recherche: string,
): ContactDAnnuaire[] {
  const q = sansAccent(recherche);
  if (!q) return contacts;
  return contacts.filter(
    (c) =>
      sansAccent(contactFullName(c)).includes(q) ||
      sansAccent(c.company ?? "").includes(q),
  );
}

const parNom = (a: LigneDeContact, b: LigneDeContact) =>
  sansAccent(a.nom).localeCompare(sansAccent(b.nom), "fr");

/** Les lignes trouvées, par nom — sans lettres : une recherche est une liste courte. */
export function lignesTrouvees(
  contacts: ContactDAnnuaire[],
  recherche: string,
): LigneDeContact[] {
  return chercherDesContacts(contacts, recherche)
    .map(ligneDeContact)
    .sort(parNom);
}

export type SectionDAnnuaire = { lettre: string; lignes: LigneDeContact[] };

/**
 * L'annuaire, par lettre. La lettre est la première du nom AFFICHÉ — « Karim
 * Benali » sous K : ranger par nom de famille en écrivant le prénom d'abord
 * contredirait ce que l'œil lit. Ce qui ne commence pas par une lettre va sous
 * « # », en dernier.
 */
export function annuaireParLettre(
  contacts: ContactDAnnuaire[],
): SectionDAnnuaire[] {
  const sections = new Map<string, LigneDeContact[]>();
  for (const ligne of contacts.map(ligneDeContact).sort(parNom)) {
    const premiere = sansAccent(ligne.nom).charAt(0).toUpperCase();
    const lettre = premiere >= "A" && premiere <= "Z" ? premiere : "#";
    sections.set(lettre, [...(sections.get(lettre) ?? []), ligne]);
  }
  return [...sections]
    .map(([lettre, lignes]) => ({ lettre, lignes }))
    .sort((a, b) =>
      a.lettre === "#"
        ? 1
        : b.lettre === "#"
          ? -1
          : a.lettre.localeCompare(b.lettre),
    );
}

/** Un nom découpé pour y marquer ce que la recherche a trouvé. */
export type Morceau = { texte: string; trouve: boolean };

/** Marque, dans un nom, chaque passage que la recherche trouve — sans casse ni accent. */
export function surligner(nom: string, recherche: string): Morceau[] {
  const q = sansAccent(recherche);
  if (!q) return [{ texte: nom, trouve: false }];
  // Lettre à lettre : un accent se replie sur sa lettre, les longueurs tiennent.
  const plie = [...nom].map((c) => sansAccent(c) || c.toLowerCase());
  const lettres = [...nom];
  const morceaux: Morceau[] = [];
  let i = 0;
  let courant = "";
  const pousser = (texte: string, trouve: boolean) => {
    if (texte) morceaux.push({ texte, trouve });
  };
  while (i < lettres.length) {
    let j = i;
    let lu = "";
    while (j < lettres.length && lu.length < q.length) {
      lu += plie[j];
      j += 1;
    }
    if (lu === q) {
      pousser(courant, false);
      courant = "";
      pousser(lettres.slice(i, j).join(""), true);
      i = j;
    } else {
      courant += lettres[i];
      i += 1;
    }
  }
  pousser(courant, false);
  return morceaux;
}

// ── Les groupes (M44.6, planche `M-Contacts-Groupes`) ──────────────────────

/** Ce que l'annuaire reçoit d'un groupe (`listerGroupes`, dans le domaine). */
export type GroupeDAnnuaire = {
  id: string;
  title: string;
  lastMessageAt: Date | string | null;
  ignore: boolean;
  activites: ActiviteDeContact[];
};

export type LigneDeGroupe = {
  id: string;
  nom: string;
  /** « Dernier message hier » — rien tant que le groupe n'a rien dit. */
  dessous: string | null;
  /** Ignoré : la ligne le dit, à la place des points. */
  ignore: boolean;
  points: PointDActivite[];
};

export const PARIS = "Europe/Paris";
/** Le jour d'une date, à Paris : « 2026-12-26 ». */
export const jourDeParis = (d: Date) =>
  new Intl.DateTimeFormat("fr-CA", { timeZone: PARIS }).format(d);

/**
 * Quand le dernier message est arrivé, à l'échelle où cela se lit :
 * « à 9 h 12 » aujourd'hui, « hier », « lundi » dans la semaine, puis
 * « le 9 déc. » — avec l'année quand ce n'est plus la même.
 */
export function quandLeDernierMessage(
  date: Date | string | null | undefined,
  now: Date,
): string | null {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const jours = Math.round(
    (Date.parse(jourDeParis(now)) - Date.parse(jourDeParis(d))) / 86_400_000,
  );
  if (jours <= 0) {
    const [h, m] = new Intl.DateTimeFormat("fr-FR", {
      timeZone: PARIS,
      hour: "numeric",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .format(d)
      .split(":");
    return `à ${Number(h)} h ${m}`;
  }
  if (jours === 1) return "hier";
  if (jours < 7)
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone: PARIS,
      weekday: "long",
    }).format(d);
  const memeAnnee = jourDeParis(now).slice(0, 4) === jourDeParis(d).slice(0, 4);
  return `le ${new Intl.DateTimeFormat("fr-FR", {
    timeZone: PARIS,
    day: "numeric",
    month: "short",
    ...(memeAnnee ? {} : { year: "numeric" }),
  }).format(d)}`;
}

export function ligneDeGroupe(
  groupe: GroupeDAnnuaire,
  now: Date,
): LigneDeGroupe {
  const quand = quandLeDernierMessage(groupe.lastMessageAt, now);
  return {
    id: groupe.id,
    nom: groupe.title,
    dessous: quand ? `Dernier message ${quand}` : null,
    ignore: groupe.ignore,
    points: groupe.ignore ? [] : pointsDActivite(groupe.activites),
  };
}

/** Les groupes que la recherche trouve, par leur nom, sans casse ni accent. */
export function chercherDesGroupes<G extends { nom: string }>(
  groupes: G[],
  recherche: string,
): G[] {
  const q = sansAccent(recherche);
  return q ? groupes.filter((g) => sansAccent(g.nom).includes(q)) : groupes;
}

/** L'onglet Groupes : ce qu'il dit en tête, et quand il n'a rien à montrer. */
export const MOT_DES_GROUPES =
  "Vos groupes WhatsApp. Un groupe s’ouvre sur sa conversation.";

export function groupesVides(recherche: string): {
  titre: string;
  detail: string | null;
} {
  return sansAccent(recherche)
    ? { titre: "Aucun groupe ne correspond.", detail: null }
    : {
        titre: "Aucun groupe pour le moment.",
        detail: "Un groupe WhatsApp apparaît ici dès son premier message.",
      };
}

/** D'où l'on vient quand on ouvre un groupe : l'onglet Groupes, pour y revenir. */
export const RETOUR_AUX_GROUPES = "/contacts?tab=groupes";

/** « 2 contacts », « 1 contact », « Aucun contact ». */
export function compteDeContacts(n: number): string {
  if (n === 0) return "Aucun contact";
  return n === 1 ? "1 contact" : `${n} contacts`;
}

/** L'annuaire vide : il se remplit tout seul — et sans boîte reliée, il mène à en relier une. */
export function annuaireVide(aUneBoite: boolean): {
  titre: string;
  detail: string;
  lien: { href: string; mot: string } | null;
} {
  return {
    titre: "L’annuaire se remplit tout seul.",
    detail: aUneBoite
      ? "Chaque personne qui vous écrit devient un contact, avec son entreprise et son rôle."
      : "Chaque personne qui vous écrit devient un contact, avec son entreprise et son rôle. Reliez d’abord une messagerie.",
    lien: aUneBoite
      ? null
      : { href: ACTIVITES, mot: "Relier une boîte e-mail" },
  };
}
