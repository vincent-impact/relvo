import {
  type ContactRole,
  type ContactStatus,
  ConversationStatus,
  ConversationType,
  SubjectStatus,
} from "../generated/prisma/enums";
import type { TenantDb } from "../tenant";

// L'ANNUAIRE (M44.5, M44.6) — ce que la page Contacts lit.
//
// LES CONTACTS : chacun avec ce qui le situe d'un coup d'œil — son entreprise,
// son rôle, et LES ACTIVITÉS qu'il sert (M36.7), dans l'ordre des activités.
//
// LES GROUPES de la messagerie. Un groupe N'EST PAS un contact : c'est une
// conversation de type `whatsapp_group` — il est son propre interlocuteur, et
// il s'ouvre sur sa conversation. Un groupe n'a pas d'activité à lui : il porte
// celles DES SUJETS QU'IL NOURRIT, tant qu'ils ne sont pas à la corbeille. Un
// groupe ignoré le dit, et ne porte rien.
//
// Une lecture, une requête : la page trie et cherche sur ce qu'elle a reçu.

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

export type GroupeDAnnuaire = {
  id: string;
  title: string;
  lastMessageAt: Date | null;
  /** Ignoré : il ne reçoit plus rien (M25.9). */
  ignore: boolean;
  activites: ActiviteDAnnuaire[];
};

export async function listerGroupes(db: TenantDb): Promise<GroupeDAnnuaire[]> {
  const groupes = await db.conversation.findMany({
    where: { type: ConversationType.whatsapp_group },
    // Un groupe qui n'a encore rien dit va en dernier, pas en tête.
    orderBy: [
      { lastMessageAt: { sort: "desc", nulls: "last" } },
      { createdAt: "desc" },
      { id: "asc" },
    ],
    select: {
      id: true,
      title: true,
      lastMessageAt: true,
      status: true,
      subjects: {
        where: {
          subject: {
            status: { not: SubjectStatus.closed },
            activityId: { not: null },
          },
        },
        select: {
          subject: {
            select: {
              activity: {
                select: { id: true, name: true, color: true, position: true },
              },
            },
          },
        },
      },
    },
  });
  return groupes.map((g) => {
    const ignore = g.status === ConversationStatus.ignored;
    const servies = new Map<string, ActiviteDAnnuaire & { position: number }>();
    for (const { subject } of g.subjects) {
      if (subject.activity) servies.set(subject.activity.id, subject.activity);
    }
    return {
      id: g.id,
      title: g.title,
      lastMessageAt: g.lastMessageAt,
      ignore,
      activites: ignore
        ? []
        : [...servies.values()]
            .sort((a, b) => a.position - b.position)
            .map(({ id, name, color }) => ({ id, name, color })),
    };
  });
}
