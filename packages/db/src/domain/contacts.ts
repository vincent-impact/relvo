import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import {
  Actor,
  ContactRole,
  ContactStatus,
  MessageDirection,
  type ChannelType,
} from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { assertFound } from "./errors";
import { EVENT_TYPES, logEvent } from "./events";
import { ensureAffected } from "./helpers";
import { cleNumero } from "./telephone";

// Domaine Contacts (M3.5). Statut auto (créé par Relvo, partiel) → complete
// (vérifié/complété par l'utilisateur). Un contact n'est jamais créé sans sujet
// par le pipeline (invariant) ; cette couche n'expose que la création explicite.

const actorEnum = z.enum(Actor);

/**
 * Nom d'affichage d'un contact : « Prénom Nom » si un prénom existe, sinon le
 * seul nom de famille (cas des raisons sociales). Source de vérité = les deux
 * champs structurés `firstName` / `lastName` (le tri/section de l'annuaire se
 * fait sur `lastName`).
 */
export function contactDisplayName(c: {
  firstName?: string | null;
  lastName: string;
}): string {
  return c.firstName ? `${c.firstName} ${c.lastName}` : c.lastName;
}

/**
 * Découpe un nom complet (ou un expéditeur brut) en prénom + nom de famille :
 * dernier mot → nom de famille, le reste → prénom. Un seul mot (raison sociale,
 * adresse e-mail brute…) → prénom nul, le tout dans le nom de famille.
 */
export function splitFullName(full: string): {
  firstName: string | null;
  lastName: string;
} {
  const trimmed = full.trim();
  const parts = trimmed.split(/\s+/);
  if (parts.length <= 1) return { firstName: null, lastName: trimmed || full };
  return {
    firstName: parts.slice(0, -1).join(" "),
    lastName: parts[parts.length - 1] ?? trimmed,
  };
}

// Coordonnées secondaires : email 2…, téléphone 2… (le primaire reste `email`/
// `phone`). On borne à 10 pour éviter les abus ; les entrées vides sont filtrées
// côté UI avant envoi. ⚠️ Les e-mails secondaires sont NORMALISÉS en minuscules
// au stockage : le rattachement des entrants les compare via `array has` (exact,
// sans `mode: insensitive` — indisponible sur les tableaux Postgres), cf.
// `contactMatchesEmail`.
const additionalEmails = z
  .array(z.email().transform((e) => e.trim().toLowerCase()))
  .max(10)
  .optional();
const additionalPhones = z
  .array(z.string().trim().min(1).max(40))
  .max(10)
  .optional();

/**
 * Where-clause « ce contact porte cette adresse » (primaire OU secondaire),
 * insensible à la casse. Le primaire utilise `mode: insensitive` ; les
 * secondaires étant stockés en minuscules, on compare la valeur minusculée.
 */
export function contactMatchesEmail(email: string): Prisma.ContactWhereInput {
  const value = email.trim();
  return {
    OR: [
      { email: { equals: value, mode: "insensitive" } },
      { additionalEmails: { has: value.toLowerCase() } },
    ],
  };
}

/**
 * LA FICHE QUI PORTE CE NUMÉRO, primaire ou secondaire — quelle que soit son
 * écriture (`./telephone`, `cleNumero`) : « 06 12 34 56 78 » sur la fiche,
 * « +33612345678 » dans la messagerie, c'est la même personne. Quand plusieurs
 * fiches le portent, celle que le dirigeant a vérifiée d'abord, sinon la plus
 * ancienne. Un identifiant qui n'est pas un numéro (un `…@lid`) se cherche tel
 * quel.
 */
