import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import { Actor, Priority, SubjectStatus } from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { contactDisplayName } from "./contacts";
import { DomainError, assertFound } from "./errors";
import { avecOrigine, EVENT_TYPES, logEvent, type Origine } from "./events";
import { ensureAffected } from "./helpers";
import { nextSubjectReference } from "./reference";

// Domaine Subjects (M3.7) — entité centrale. CRUD + transitions de statut
// validées (Ouvert / Validé / Fermé) + acquittement implicite. Invariant :
// folder_id ne pointe jamais le Folder « Général » (documentaire transversal).

// Cycle de vie : un Sujet est une FENÊTRE DE TRAVAIL temporaire, à trois états.
// `open` = fenêtre ouverte (défaut à la création) ; `validated` = le travail est
// fait ; `closed` = fenêtre refermée sans validation (sujet écarté). Valider comme
// fermer figent la fenêtre (`closedAt`) ; rouvrir la rouvre (`closedAt` = null).
// Le passage vers le même statut est un no-op toléré. Il n'y a plus d'« archivé »
// ni d'« ignoré » côté sujet : l'ignorance vit désormais sur la Conversation.
// « Nouveau » n'est pas un statut : marqueur dérivé (lastOpenedAt null).
const TRANSITIONS: Record<SubjectStatus, SubjectStatus[]> = {
  open: ["validated", "closed"],
  validated: ["open", "closed"],
  closed: ["open"],
};

// Libellés FR pour le journal de bord (fidèles à l'UI) — un événement doit dire
// CE QUI a changé et de quelle valeur vers quelle valeur, jamais un « modifié »
// opaque. Le domaine ne dépend pas de l'UI : ces maps y sont donc dupliquées.
const STATUS_LABELS: Record<SubjectStatus, string> = {
  open: "En cours",
  validated: "Terminé",
  closed: "Corbeille",
};

const PRIORITY_LABELS: Record<Priority, string> = {
  urgent: "Urgent",
  normal: "Normal",
};

/** Nom lisible d'un dossier (ou « Aucun ») pour les libellés de journal. */
async function activityLabel(
  tx: Tx,
  activityId: string | null,
): Promise<string> {
  if (!activityId) return "Aucune";
  const a = await tx.activity.findFirst({
    where: { id: activityId },
    select: { name: true },
  });
  return a?.name ?? "Aucune";
}

async function folderLabel(tx: Tx, folderId: string | null): Promise<string> {
  if (!folderId) return "Aucun";
  const folder = await tx.folder.findFirst({
    where: { id: folderId },
    select: { name: true },
  });
  return folder?.name ?? "Aucun";
}

type SubjectChange = {
  title: string;
  description?: string | null;
  metadata?: Record<string, unknown>;
};

/**
 * Décrit, champ par champ, ce qui a changé entre l'état courant d'un sujet et
 * l'input d'`updateSubject` — pour produire des entrées de journal explicites
 * (« Dossier modifié : Business → Fournisseurs »). Retourne [] si rien ne bouge.
 */
