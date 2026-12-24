import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import type { TenantDb, Tx } from "../tenant";
import { DomainError, assertFound } from "./errors";
import { EVENT_TYPES, logEvent } from "./events";
import { ensureAffected, slugify } from "./helpers";
import { PASSAGE_ATTENDU, passageAttendu } from "./passage-attendu";

// Domaine Activités (M36.1). Une ACTIVITÉ est ce que le dirigeant mène : une
// entreprise, un magasin, une association, « Personnel ». C'est le rang
// au-dessus des dossiers — Activité › Dossier › Sujet —, et c'est elle qui
// porte la COULEUR.
//
// Règles tenues ici, et par `test/activites.test.ts` :
//   • un nom par compte : deux activités ne portent pas le même (au slug près) ;
//   • une couleur de la palette, et d'elle seule ;
//   • un rang (`position`) de 0 en montant, sans trou : une activité créée se
//     pose à la fin, un nouvel ordre se donne en entier.
// Toute écriture est journalisée.

/**
 * La palette des activités — les clés stockées en base, dans l'ordre où elles
 * se proposent. Les VALEURS vivent avec le rendu (`globals.css`), jamais ici.
 */
export const COULEURS_ACTIVITE = [
  "teal",
  "blue",
  "ochre",
  "pink",
  "slate",
  "brown",
  "cyan",
  "olive",
  "orange",
  "coral",
  "rust",
  "wine",
  "plum",
  "navy",
  "forest",
  "sand",
] as const;

export type CouleurActivite = (typeof COULEURS_ACTIVITE)[number];

const couleur = z.enum(COULEURS_ACTIVITE, {
  error: "Cette couleur n'est pas dans la palette des activités.",
});
const nom = z.string().trim().min(1, "Nom requis").max(80);
/**
 * Le métier : quelques mots, séparés d'une virgule (« Restauration,
 * Traiteur ») — ou rien : « ce n'est pas un métier ».
 */
export const METIER_MAX = 255;
const metier = z
  .string()
  .trim()
  .max(METIER_MAX)
  .nullable()
  .transform((m) => (m ? m : null));

export const createActivitySchema = z.object({
  name: nom,
  color: couleur,
  metier: metier.optional(),
});

export const updateActivitySchema = z.object({
  name: nom.optional(),
  color: couleur.optional(),
  metier: metier.optional(),
});

export type CreateActivityInput = z.input<typeof createActivitySchema>;
export type UpdateActivityInput = z.input<typeof updateActivitySchema>;

/** Les activités du compte, dans leur ordre. */
export function listActivities(db: TenantDb | Tx) {
  return db.activity.findMany({
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
}

export async function getActivity(db: TenantDb | Tx, id: string) {
  return assertFound(
    await db.activity.findFirst({ where: { id } }),
    "Activité",
  );
}

function slugDe(name: string): string {
  const slug = slugify(name);
  if (!slug) {
    throw new DomainError("VALIDATION", "Nom d'activité invalide.");
  }
  return slug;
}

/** Deux activités d'un compte ne portent pas le même nom. */
async function assertNomLibre(tx: Tx, slug: string, saufId?: string) {
  const prise = await tx.activity.findFirst({
    where: { slug, ...(saufId ? { NOT: { id: saufId } } : {}) },
    select: { name: true },
  });
  if (prise) {
    throw new DomainError(
      "CONFLICT",
      `Une activité « ${prise.name} » existe déjà.`,
    );
  }
}

/**
 * La création, DANS une transaction qu'un autre geste tient déjà — le parcours
 * « Créer une activité » la pose avec ses dossiers et sa messagerie
 * (`activity-creation.ts`). Mêmes refus, même ligne au journal.
 */
export async function creerLActiviteDans(
  tx: Tx,
  data: z.output<typeof createActivitySchema>,
) {
  // Un compte qui attend son passage ne crée pas d'activité lui-même : le
  // passage les pose, avec tout ce qu'il porte (`passage-attendu.ts`).
  if (await passageAttendu(tx)) {
    throw new DomainError("INVALID_STATE", PASSAGE_ATTENDU);
  }
  const slug = slugDe(data.name);
  await assertNomLibre(tx, slug);
  const position = await tx.activity.count();
  const activity = await tx.activity.create({
    data: {
      name: data.name,
      slug,
      color: data.color,
      metier: data.metier ?? null,
      position,
    } as Prisma.ActivityUncheckedCreateInput,
  });
  // LA PREMIÈRE ACTIVITÉ ADOPTE : ce que le compte portait avant elle — une
  // boîte reliée d'abord, des tâches notées — n'avait pas d'activité, et n'en
  // aurait jamais eu. Les suivantes n'adoptent rien : tout en a déjà une.
  const adoptes =
    position === 0 ? await adopterCeQuiEstSansActivite(tx, activity.id) : null;
  await logEvent(tx, {
    entityType: "system",
    entityId: activity.id,
    eventType: EVENT_TYPES.activityCreated,
    title: `Activité « ${activity.name} » créée`,
    actor: "user",
    metadata: {
      color: activity.color,
      metier: activity.metier,
      ...(adoptes && adoptes.sujets + adoptes.taches > 0 ? { adoptes } : {}),
    },
  });
  return activity;
}

/**
 * Ce que le compte porte SANS ACTIVITÉ rejoint celle-ci : ses sujets — leurs
 * tâches les suivent, c'est la base qui le tient — et ses tâches sans sujet.
 * Un sujet sans activité ne pouvait être rangé que dans l'ancien arbre : il en
 * sort, un dossier de l'arbre n'appartenant à aucune activité.
 *
 * Deux appelants, une règle : la première activité qu'un compte crée, et le
 * filet du passage d'un compte aux activités.
 */
export async function adopterCeQuiEstSansActivite(
  tx: Tx,
  activityId: string,
): Promise<{ sujets: number; taches: number }> {
  const sujets = await tx.subject.updateMany({
    where: { activityId: null },
    data: { activityId, folderId: null },
  });
  const taches = await tx.task.updateMany({
    where: { activityId: null, subjectId: null },
    data: { activityId },
  });
  return { sujets: sujets.count, taches: taches.count };
}

/** Une activité créée se pose à la fin. */
export async function createActivity(db: TenantDb, input: CreateActivityInput) {
  const data = createActivitySchema.parse(input);
  return db.$transaction((tx) => creerLActiviteDans(tx as Tx, data));
}

/** Renommer, recolorer, dire ou retirer le métier — ce qui est donné, seulement. */
export async function updateActivity(
  db: TenantDb,
  id: string,
  input: UpdateActivityInput,
) {
  const data = updateActivitySchema.parse(input);

  return db.$transaction(async (tx) => {
    const avant = assertFound(
      await tx.activity.findFirst({ where: { id } }),
      "Activité",
    );
    const slug = data.name !== undefined ? slugDe(data.name) : avant.slug;
    if (slug !== avant.slug) await assertNomLibre(tx as Tx, slug, id);

    const { count } = await tx.activity.updateMany({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name, slug } : {}),
        ...(data.color !== undefined ? { color: data.color } : {}),
        ...(data.metier !== undefined ? { metier: data.metier } : {}),
      },
    });
    ensureAffected(count, "Activité");
    const activity = assertFound(
      await tx.activity.findFirst({ where: { id } }),
      "Activité",
    );

    const renommee = activity.name !== avant.name;
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: activity.id,
      eventType: EVENT_TYPES.activityUpdated,
      title: renommee
        ? `Activité « ${avant.name} » renommée « ${activity.name} »`
        : `Activité « ${activity.name} » modifiée`,
      actor: "user",
      metadata: {
        avant: { name: avant.name, color: avant.color, metier: avant.metier },
        apres: {
          name: activity.name,
          color: activity.color,
          metier: activity.metier,
        },
      },
    });
    return activity;
  });
}