export async function trouverContactParNumero(
  db: TenantDb,
  numero: string | null | undefined,
): Promise<{ id: string } | null> {
  const brut = numero?.trim();
  if (!brut) return null;
  const cle = cleNumero(brut);
  if (!cle) {
    return db.contact.findFirst({
      where: {
        OR: [
          { phone: { equals: brut, mode: "insensitive" } },
          { additionalPhones: { has: brut } },
        ],
      },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
  }
  const fiches = await db.contact.findMany({
    where: {
      OR: [{ phone: { not: null } }, { additionalPhones: { isEmpty: false } }],
    },
    orderBy: { createdAt: "asc" },
    select: { id: true, status: true, phone: true, additionalPhones: true },
  });
  const portent = fiches.filter((f) =>
    [f.phone, ...f.additionalPhones].some((n) => cleNumero(n) === cle),
  );
  const retenue =
    portent.find((f) => f.status === ContactStatus.complete) ?? portent[0];
  return retenue ? { id: retenue.id } : null;
}

/** Where-clause « ce contact porte AU MOINS une de ces adresses » (primaire OU
 *  secondaire) — pour retomber sur un contact reconnu d'un set de destinataires. */
export function contactMatchesAnyEmail(
  emails: string[],
): Prisma.ContactWhereInput {
  const values = emails.map((e) => e.trim()).filter(Boolean);
  return {
    OR: [
      { email: { in: values } },
      { additionalEmails: { hasSome: values.map((e) => e.toLowerCase()) } },
    ],
  };
}

export const createContactSchema = z.object({
  firstName: z.string().trim().max(80).optional().nullable(),
  lastName: z.string().trim().min(1, "Nom requis").max(80),
  email: z.email().optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  additionalEmails,
  additionalPhones,
  company: z.string().trim().max(120).optional().nullable(),
  jobTitle: z.string().trim().max(120).optional().nullable(),
  defaultFolderId: z.uuid().optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  role: z.enum(ContactRole).optional().nullable(),
  /** `ai` = auto-créé par Relvo, `user` = créé manuellement. */
  sourceActor: actorEnum.default(Actor.user),
  status: z.enum(ContactStatus).optional(),
});

export const updateContactSchema = z.object({
  firstName: z.string().trim().max(80).optional().nullable(),
  lastName: z.string().trim().min(1).max(80).optional(),
  email: z.email().optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  additionalEmails,
  additionalPhones,
  company: z.string().trim().max(120).optional().nullable(),
  jobTitle: z.string().trim().max(120).optional().nullable(),
  defaultFolderId: z.uuid().optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  /**
   * Le rôle, CORRIGÉ par le dirigeant. Sa correction l'emporte : Relvo ne récrit
   * un rôle que sur une fiche qu'il a créée et que personne n'a vérifiée, ou là
   * où il n'y en a pas (`completeContactByRelvo`). « Aucun de ceux-là » se dit
   * `other`, pas `null` — `null`, c'est « personne ne l'a dit ».
   */
  role: z.enum(ContactRole).optional().nullable(),
});

export type CreateContactInput = z.input<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;

export async function createContact(db: TenantDb, input: CreateContactInput) {
  const data = createContactSchema.parse(input);
  // Statut par défaut cohérent avec la source : Relvo → auto, utilisateur → complete.
  const status =
    data.status ??
    (data.sourceActor === Actor.ai
      ? ContactStatus.auto
      : ContactStatus.complete);

  return db.$transaction(async (tx) => {
    const contact = await tx.contact.create({
      data: {
        firstName: data.firstName ?? null,
        lastName: data.lastName,
        email: data.email ?? null,
        phone: data.phone ?? null,
        additionalEmails: data.additionalEmails ?? [],
        additionalPhones: data.additionalPhones ?? [],
        company: data.company ?? null,
        jobTitle: data.jobTitle ?? null,
        defaultFolderId: data.defaultFolderId ?? null,
        notes: data.notes ?? null,
        role: data.role ?? null,
        sourceActor: data.sourceActor,
        status,
      } as Prisma.ContactUncheckedCreateInput,
    });
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: contact.id,
      contactId: data.sourceActor === Actor.contact ? contact.id : null,
      eventType: EVENT_TYPES.contactCreated,
      title: `Contact « ${contactDisplayName(contact)} » créé`,
      actor: data.sourceActor,
    });
    return contact;
  });
}