async function describeSubjectChanges(
  tx: Tx,
  current: {
    title: string;
    summary: string | null;
    description: string | null;
    folderId: string | null;
    activityId: string | null;
    contactIds: string[];
  },
  data: UpdateSubjectInput,
): Promise<SubjectChange[]> {
  const changes: SubjectChange[] = [];

  if (data.activityId !== undefined && data.activityId !== current.activityId) {
    const from = await activityLabel(tx, current.activityId);
    const to = await activityLabel(tx, data.activityId);
    changes.push({
      title: `Activité modifiée : ${from} → ${to}`,
      metadata: {
        field: "activity",
        from: current.activityId,
        to: data.activityId,
      },
    });
  }

  if (data.title !== undefined && data.title !== current.title) {
    changes.push({
      title: `Nom modifié : « ${current.title} » → « ${data.title} »`,
      metadata: { field: "title", from: current.title, to: data.title },
    });
  }

  if (
    data.folderId !== undefined &&
    (data.folderId ?? null) !== (current.folderId ?? null)
  ) {
    const from = await folderLabel(tx, current.folderId);
    const to = await folderLabel(tx, data.folderId ?? null);
    changes.push({
      title: `Dossier modifié : ${from} → ${to}`,
      metadata: {
        field: "folder",
        from: current.folderId,
        to: data.folderId ?? null,
      },
    });
  }

  if (
    data.summary !== undefined &&
    (data.summary ?? null) !== (current.summary ?? null)
  ) {
    changes.push({
      title: current.summary ? "Résumé modifié" : "Résumé ajouté",
      description: data.summary ?? null,
      metadata: { field: "summary" },
    });
  }

  if (
    data.description !== undefined &&
    (data.description ?? null) !== (current.description ?? null)
  ) {
    changes.push({
      title: current.description ? "Descriptif modifié" : "Descriptif ajouté",
      description: data.description ?? null,
      metadata: { field: "description" },
    });
  }

  if (data.contactIds !== undefined) {
    const added = data.contactIds.filter(
      (x) => !current.contactIds.includes(x),
    );
    const removed = current.contactIds.filter(
      (x) => !data.contactIds!.includes(x),
    );
    if (added.length || removed.length) {
      const rows = await tx.contact.findMany({
        where: { id: { in: [...added, ...removed] } },
        select: { id: true, firstName: true, lastName: true },
      });
      const nameOf = (id: string) => {
        const row = rows.find((r) => r.id === id);
        return row ? contactDisplayName(row) : "Contact inconnu";
      };
      if (added.length) {
        const names = added.map(nameOf).join(", ");
        changes.push({
          title: `Destinataire${added.length > 1 ? "s" : ""} ajouté${added.length > 1 ? "s" : ""} : ${names}`,
          metadata: { field: "contacts", added },
        });
      }
      if (removed.length) {
        const names = removed.map(nameOf).join(", ");
        changes.push({
          title: `Destinataire${removed.length > 1 ? "s" : ""} retiré${removed.length > 1 ? "s" : ""} : ${names}`,
          metadata: { field: "contacts", removed },
        });
      }
    }
  }

  return changes;
}

const actorEnum = z.enum(Actor);

export const createSubjectSchema = z.object({
  /** Override optionnel de la référence (seed/import) ; sinon auto SUB-NNNNN. */
  reference: z.string().trim().max(40).optional(),
  title: z.string().trim().min(1, "Titre requis").max(200),
  summary: z.string().trim().max(5000).optional().nullable(),
  description: z.string().trim().max(5000).optional().nullable(),
  folderId: z.uuid().optional().nullable(),
  /** L'activité (M36.3). Sans elle : celle du dossier, sinon la seule du compte. */
  activityId: z.uuid().optional().nullable(),
  contactIds: z.array(z.uuid()).optional().default([]),
  status: z.enum(SubjectStatus).optional(),
  priority: z.enum(Priority).optional(),
  waitingForReply: z.boolean().optional().default(false),
  sourceChannelId: z.uuid().optional().nullable(),
  createdByActor: actorEnum.default(Actor.user),
});

export const updateSubjectSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  summary: z.string().trim().max(5000).optional().nullable(),
  description: z.string().trim().max(5000).optional().nullable(),
  folderId: z.uuid().optional().nullable(),
  /** Changer d'activité (M36.3) : une activité ne se retire pas, elle se remplace. */
  activityId: z.uuid().optional(),
  contactIds: z.array(z.uuid()).optional(),
});

export type CreateSubjectInput = z.input<typeof createSubjectSchema>;
export type UpdateSubjectInput = z.infer<typeof updateSubjectSchema>;

/** Lève FORBIDDEN_GENERAL_FOLDER si le folder cible est le « Général ». */
async function assertFolderAssignable(db: Tx, folderId: string) {
  const folder = assertFound(
    await db.folder.findFirst({ where: { id: folderId } }),
    "Dossier",
  );
  if (folder.isDefault) {
    throw new DomainError(
      "FORBIDDEN_GENERAL_FOLDER",
      "Le dossier « Général » est documentaire : aucun sujet ne peut y être rangée.",
    );
  }
  return folder;
}

