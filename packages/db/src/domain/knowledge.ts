import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import {
  AbsorptionStatus,
  Actor,
  KnowledgeKind,
} from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { assertActivite } from "./activities";
import { DomainError, assertFound } from "./errors";
import { avecOrigine, EVENT_TYPES, logEvent, type Origine } from "./events";
import { ensureAffected } from "./helpers";

// Domaine Knowledge — INSTRUCTIONS (kind=note) : consignes Markdown que Relvo
// consulte. V1 : seul l'utilisateur les édite (invariant n°20). L'état
// d'absorption sert d'interrupteur d'activation : `read` = active (injectée dans
// les prompts), `ignored` = désactivée (écartée du contexte).
//
// DOCUMENTS (kind=file) : l'upload arrive en M11 ; la suppression vit ici. Le
// fichier dans R2 est effacé par l'outbox alimentée par trigger (M4.6), pas par
// ce code — cf. `deleteDocument`.

/**
 * Le domicile d'une instruction dit OÙ ELLE VAUT : un dossier, une ACTIVITÉ
 * (M36.8) — jamais les deux —, ou AUCUN : elle vaut alors PARTOUT (M43.7).
 */
export const createNoteSchema = z
  .object({
    folderId: z.uuid().optional().nullable(),
    activityId: z.uuid().optional().nullable(),
    name: z.string().trim().min(1, "Titre requis").max(120),
    content: z.string().trim().max(20_000).optional().nullable(),
  })
  .refine((d) => !(d.folderId && d.activityId), {
    message:
      "Une instruction se range dans un dossier ou dans une activité, pas les deux.",
    path: ["activityId"],
  });

/**
 * LES INSTRUCTIONS QUI VALENT PARTOUT (invariant 42) : celles qui n'ont ni
 * dossier ni activité — et, tant qu'un compte a encore l'arbre de ses dossiers,
 * celles de « Général », qui les portait. Un seul filtre pour tout ce qui les
 * lit : la page de Relvo, la lecture, la fiche d'un sujet, la prise en main.
 */
export const INSTRUCTIONS_PARTOUT = {
  kind: KnowledgeKind.note,
  activityId: null,
  OR: [{ folderId: null }, { folder: { is: { isDefault: true } } }],
} satisfies Prisma.KnowledgeDocumentWhereInput;

/** Les instructions qui valent partout, dans l'ordre où elles ont été écrites. */
export function listerInstructionsPartout(db: TenantDb) {
  return db.knowledgeDocument.findMany({
    where: INSTRUCTIONS_PARTOUT,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
}

export const updateNoteSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  content: z.string().trim().max(20_000).optional().nullable(),
});

export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;

// CONNAISSANCE déposée (kind=file, M27.5) : le fichier est déjà dans le
// stockage objet (le navigateur l'y a envoyé en direct, invariant 19) ; ici,
// on l'inscrit dans son dossier, À LIRE — Relvo ne l'a pas encore absorbée,
// elle n'entre pas dans les prompts tant qu'elle n'est pas `read` (M11).
export const createDocumentSchema = z.object({
  folderId: z.uuid(),
  name: z.string().trim().min(1, "Nom requis").max(200),
  mimeType: z.string().trim().min(1).max(120),
  /** La clé de l'objet dans le stockage — jamais une URL. */
  storageKey: z.string().trim().min(1).max(300),
  fileSize: z.number().int().positive(),
});
export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;

export async function createDocument(
  db: TenantDb,
  input: CreateDocumentInput,
  origine?: Origine,
) {
  const data = createDocumentSchema.parse(input);
  return db.$transaction(async (tx) => {
    const doc = await tx.knowledgeDocument.create({
      data: {
        folderId: data.folderId,
        kind: KnowledgeKind.file,
        name: data.name,
        mimeType: data.mimeType,
        storageKey: data.storageKey,
        fileSize: data.fileSize,
        absorptionStatus: AbsorptionStatus.pending,
        createdByActor: Actor.user,
      } as Prisma.KnowledgeDocumentUncheckedCreateInput,
    });
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: doc.id,
      eventType: EVENT_TYPES.knowledgeCreated,
      title: `Connaissance « ${doc.name} » déposée`,
      actor: "user",
      metadata: avecOrigine({ folderId: data.folderId, kind: "file" }, origine),
    });
    return doc;
  });
}