export async function updateContact(
  db: TenantDb,
  id: string,
  input: UpdateContactInput,
) {
  const data = updateContactSchema.parse(input);
  return db.$transaction(async (tx) => {
    const { count } = await tx.contact.updateMany({
      where: { id },
      data: {
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.additionalEmails !== undefined
          ? { additionalEmails: data.additionalEmails }
          : {}),
        ...(data.additionalPhones !== undefined
          ? { additionalPhones: data.additionalPhones }
          : {}),
        ...(data.company !== undefined ? { company: data.company } : {}),
        ...(data.jobTitle !== undefined ? { jobTitle: data.jobTitle } : {}),
        ...(data.defaultFolderId !== undefined
          ? { defaultFolderId: data.defaultFolderId }
          : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.role !== undefined ? { role: data.role } : {}),
      },
    });
    ensureAffected(count, "Contact");
    const contact = assertFound(
      await tx.contact.findFirst({ where: { id } }),
      "Contact",
    );
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: contact.id,
      eventType: EVENT_TYPES.contactUpdated,
      title: `Contact « ${contactDisplayName(contact)} » modifié`,
      actor: "user",
    });
    return contact;
  });
}

/**
 * Passe une fiche contact de `auto` à `complete` (cas P) : l'utilisateur l'a
 * vérifiée. Accepte des champs à mettre à jour au passage.
 */
export async function completeContact(
  db: TenantDb,
  id: string,
  input: UpdateContactInput = {},
) {
  const data = updateContactSchema.parse(input);
  return db.$transaction(async (tx) => {
    const { count } = await tx.contact.updateMany({
      where: { id },
      data: {
        status: ContactStatus.complete,
        sourceActor: Actor.user,
        ...(data.firstName !== undefined ? { firstName: data.firstName } : {}),
        ...(data.lastName !== undefined ? { lastName: data.lastName } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.additionalEmails !== undefined
          ? { additionalEmails: data.additionalEmails }
          : {}),
        ...(data.additionalPhones !== undefined
          ? { additionalPhones: data.additionalPhones }
          : {}),
        ...(data.company !== undefined ? { company: data.company } : {}),
        ...(data.jobTitle !== undefined ? { jobTitle: data.jobTitle } : {}),
        ...(data.defaultFolderId !== undefined
          ? { defaultFolderId: data.defaultFolderId }
          : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.role !== undefined ? { role: data.role } : {}),
      },
    });
    ensureAffected(count, "Contact");
    const contact = assertFound(
      await tx.contact.findFirst({ where: { id } }),
      "Contact",
    );
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: contact.id,
      eventType: EVENT_TYPES.contactCompleted,
      title: `Fiche contact « ${contactDisplayName(contact)} » complétée`,
      actor: "user",
    });
    return contact;
  });
}

export async function deleteContact(db: TenantDb, id: string) {
  const { count } = await db.contact.deleteMany({ where: { id } });
  ensureAffected(count, "Contact");
  return { id };
}

/**
 * LE CANAL PAR LEQUEL UN CONTACT NOUS JOINT (M24.8) : celui du dernier message
 * reçu de lui. Déduit, jamais saisi — un champ se maintiendrait à la main et
 * finirait faux ; le dernier message reçu est toujours juste. C'est la boîte
 * par défaut pour lui écrire le premier, et ce que la fiche dit de lui.
 * `null` tant qu'on n'a rien reçu de ce contact.
 */
export type CanalDuContact = {
  channelId: string;
  type: ChannelType;
  name: string;
  identifier: string;
};

export async function canalPrioritaireDuContact(
  db: TenantDb,
  contactId: string,
): Promise<CanalDuContact | null> {
  const dernier = await db.message.findFirst({
    where: { senderContactId: contactId, direction: MessageDirection.incoming },
    orderBy: { receivedAt: "desc" },
    select: {
      channel: {
        select: { id: true, type: true, name: true, identifier: true },
      },
    },
  });
  if (!dernier) return null;
  const c = dernier.channel;
  return {
    channelId: c.id,
    type: c.type,
    name: c.name,
    identifier: c.identifier,
  };
}

/** Le même canal, pour plusieurs contacts à la fois : `contactId` → `channelId`. Une requête. */
export async function canauxPrioritairesDesContacts(
  db: TenantDb,
  contactIds: readonly string[],
): Promise<Record<string, string>> {
  if (contactIds.length === 0) return {};
  const derniers = await db.message.findMany({
    where: {
      senderContactId: { in: [...contactIds] },
      direction: MessageDirection.incoming,
    },
    orderBy: { receivedAt: "desc" },
    distinct: ["senderContactId"],
    select: { senderContactId: true, channelId: true },
  });
  const out: Record<string, string> = {};
  for (const d of derniers) {
    if (d.senderContactId) out[d.senderContactId] = d.channelId;
  }
  return out;
}