// ─────────────────────────────────────────────────────────────
// L'ACTIVITÉ D'UN SUJET (M36.3)
// ─────────────────────────────────────────────────────────────
//
// Tout sujet a une activité dès que son compte en a une ; son dossier, s'il en
// a un, est de la même. La base le tient (`subjects_activite_requise`,
// `subjects_dossier_de_l_activite`) ; ici on RÉSOUT, pour ne jamais lui
// présenter un sujet bancal :
//   • un dossier d'activité donne son activité au sujet ;
//   • sinon l'activité nommée ;
//   • sinon la seule du compte — et s'il en a plusieurs, il faut le dire.
// Un compte sans aucune activité (pas encore passé aux activités) garde des
// sujets sans activité, rangés dans l'ancien arbre.

async function assertActivite(tx: Tx, id: string) {
  return assertFound(
    await tx.activity.findFirst({ where: { id }, select: { id: true } }),
    "Activité",
  ).id;
}

/** L'activité d'un sujet qu'on crée. */
async function activiteALaCreation(
  tx: Tx,
  nommee: string | null | undefined,
  dossier: { activityId: string | null } | null,
): Promise<string | null> {
  if (dossier?.activityId) {
    if (nommee && nommee !== dossier.activityId) {
      throw new DomainError(
        "VALIDATION",
        "Ce dossier appartient à une autre activité.",
      );
    }
    return dossier.activityId;
  }
  if (nommee) {
    if (dossier) {
      throw new DomainError(
        "VALIDATION",
        "Ce dossier n'appartient pas à cette activité.",
      );
    }
    return assertActivite(tx, nommee);
  }
  const duCompte = await tx.activity.findMany({
    select: { id: true },
    take: 2,
  });
  if (duCompte.length === 0) return null;
  if (dossier) {
    throw new DomainError(
      "VALIDATION",
      "Ce dossier n'appartient à aucune activité.",
    );
  }
  if (duCompte.length > 1) {
    throw new DomainError(
      "VALIDATION",
      "Activité requise : ce compte en a plusieurs.",
    );
  }
  return duCompte[0]!.id;
}

export async function getSubject(db: TenantDb, id: string) {
  return assertFound(await db.subject.findFirst({ where: { id } }), "Sujet");
}

/**
 * Crée un sujet, en RETENTANT si deux créations concurrentes ont calculé la même
 * référence. `nextSubjectReference` lit le maximum puis incrémente : entre la
 * lecture et l'écriture, un autre appel peut avoir pris le numéro. La contrainte
 * `@@unique([accountId, reference])` l'attrape (P2002) et on recalcule.
 *
 * Ne retente QUE sur la référence auto-calculée : une référence imposée par
 * l'appelant qui entre en collision est une vraie erreur, pas une course.
 */
export async function createSubject(
  db: TenantDb,
  input: CreateSubjectInput,
  /** L'échange avec Relvo, quand c'est lui qui demande (M10.13). */
  origine?: Origine,
) {
  const data = createSubjectSchema.parse(input);
  const MAX_ATTEMPTS = 3;
  for (let attempt = 1; ; attempt++) {
    try {
      return await createSubjectOnce(db, data, origine);
    } catch (err) {
      const isReferenceRace =
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002" &&
        !data.reference &&
        attempt < MAX_ATTEMPTS;
      if (!isReferenceRace) throw err;
    }
  }
}

async function createSubjectOnce(
  db: TenantDb,
  // Type de SORTIE du schéma (défauts appliqués), pas `CreateSubjectInput` qui
  // est le type d'ENTRÉE — `createdByActor` y est encore optionnel.
  data: ReturnType<typeof createSubjectSchema.parse>,
  origine?: Origine,
): Promise<Awaited<ReturnType<typeof getSubject>>> {
  return db.$transaction(async (tx) => {
    const dossier = data.folderId
      ? await assertFolderAssignable(tx as Tx, data.folderId)
      : null;
    const activityId = await activiteALaCreation(
      tx as Tx,
      data.activityId,
      dossier,
    );

    const now = new Date();
    const reference = data.reference ?? (await nextSubjectReference(tx as Tx));
    const subject = await tx.subject.create({
      data: {
        reference,
        title: data.title,
        summary: data.summary ?? null,
        description: data.description ?? null,
        folderId: data.folderId ?? null,
        activityId,
        contactIds: data.contactIds,
        ...(data.status ? { status: data.status } : {}),
        ...(data.priority ? { priority: data.priority } : {}),
        waitingForReply: data.waitingForReply,
        sourceChannelId: data.sourceChannelId ?? null,
        createdByActor: data.createdByActor,
        // Un sujet que le dirigeant crée lui-même, il l'a vu : il n'est ni
        // « nouveau » ni « a bougé » — on ne l'avertit pas de son propre geste.
        lastOpenedAt: data.createdByActor === Actor.user ? now : null,
        openedAt: now,
        lastActivityAt: now,
      } as Prisma.SubjectUncheckedCreateInput,
    });
    await logEvent(tx as Tx, {
      entityType: "subject",
      entityId: subject.id,
      subjectId: subject.id,
      eventType: EVENT_TYPES.subjectCreated,
      title: `Sujet ${subject.reference} créée`,
      description: subject.title,
      actor: data.createdByActor,
      metadata: avecOrigine(null, origine),
    });
    return subject;
  });
}

