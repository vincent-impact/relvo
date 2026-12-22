import { z } from "zod";
import type { Prisma } from "../generated/prisma/client";
import type { TenantDb, Tx } from "../tenant";

// L'INSTANTANÉ DE L'ORGANISATION D'UN COMPTE (M37.1) — ce qu'un dirigeant a
// construit dans l'arbre de ses dossiers, lu d'un coup et gardé AVANT son
// passage aux activités.
//
// Il sert à trois choses :
//   · REJOUER LE RANGEMENT : la règle (`./migration-regle`) est pure et ne lit
//     que lui — la simulation et le passage calculent le même plan ;
//   · GARDER CE QUI NE PASSE PAS : ce qu'on avait déposé dans « Général », les
//     descriptions des dossiers — relisibles, jamais reprises (les instructions
//     de « Général », elles, restent : elles valent partout, M43.7) ;
//   · DIRE D'OÙ L'ON VIENT, si un rangement est contesté.
//
// Il ne porte AUCUN message : des dossiers, des instructions écrites par le
// dirigeant, des boîtes, et des rattachements par identifiant.

const id = z.string();

export const instantaneSchema = z.object({
  version: z.literal(1),
  /** Tous les dossiers de l'arbre, « Général » compris. */
  dossiers: z.array(
    z.object({
      id,
      nom: z.string(),
      slug: z.string(),
      /** Le père — nul pour « Général » seulement. */
      pere: id.nullable(),
      parDefaut: z.boolean(),
      actif: z.boolean(),
      couleur: z.string().nullable(),
      icone: z.string().nullable(),
      description: z.string().nullable(),
      /** Les questions de Relvo qui tiennent à ce dossier. */
      questions: z.number().int(),
    }),
  ),
  /** Instructions et connaissances, par dossier — le texte d'une instruction est gardé. */
  connaissances: z.array(
    z.object({
      id,
      dossier: id,
      genre: z.enum(["note", "file"]),
      nom: z.string(),
      contenu: z.string().nullable(),
      etat: z.string(),
    }),
  ),
  boites: z.array(
    z.object({
      id,
      identifiant: z.string(),
      nom: z.string(),
      type: z.string(),
      active: z.boolean(),
      /** Les dossiers que le dirigeant lui avait donnés. */
      dossiers: z.array(id),
    }),
  ),
  /** Tous les sujets, quel que soit leur état. */
  sujets: z.array(
    z.object({
      id,
      dossier: id.nullable(),
      /** La boîte où est arrivée sa conversation. */
      boite: id.nullable(),
      contacts: z.array(id),
      etat: z.string(),
    }),
  ),
  /** Les tâches SANS sujet : celles d'un sujet le suivent. */
  taches: z.array(
    z.object({ id, boite: id.nullable(), contact: id.nullable() }),
  ),
  contacts: z.array(
    z.object({
      id,
      /** Son dossier habituel. */
      dossier: id.nullable(),
      /** Les boîtes où il a écrit. */
      boites: z.array(id),
    }),
  ),
});

export type InstantaneOrganisation = z.infer<typeof instantaneSchema>;

/**
 * OÙ EN EST LA BASE QU'ON LIT. Les lectures du passage — l'instantané, la
 * simulation, le relevé des comptes — servent à PRÉPARER le passage : elles
 * doivent pouvoir lire une base qui n'a pas encore reçu les migrations des
 * activités (la production, tant que la refonte n'y est pas). Une seule
 * colonne les en sépare : `folders.activity_id`, qui distingue les dossiers de
 * l'arbre de ceux d'une activité. Sur une base d'avant, elle n'existe pas — et
 * tout dossier est de l'arbre.
 *
 * Le passage lui-même écrit : il ne se fait que sur une base migrée.
 * À retirer avec l'arbre (M37.10).
 */
export type BaseLue = { baseDAvant?: boolean };

/** Les dossiers de l'ARBRE — ceux qu'aucune activité ne porte. */
export function dossiersDeLArbre({
  baseDAvant = false,
}: BaseLue = {}): Prisma.FolderWhereInput {
  return baseDAvant ? {} : { activityId: null };
}

/**
 * Lit l'organisation d'un compte — huit lectures, aucune écriture. C'est ce
 * que la simulation lit, et ce que le passage garde.
 */
