import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import { SubjectStatus } from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { listActivities } from "./activities";
import { DomainError, assertFound } from "./errors";
import { avecOrigine, EVENT_TYPES, logEvent, type Origine } from "./events";
import { ensureAffected, slugify } from "./helpers";
import { iconeApresRenommage, iconeDuNom } from "./icone-de-dossier";

// Le DOSSIER D'UNE ACTIVITÉ (M36.2) : Activité › Dossier › Sujet, deux niveaux
// fixes. Un dossier appartient à une activité, porte un nom et une icône — pas
// de couleur, elle est à l'activité — et ne contient que des sujets : il n'a
// ni père ni fils. La base le garantit (`folders_un_niveau`,
// `folders_un_niveau_dans_l_arbre`) ; ce module dit les mêmes refus en clair.
//
// Il est FACULTATIF : un sujet « sans dossier » est un état normal, dans
// chaque activité.
//
// SON ICÔNE SE LIT DE SON TITRE (`icone-de-dossier.ts`) tant qu'on ne lui en a
// pas choisi une : elle est posée à sa naissance, et suit un nouveau nom tant
// que personne n'y a touché. Retirée par le dirigeant, elle reste retirée.
//
// Les dossiers de l'ancien arbre (un père, pas d'activité — `folders.ts`)
// vivent à côté tant que leur compte n'est pas passé aux activités ; aucune
// fonction d'ici ne les touche.

const nom = z.string().trim().min(1, "Nom requis").max(80);
const icone = z
  .string()
  .trim()
  .max(40)
  .nullable()
  .transform((i) => (i ? i : null));

export const createFolderInActivitySchema = z.object({
  activityId: z.uuid(),
  name: nom,
  /** Clé du jeu d'icônes (le rendu le tient). Sans elle, celle que le nom appelle. */
  icon: icone.optional(),
});

export const updateFolderInActivitySchema = z.object({
  name: nom.optional(),
  icon: icone.optional(),
});

export type CreateFolderInActivityInput = z.input<
  typeof createFolderInActivitySchema
>;
export type UpdateFolderInActivityInput = z.input<
  typeof updateFolderInActivitySchema
>;

function slugDe(name: string): string {
  const slug = slugify(name);
  if (!slug) throw new DomainError("VALIDATION", "Nom de dossier invalide.");
  return slug;
}

/** Un nom de dossier par activité. */
async function assertNomLibre(
  tx: Tx,
  activityId: string,
  slug: string,
  saufId?: string,
) {
  const pris = await tx.folder.findFirst({
    where: { activityId, slug, ...(saufId ? { NOT: { id: saufId } } : {}) },
    select: { name: true },
  });
  if (pris) {
    throw new DomainError(
      "CONFLICT",
      `Un dossier « ${pris.name} » existe déjà dans cette activité.`,
    );
  }
}

/** Le dossier, s'il est bien celui d'une activité — sinon il est encore dans l'ancien arbre. */
async function dossierDActivite(tx: Tx, id: string) {
  const dossier = assertFound(
    await tx.folder.findFirst({ where: { id } }),
    "Dossier",
  );
  if (!dossier.activityId) {
    throw new DomainError(
      "INVALID_STATE",
      "Ce dossier n'appartient pas à une activité.",
    );
  }
  return { ...dossier, activityId: dossier.activityId };
}

/**
 * Les activités du compte, dans leur ordre ; chacune avec ses dossiers par nom
 * et, à côté d'eux, « sans dossier » — un état normal, dans chaque activité.
 * `enCours` compte les sujets en cours : ceux du dossier, ceux qui n'en ont pas.
 */
export async function listActivityTree(db: TenantDb | Tx) {
  const [activites, dossiers, parRangement] = await Promise.all([
    listActivities(db),
    db.folder.findMany({
      where: { activityId: { not: null } },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        icon: true,
        activityId: true,
      },
    }),
    db.subject.groupBy({
      by: ["activityId", "folderId"],
      where: { activityId: { not: null }, status: SubjectStatus.open },
      _count: { _all: true },
    }),
  ]);
  const enCours = (activityId: string, folderId: string | null) =>
    parRangement.find(
      (g) => g.activityId === activityId && g.folderId === folderId,
    )?._count._all ?? 0;
  return activites.map((activite) => ({
    ...activite,
    dossiers: dossiers
      .filter((d) => d.activityId === activite.id)
      .map((d) => ({ ...d, enCours: enCours(activite.id, d.id) })),
    sansDossier: { enCours: enCours(activite.id, null) },
  }));
}