export async function updateSubject(
  db: TenantDb,
  id: string,
  input: UpdateSubjectInput,
  origine?: Origine,
) {
  const data = updateSubjectSchema.parse(input);
  return db.$transaction(async (tx) => {
    const dossier = data.folderId
      ? await assertFolderAssignable(tx as Tx, data.folderId)
      : null;
    const current = assertFound(
      await tx.subject.findFirst({ where: { id } }),
      "Sujet",
    );

    // L'activité et le dossier bougent ENSEMBLE (M36.3) : ranger dans un
    // dossier d'une autre activité y emmène le sujet ; changer d'activité le
    // sort d'un dossier qui n'est pas de la nouvelle — il y est « sans dossier ».
    if (dossier) {
      if (data.activityId && data.activityId !== dossier.activityId) {
        throw new DomainError(
          "VALIDATION",
          "Ce dossier appartient à une autre activité.",
        );
      }
      if (dossier.activityId) data.activityId = dossier.activityId;
      else if (current.activityId) {
        throw new DomainError(
          "VALIDATION",
          "Ce dossier n'appartient à aucune activité.",
        );
      }
    } else if (data.activityId && data.activityId !== current.activityId) {
      await assertActivite(tx as Tx, data.activityId);
      if (data.folderId === undefined && current.folderId) data.folderId = null;
    }

    // On calcule les changements AVANT d'écraser les valeurs, pour pouvoir
    // journaliser chaque champ avec son ancienne et sa nouvelle valeur.
    const changes = await describeSubjectChanges(tx as Tx, current, data);

    const { count } = await tx.subject.updateMany({
      where: { id },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.summary !== undefined ? { summary: data.summary } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.folderId !== undefined ? { folderId: data.folderId } : {}),
        ...(data.activityId !== undefined
          ? { activityId: data.activityId }
          : {}),
        ...(data.contactIds !== undefined
          ? { contactIds: data.contactIds }
          : {}),
        lastActivityAt: new Date(),
      },
    });
    ensureAffected(count, "Sujet");
    const subject = assertFound(
      await tx.subject.findFirst({ where: { id } }),
      "Sujet",
    );

    // Un événement explicite par champ modifié. Aucun changement réel → aucun
    // log (on ne pollue pas le journal avec un « modifié » vide).
    for (const change of changes) {
      await logEvent(tx as Tx, {
        entityType: "subject",
        entityId: subject.id,
        subjectId: subject.id,
        eventType: EVENT_TYPES.subjectUpdated,
        title: change.title,
        description: change.description ?? null,
        actor: "user",
        metadata: avecOrigine(change.metadata, origine),
      });
    }
    return subject;
  });
}