/**
 * Donne aux activités un NOUVEL ORDRE : la liste entière de leurs identifiants,
 * dans l'ordre voulu. Une liste qui en oublie une, en répète une ou en nomme
 * une d'un autre compte est refusée — un ordre se donne en entier, ou pas.
 */
export async function reorderActivities(db: TenantDb, ids: string[]) {
  const ordre = z.array(z.uuid()).parse(ids);

  return db.$transaction(async (tx) => {
    const actuelles = await listActivities(tx as Tx);
    const connues = new Set(actuelles.map((a) => a.id));
    const complet =
      ordre.length === actuelles.length &&
      new Set(ordre).size === ordre.length &&
      ordre.every((id) => connues.has(id));
    if (!complet) {
      throw new DomainError(
        "VALIDATION",
        "L'ordre doit nommer chaque activité du compte, une fois.",
      );
    }
    if (ordre.every((id, i) => actuelles[i]?.id === id)) return actuelles;

    for (const [position, id] of ordre.entries()) {
      await tx.activity.updateMany({ where: { id }, data: { position } });
    }
    await logEvent(tx as Tx, {
      entityType: "system",
      eventType: EVENT_TYPES.activitiesReordered,
      title: "Activités réordonnées",
      actor: "user",
      metadata: { ordre },
    });
    return listActivities(tx as Tx);
  });
}

// ─────────────────────────────────────────────────────────────
// L'ACTIVITÉ DE CE QU'ON RANGE (M36.3, M36.4)
// ─────────────────────────────────────────────────────────────
//
// Un sujet, une tâche ont une activité dès que leur compte en a une. Quand
// rien d'autre ne la donne (le dossier d'un sujet, le sujet d'une tâche), on la
// résout ici : celle qu'on nomme, sinon la SEULE du compte. À plusieurs, on ne
// devine pas. Un compte sans aucune activité n'en donne pas.

/** L'activité nommée existe, dans ce compte. */
export async function assertActivite(tx: Tx, id: string): Promise<string> {
  return assertFound(
    await tx.activity.findFirst({ where: { id }, select: { id: true } }),
    "Activité",
  ).id;
}

/** La seule activité du compte ; `null` s'il n'en a aucune ; refus s'il en a plusieurs. */
export async function seuleActivite(tx: Tx): Promise<string | null> {
  const duCompte = await tx.activity.findMany({
    select: { id: true },
    take: 2,
  });
  if (duCompte.length > 1) {
    throw new DomainError(
      "VALIDATION",
      "Activité requise : ce compte en a plusieurs.",
    );
  }
  return duCompte[0]?.id ?? null;
}

/** Le nom d'une activité, pour le journal. */
export async function nomDeLActivite(
  tx: Tx,
  id: string | null,
): Promise<string> {
  if (!id) return "Aucune";
  const a = await tx.activity.findFirst({
    where: { id },
    select: { name: true },
  });
  return a?.name ?? "Aucune";
}