/**
 * La création, DANS une transaction qu'un autre geste tient déjà
 * (`activity-creation.ts`). Mêmes refus, même ligne au journal.
 */
export async function creerLeDossierDans(
  tx: Tx,
  data: z.output<typeof createFolderInActivitySchema>,
  origine?: Origine,
) {
  const slug = slugDe(data.name);
  const activite = assertFound(
    await tx.activity.findFirst({ where: { id: data.activityId } }),
    "Activité",
  );
  await assertNomLibre(tx, activite.id, slug);
  const dossier = await tx.folder.create({
    data: {
      name: data.name,
      slug,
      icon: data.icon ?? iconeDuNom(data.name),
      activityId: activite.id,
    } as Prisma.FolderUncheckedCreateInput,
  });
  await logEvent(tx, {
    entityType: "system",
    entityId: dossier.id,
    eventType: EVENT_TYPES.folderCreated,
    title: `Dossier « ${dossier.name} » créé dans ${activite.name}`,
    actor: "user",
    metadata: avecOrigine(
      { activityId: activite.id, activite: activite.name },
      origine,
    ),
  });
  return dossier;
}

export async function createFolderInActivity(
  db: TenantDb,
  input: CreateFolderInActivityInput,
  origine?: Origine,
) {
  const data = createFolderInActivitySchema.parse(input);
  return db.$transaction((tx) => creerLeDossierDans(tx as Tx, data, origine));
}

/**
 * Donne leur icône aux dossiers d'activité qui n'en ont pas : celle que leur
 * titre appelle. C'est la réparation des dossiers nés avant la règle — un
 * script la passe, une fois (`dossiers:icones`) ; `simuler` compte sans écrire.
 * Un dossier dont le titre n'appelle rien reste nu.
 */
export async function donnerLeursIcones(
  db: TenantDb,
  options: { simuler?: boolean } = {},
) {
  return db.$transaction(async (tx) => {
    const nus = await tx.folder.findMany({
      where: { activityId: { not: null }, icon: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    const poses: { nom: string; icone: string }[] = [];
    for (const d of nus) {
      const icone = iconeDuNom(d.name);
      if (!icone) continue;
      poses.push({ nom: d.name, icone });
      if (options.simuler) continue;
      await tx.folder.updateMany({
        where: { id: d.id, icon: null },
        data: { icon: icone },
      });
      await logEvent(tx as Tx, {
        entityType: "system",
        entityId: d.id,
        eventType: EVENT_TYPES.folderUpdated,
        title: `Dossier « ${d.name} » : icône posée d'après son titre`,
        actor: "system",
        metadata: {
          avant: { name: d.name, icon: null },
          apres: { name: d.name, icon: icone },
        },
      });
    }
    return { poses, restesNus: nus.length - poses.length };
  });
}

/**
 * Renommer, changer d'icône — ce qui est donné, seulement. Un dossier n'a pas
 * de couleur. Renommé sans qu'on dise son icône, il garde celle qu'on lui a
 * choisie ; celle que son ancien titre appelait suit le nouveau.
 */
export async function updateFolderInActivity(
  db: TenantDb,
  id: string,
  input: UpdateFolderInActivityInput,
) {
  const data = updateFolderInActivitySchema.parse(input);

  return db.$transaction(async (tx) => {
    const avant = await dossierDActivite(tx as Tx, id);
    const slug = data.name !== undefined ? slugDe(data.name) : avant.slug;
    if (slug !== avant.slug) {
      await assertNomLibre(tx as Tx, avant.activityId, slug, id);
    }
    const { count } = await tx.folder.updateMany({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name, slug } : {}),
        ...(data.icon !== undefined
          ? { icon: data.icon }
          : data.name !== undefined
            ? { icon: iconeApresRenommage(avant, data.name) }
            : {}),
      },
    });
    ensureAffected(count, "Dossier");
    const dossier = assertFound(
      await tx.folder.findFirst({ where: { id } }),
      "Dossier",
    );
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: id,
      eventType: EVENT_TYPES.folderUpdated,
      title:
        dossier.name !== avant.name
          ? `Dossier « ${avant.name} » renommé « ${dossier.name} »`
          : `Dossier « ${dossier.name} » modifié`,
      actor: "user",
      metadata: {
        avant: { name: avant.name, icon: avant.icon },
        apres: { name: dossier.name, icon: dossier.icon },
      },
    });
    return dossier;
  });
}