export async function updateSubjectStatus(
  db: TenantDb,
  id: string,
  status: SubjectStatus,
  actor: Actor = Actor.user,
  origine?: Origine,
) {
  return db.$transaction(async (tx) => {
    const current = assertFound(
      await tx.subject.findFirst({ where: { id } }),
      "Sujet",
    );
    if (current.status === status) return current; // no-op idempotent
    if (!TRANSITIONS[current.status].includes(status)) {
      throw new DomainError(
        "INVALID_STATUS_TRANSITION",
        `Transition de statut interdite : ${current.status} → ${status}.`,
      );
    }
    const now = new Date();
    const { count } = await tx.subject.updateMany({
      where: { id },
      data: {
        status,
        lastActivityAt: now,
        // Valider comme fermer figent la fenêtre de travail → `closedAt`.
        // Rouvrir la dégèle : on efface `closedAt` ET la date de validation.
        ...(status === SubjectStatus.open
          ? { closedAt: null, resolvedAt: null }
          : { closedAt: now }),
        ...(status === SubjectStatus.validated ? { resolvedAt: now } : {}),
      },
    });
    ensureAffected(count, "Sujet");

    const subject = assertFound(
      await tx.subject.findFirst({ where: { id } }),
      "Sujet",
    );
    const eventType =
      status === SubjectStatus.validated
        ? EVENT_TYPES.subjectValidated
        : status === SubjectStatus.closed
          ? EVENT_TYPES.subjectClosed
          : EVENT_TYPES.subjectStatusChanged;
    await logEvent(tx as Tx, {
      entityType: "subject",
      entityId: subject.id,
      subjectId: subject.id,
      eventType,
      title: `État : ${STATUS_LABELS[current.status]} → ${STATUS_LABELS[status]}`,
      actor,
      metadata: avecOrigine({ from: current.status, to: status }, origine),
    });
    return subject;
  });
}

/** « Valider » : le travail de la fenêtre est fait (ex-« Terminer »/`resolved`). */
export function validateSubject(
  db: TenantDb,
  id: string,
  actor: Actor = Actor.user,
  origine?: Origine,
) {
  return updateSubjectStatus(db, id, SubjectStatus.validated, actor, origine);
}

/** « Fermer » : on referme la fenêtre de travail sans la valider (sujet écarté). */
export function closeSubject(
  db: TenantDb,
  id: string,
  actor: Actor = Actor.user,
  origine?: Origine,
) {
  return updateSubjectStatus(db, id, SubjectStatus.closed, actor, origine);
}

export async function updateSubjectPriority(
  db: TenantDb,
  id: string,
  priority: Priority,
  actor: Actor = Actor.user,
  meta?: Record<string, unknown>,
) {
  return db.$transaction(async (tx) => {
    const current = assertFound(
      await tx.subject.findFirst({ where: { id } }),
      "Sujet",
    );
    if (current.priority === priority) return current; // no-op : pas de log
    const { count } = await tx.subject.updateMany({
      where: { id },
      data: { priority, lastActivityAt: new Date() },
    });
    ensureAffected(count, "Sujet");
    const subject = assertFound(
      await tx.subject.findFirst({ where: { id } }),
      "Sujet",
    );
    await logEvent(tx as Tx, {
      entityType: "subject",
      entityId: subject.id,
      subjectId: subject.id,
      eventType: EVENT_TYPES.subjectPriorityChanged,
      title: `Priorité : ${PRIORITY_LABELS[current.priority]} → ${PRIORITY_LABELS[priority]}`,
      actor,
      metadata: { from: current.priority, to: priority, ...meta },
    });
    return subject;
  });
}

/** « Rouvrir » : remet un sujet validé ou fermé dans le fil des ouverts. */
export function reopenSubject(
  db: TenantDb,
  id: string,
  actor: Actor = Actor.user,
  origine?: Origine,
) {
  return updateSubjectStatus(db, id, SubjectStatus.open, actor, origine);
}

/**
 * Acquittement implicite : ouvrir la fiche d'un sujet (cf. invariant n°10).
 * Pose `lastOpenedAt` — ce qui RETIRE le marqueur dérivé « Nouveau » (un sujet
 * jamais ouvert, lastOpenedAt null, est « Nouveau »). Le statut ne change pas :
 * « Nouveau » n'est plus un statut mais un marqueur dérivé.
 */