export async function lireInstantane(
  db: TenantDb | Tx,
  base: BaseLue = {},
): Promise<InstantaneOrganisation> {
  const [
    dossiers,
    questions,
    connaissances,
    boites,
    sujets,
    taches,
    contacts,
    ecrits,
  ] = await Promise.all([
    db.folder.findMany({
      where: dossiersDeLArbre(base),
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        parentId: true,
        isDefault: true,
        isActive: true,
        color: true,
        icon: true,
        description: true,
      },
    }),
    db.relvoQuestion.groupBy({
      by: ["folderId"],
      where: { folderId: { not: null } },
      _count: { _all: true },
    }),
    db.knowledgeDocument.findMany({
      where: { folderId: { not: null } },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: {
        id: true,
        folderId: true,
        kind: true,
        name: true,
        content: true,
        absorptionStatus: true,
      },
    }),
    db.channel.findMany({
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        id: true,
        identifier: true,
        name: true,
        type: true,
        isActive: true,
        folderIds: true,
      },
    }),
    db.subject.findMany({
      orderBy: { id: "asc" },
      select: {
        id: true,
        folderId: true,
        sourceChannelId: true,
        contactIds: true,
        status: true,
      },
    }),
    db.task.findMany({
      where: { subjectId: null },
      orderBy: { id: "asc" },
      select: {
        id: true,
        conversation: { select: { channelId: true, contactId: true } },
        message: {
          select: {
            channelId: true,
            conversation: { select: { contactId: true } },
          },
        },
      },
    }),
    db.contact.findMany({
      orderBy: { id: "asc" },
      select: { id: true, defaultFolderId: true },
    }),
    db.message.groupBy({
      by: ["senderContactId", "channelId"],
      where: { senderContactId: { not: null }, direction: "incoming" },
    }),
  ]);

  // Un sujet né sans boîte connue prend celle de ses messages.
  const sansBoite = sujets.filter((s) => !s.sourceChannelId).map((s) => s.id);
  const boiteDuSujet = new Map<string, string>();
  if (sansBoite.length) {
    const portes = await db.message.findMany({
      where: { subjectId: { in: sansBoite } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      distinct: ["subjectId"],
      select: { subjectId: true, channelId: true },
    });
    for (const m of portes) {
      if (m.subjectId) boiteDuSujet.set(m.subjectId, m.channelId);
    }
  }

  const nbQuestions = new Map(
    questions.map((q) => [q.folderId, q._count._all]),
  );
  const boitesDuContact = new Map<string, string[]>();
  for (const e of ecrits) {
    if (!e.senderContactId) continue;
    const liste = boitesDuContact.get(e.senderContactId) ?? [];
    liste.push(e.channelId);
    boitesDuContact.set(e.senderContactId, liste);
  }

  return {
    version: 1,
    dossiers: dossiers.map((f) => ({
      id: f.id,
      nom: f.name,
      slug: f.slug,
      pere: f.parentId,
      parDefaut: f.isDefault,
      actif: f.isActive,
      couleur: f.color,
      icone: f.icon,
      description: f.description,
      questions: nbQuestions.get(f.id) ?? 0,
    })),
    connaissances: connaissances.map((k) => ({
      id: k.id,
      dossier: k.folderId!,
      genre: k.kind,
      nom: k.name,
      contenu: k.content,
      etat: k.absorptionStatus,
    })),
    boites: boites.map((b) => ({
      id: b.id,
      identifiant: b.identifier,
      nom: b.name,
      type: b.type,
      active: b.isActive,
      dossiers: b.folderIds,
    })),
    sujets: sujets.map((s) => ({
      id: s.id,
      dossier: s.folderId,
      boite: s.sourceChannelId ?? boiteDuSujet.get(s.id) ?? null,
      contacts: s.contactIds,
      etat: s.status,
    })),
    taches: taches.map((t) => ({
      id: t.id,
      boite: t.conversation?.channelId ?? t.message?.channelId ?? null,
      contact:
        t.conversation?.contactId ?? t.message?.conversation.contactId ?? null,
    })),
    contacts: contacts.map((c) => ({
      id: c.id,
      dossier: c.defaultFolderId,
      boites: [...(boitesDuContact.get(c.id) ?? [])].sort(),
    })),
  };
}

/**
 * GARDE l'instantané du compte, avec les ajustements décidés pour lui. Une
 * ligne par prise : rien n'est récrit, la plus récente fait foi.
 */
export async function garderInstantane(
  db: TenantDb | Tx,
  instantane: InstantaneOrganisation,
  ajustements: unknown = null,
): Promise<{ id: string; takenAt: Date }> {
  return db.organisationSnapshot.create({
    data: {
      data: instantane as Prisma.InputJsonValue,
      ...(ajustements
        ? { adjustments: ajustements as Prisma.InputJsonValue }
        : {}),
    } as Prisma.OrganisationSnapshotUncheckedCreateInput,
    select: { id: true, takenAt: true },
  });
}

/** Le dernier instantané gardé du compte — relu tel qu'il a été pris. */
export async function dernierInstantane(db: TenantDb | Tx): Promise<{
  id: string;
  takenAt: Date;
  appliedAt: Date | null;
  instantane: InstantaneOrganisation;
  ajustements: unknown;
  bilan: unknown;
} | null> {
  const ligne = await db.organisationSnapshot.findFirst({
    orderBy: [{ takenAt: "desc" }, { id: "desc" }],
  });
  if (!ligne) return null;
  return {
    id: ligne.id,
    takenAt: ligne.takenAt,
    appliedAt: ligne.appliedAt,
    instantane: instantaneSchema.parse(ligne.data),
    ajustements: ligne.adjustments,
    bilan: ligne.outcome,
  };
}