/**
 * CHANGE un dossier d'activité — il s'y glisse avec ce qu'il contient. Refusé
 * si l'activité d'arrivée a déjà un dossier de ce nom.
 */
export async function moveFolderToActivity(
  db: TenantDb,
  id: string,
  activityId: string,
  origine?: Origine,
) {
  return db.$transaction(async (tx) => {
    const dossier = await dossierDActivite(tx as Tx, id);
    const arrivee = assertFound(
      await tx.activity.findFirst({ where: { id: activityId } }),
      "Activité",
    );
    if (arrivee.id === dossier.activityId) return dossier;
    await assertNomLibre(tx as Tx, arrivee.id, dossier.slug);

    // Ses sujets le suivent : c'est la base qui les emmène
    // (`folders_sujets_suivent_l_activite`), on ne fait que les compter.
    const sujets = await tx.subject.count({ where: { folderId: id } });
    const { count } = await tx.folder.updateMany({
      where: { id },
      data: { activityId: arrivee.id },
    });
    ensureAffected(count, "Dossier");
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: id,
      eventType: EVENT_TYPES.folderMoved,
      title: `Dossier « ${dossier.name} » passé dans ${arrivee.name}`,
      actor: "user",
      metadata: avecOrigine(
        {
          from: dossier.activityId,
          to: arrivee.id,
          activite: arrivee.name,
          sujets,
        },
        origine,
      ),
    });
    return assertFound(await tx.folder.findFirst({ where: { id } }), "Dossier");
  });
}

/**
 * SUPPRIME un dossier d'activité : ses sujets ne partent pas avec lui, ils
 * redeviennent « sans dossier » dans leur activité ; un contact ou une boîte
 * qui le citaient ne le citent plus.
 *
 * Ce qu'il porterait encore — une instruction, une connaissance venues de
 * l'ancien arbre — REJOINT SON ACTIVITÉ (M36.13) : la base l'effacerait avec
 * lui, et rien ne se perd.
 */
export async function deleteFolderInActivity(db: TenantDb, id: string) {
  return db.$transaction(async (tx) => {
    const dossier = await dossierDActivite(tx as Tx, id);
    const portees = await tx.knowledgeDocument.updateMany({
      where: { folderId: id },
      data: { folderId: null, activityId: dossier.activityId },
    });

    const [sujets, contacts] = await Promise.all([
      tx.subject.updateMany({
        where: { folderId: id },
        data: { folderId: null },
      }),
      tx.contact.updateMany({
        where: { defaultFolderId: id },
        data: { defaultFolderId: null },
      }),
    ]);
    const canaux = await tx.channel.findMany({
      where: { folderIds: { has: id } },
      select: { id: true, folderIds: true },
    });
    for (const c of canaux) {
      await tx.channel.updateMany({
        where: { id: c.id },
        data: { folderIds: c.folderIds.filter((f) => f !== id) },
      });
    }
    const { count } = await tx.folder.deleteMany({ where: { id } });
    ensureAffected(count, "Dossier");
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: id,
      eventType: EVENT_TYPES.folderDeleted,
      title: `Dossier « ${dossier.name} » supprimé`,
      actor: "user",
      metadata: {
        activityId: dossier.activityId,
        versLActivite: { connaissances: portees.count },
        sansDossier: {
          sujets: sujets.count,
          contacts: contacts.count,
          canaux: canaux.length,
        },
      },
    });
    return { id };
  });
}
