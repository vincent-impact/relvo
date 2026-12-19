import type { ContactRole, ContactStatus } from "../generated/prisma/enums";
import type { TenantDb } from "../tenant";

// L'ANNUAIRE (M44.5) — ce que la page Contacts lit : chaque contact avec ce
// qui le situe d'un coup d'œil — son entreprise, son rôle, et LES ACTIVITÉS
// qu'il sert (M36.7), dans l'ordre des activités. Une lecture, une requête :
// la page trie et cherche sur ce qu'elle a reçu.

/** Une activité telle qu'une ligne la montre : son nom, et la clé de sa couleur. */
export type ActiviteDAnnuaire = { id: string; name: string; color: string };

export type ContactDAnnuaire = {
  id: string;
  firstName: string | null;
  lastName: string;
  company: string | null;
  role: ContactRole | null;
  status: ContactStatus;
  activites: ActiviteDAnnuaire[];
};

export async function listerAnnuaire(
  db: TenantDb,
): Promise<ContactDAnnuaire[]> {
  const contacts = await db.contact.findMany({
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      company: true,
      role: true,
      status: true,
      activities: {
        orderBy: { activity: { position: "asc" } },
        select: { activity: { select: { id: true, name: true, color: true } } },
      },
    },
  });
  return contacts.map(({ activities, ...contact }) => ({
    ...contact,
    activites: activities.map((a) => a.activity),
  }));
}