export async function createNote(
  db: TenantDb,
  input: CreateNoteInput,
  /** L'échange avec Relvo, quand c'est lui qui demande (M10.13). */
  origine?: Origine,
) {
  const data = createNoteSchema.parse(input);
  return db.$transaction(async (tx) => {
    if (data.activityId) await assertActivite(tx as Tx, data.activityId);
    // Dans le modèle des activités, un dossier ne porte rien (M36.13).
    if (data.folderId) {
      const dossier = await tx.folder.findFirst({
        where: { id: data.folderId },
        select: { activityId: true },
      });
      if (dossier?.activityId) {
        throw new DomainError(
          "VALIDATION",
          "Dans une activité, une instruction s'écrit sur l'activité, pas sur un dossier.",
        );
      }
    }
    const note = await tx.knowledgeDocument.create({
      data: {
        folderId: data.folderId ?? null,
        activityId: data.activityId ?? null,
        kind: KnowledgeKind.note,
        name: data.name,
        content: data.content ?? null,
        absorptionStatus: AbsorptionStatus.read,
        createdByActor: Actor.user,
      } as Prisma.KnowledgeDocumentUncheckedCreateInput,
    });
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: note.id,
      eventType: EVENT_TYPES.knowledgeCreated,
      title: `Instruction « ${note.name} » créée`,
      actor: "user",
      metadata: avecOrigine(null, origine),
    });
    return note;
  });
}

export async function updateNote(
  db: TenantDb,
  id: string,
  input: UpdateNoteInput,
  origine?: Origine,
) {
  const data = updateNoteSchema.parse(input);
  return db.$transaction(async (tx) => {
    const { count } = await tx.knowledgeDocument.updateMany({
      where: { id, kind: KnowledgeKind.note },
      data: {
        updatedByActor: Actor.user,
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.content !== undefined ? { content: data.content } : {}),
      },
    });
    ensureAffected(count, "Instruction");
    const note = assertFound(
      await tx.knowledgeDocument.findFirst({ where: { id } }),
      "Instruction",
    );
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: note.id,
      eventType: EVENT_TYPES.knowledgeUpdated,
      title: `Instruction « ${note.name} » modifiée`,
      actor: "user",
      metadata: avecOrigine(null, origine),
    });
    return note;
  });
}

/**
 * Active/désactive une instruction (interrupteur d'absorption). `active=true` →
 * `read` (Relvo l'applique) ; `false` → `ignored` (écartée du contexte).
 */
export async function setNoteActive(db: TenantDb, id: string, active: boolean) {
  return db.$transaction(async (tx) => {
    const { count } = await tx.knowledgeDocument.updateMany({
      where: { id, kind: KnowledgeKind.note },
      data: {
        absorptionStatus: active
          ? AbsorptionStatus.read
          : AbsorptionStatus.ignored,
        updatedByActor: Actor.user,
      },
    });
    ensureAffected(count, "Instruction");
    const note = assertFound(
      await tx.knowledgeDocument.findFirst({ where: { id } }),
      "Instruction",
    );
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: note.id,
      eventType: active
        ? EVENT_TYPES.knowledgeActivated
        : EVENT_TYPES.knowledgeDeactivated,
      title: `Instruction « ${note.name} » ${active ? "activée" : "désactivée"}`,
      actor: "user",
    });
    return note;
  });
}

export async function deleteNote(db: TenantDb, id: string, origine?: Origine) {
  return db.$transaction(async (tx) => {
    const note = assertFound(
      await tx.knowledgeDocument.findFirst({
        where: { id, kind: KnowledgeKind.note },
        select: { id: true, name: true },
      }),
      "Instruction",
    );
    const { count } = await tx.knowledgeDocument.deleteMany({
      where: { id, kind: KnowledgeKind.note },
    });
    ensureAffected(count, "Instruction");
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: note.id,
      eventType: EVENT_TYPES.knowledgeDeleted,
      title: `Instruction « ${note.name} » supprimée`,
      actor: "user",
      metadata: avecOrigine(null, origine),
    });
    return { id };
  });
}

/**
 * Supprime un DOCUMENT (kind=file). Le FICHIER est effacé par ailleurs (M4.6) :
 * un trigger PostgreSQL met sa clé dans l'outbox `pending_file_deletions`, un
 * worker draine hors transaction.
 *
 * Distinct de `deleteNote` uniquement par le `kind` — l'instruction est du texte
 * inline, le document a un objet, mais ni l'un ni l'autre n'a à s'en occuper.
 *
 * NB : `anthropic_file_id` pointe vers la copie d'inférence chez Anthropic. Elle
 * n'est pas nettoyée ici — ça viendra avec M11, qui l'y aura poussée.
 */
export async function deleteDocument(db: TenantDb, id: string) {
  const { count } = await db.knowledgeDocument.deleteMany({
    where: { id, kind: KnowledgeKind.file },
  });
  ensureAffected(count, "Document");
  return { id };
}

/**
 * Les instructions d'une activité (M36.8), par titre — actives ou non : c'est
 * la liste de sa fiche. Ce que Relvo LIT se lit du contexte, qui ne garde que
 * les actives (`loadAccountProjection`).
 */
export async function listActivityInstructions(
  db: TenantDb | Tx,
  activityId: string,
) {
  await assertActivite(db as Tx, activityId);
  const rows = await db.knowledgeDocument.findMany({
    where: { activityId, kind: KnowledgeKind.note },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      content: true,
      absorptionStatus: true,
      updatedAt: true,
    },
  });
  return rows.map(({ absorptionStatus, ...r }) => ({
    ...r,
    active: absorptionStatus === AbsorptionStatus.read,
  }));
}