export async function openSubject(db: TenantDb, id: string) {
  return db.$transaction(async (tx) => {
    const current = assertFound(
      await tx.subject.findFirst({ where: { id } }),
      "Sujet",
    );
    // « Était nouveau » = jamais ouvert → quitte le marqueur « Nouveau » à présent.
    const statusChanged = current.lastOpenedAt === null;
    const { count } = await tx.subject.updateMany({
      where: { id },
      data: { lastOpenedAt: new Date() },
    });
    ensureAffected(count, "Sujet");
    const subject = assertFound(
      await tx.subject.findFirst({ where: { id } }),
      "Sujet",
    );
    // Lecture des messages : ouvrir le sujet vaut lecture de ses messages reçus
    // encore non-lus (seul moyen d'« interagir » avec un message). Les orphelins
    // n'ont pas de sujet → restent non-lus jusqu'au tri.
    const { count: messagesRead } = await tx.message.updateMany({
      where: { subjectId: id, direction: "incoming", readAt: null },
      data: { readAt: new Date() },
    });
    // Le journal ne note l'ouverture qu'UNE fois, celle qui acquitte le
    // « Nouveau » : une fiche consultée dix fois n'a rien à dire dix fois, et
    // un journal rempli d'ouvertures noie ce que Relvo a fait.
    if (statusChanged) {
      await logEvent(tx as Tx, {
        entityType: "subject",
        entityId: subject.id,
        subjectId: subject.id,
        eventType: EVENT_TYPES.subjectOpened,
        title: "Sujet ouvert pour la première fois",
        actor: "user",
      });
    }
    // Flags d'effet réel → l'appelant ne revalide les caches (KPIs, fil) que si
    // quelque chose a changé (statut acquitté ou messages passés en lus).
    return { subject, statusChanged, messagesRead: messagesRead > 0 };
  });
}

/**
 * Relvo propose la clôture (resolution_suggested_at) — jamais la clôture
 * elle-même (05 §5.5). Re-suggérer après une nouvelle activité met
 * l'horodatage à jour : c'est ce qui fait revenir le badge (05 §8.4).
 */
export async function suggestResolution(
  db: TenantDb,
  id: string,
  meta?: { messageId?: string | null; reason?: string | null },
) {
  return db.$transaction(async (tx) => {
    const { count } = await tx.subject.updateMany({
      where: { id },
      data: { resolutionSuggestedAt: new Date() },
    });
    ensureAffected(count, "Sujet");
    const subject = assertFound(
      await tx.subject.findFirst({ where: { id } }),
      "Sujet",
    );
    await logEvent(tx as Tx, {
      entityType: "subject",
      entityId: subject.id,
      subjectId: subject.id,
      messageId: meta?.messageId ?? null,
      eventType: EVENT_TYPES.resolutionSuggested,
      title: `Relvo suggère de terminer ${subject.reference}`,
      description: meta?.reason ?? null,
      actor: "ai",
    });
    return subject;
  });
}

/**
 * La suggestion de clôture est retirée. DEUX mains la retirent, et le journal
 * doit dire laquelle :
 *   • Relvo (`by` omis) — la situation a évolué, un message rouvre des
 *     questions (05 §8.5) ;
 *   • l'utilisateur (`by: "user"`) — il répond « pas encore » au bandeau de la
 *     fiche. Le sujet reste ouvert ; Relvo pourra re-suggérer plus tard si de
 *     nouveaux éléments arrivent.
 * Sans suggestion en cours, ne fait rien et ne journalise rien.
 */
export async function revokeResolutionSuggestion(
  db: TenantDb,
  id: string,
  meta?: {
    messageId?: string | null;
    reason?: string | null;
    by?: "ai" | "user";
  },
) {
  return db.$transaction(async (tx) => {
    const { count } = await tx.subject.updateMany({
      where: { id, resolutionSuggestedAt: { not: null } },
      data: { resolutionSuggestedAt: null },
    });
    if (count === 0) return null;
    const subject = assertFound(
      await tx.subject.findFirst({ where: { id } }),
      "Sujet",
    );
    await logEvent(tx as Tx, {
      entityType: "subject",
      entityId: subject.id,
      subjectId: subject.id,
      messageId: meta?.messageId ?? null,
      eventType: EVENT_TYPES.resolutionRevoked,
      title:
        meta?.by === "user"
          ? `Suggestion de terminer ${subject.reference} écartée`
          : `Relvo retire sa suggestion de terminer ${subject.reference}`,
      description: meta?.reason ?? null,
      actor: meta?.by === "user" ? "user" : "ai",
    });
    return subject;
  });
}

export async function deleteSubject(db: TenantDb, id: string) {
  const { count } = await db.subject.deleteMany({ where: { id } });
  ensureAffected(count, "Sujet");
  return { id };
}
