import { z } from "zod";
import { Actor } from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { contactDisplayName } from "./contacts";
import { DomainError, assertFound } from "./errors";
import { avecOrigine, EVENT_TYPES, logEvent, type Origine } from "./events";

// CONTACT ↔ ACTIVITÉS (M36.7). Un contact est, le plus souvent, d'UNE
// activité ; il peut en servir plusieurs.
//
// Règles tenues ici, et par `test/contacts-activites.test.ts` :
//   • RELVO POSE l'activité d'après la boîte où le contact écrit : une boîte
//     qui sert une seule activité la lui donne. Vu sur deux boîtes d'activités
//     différentes, il porte les deux. Relvo AJOUTE, il ne retire jamais ;
//   • une boîte PARTAGÉE ne dit pas laquelle : rien n'est posé d'après elle.
//     C'est LE RANGEMENT qui le dit alors (M36.6) : quand Relvo range le
//     message d'un contact dans un sujet, sur preuve, le contact prend
//     l'activité de ce sujet — et sert d'indice à la lecture suivante ;
//   • LE DIRIGEANT CORRIGE : il donne le jeu entier, et sa version l'emporte —
//     Relvo n'y touche plus, quoi qu'il arrive ensuite.
// Toute écriture est journalisée.

type ActiviteDuContact = {
  id: string;
  name: string;
  color: string;
  /** Qui a posé le lien : Relvo (`ai`) ou le dirigeant (`user`). */
  source: Actor;
};

const parRang = { activity: { position: "asc" } } as const;
const lien = {
  contactId: true,
  source: true,
  activity: { select: { id: true, name: true, color: true } },
} as const;

/** Les activités d'un contact, dans l'ordre des activités. */
export async function activitesDuContact(
  db: TenantDb | Tx,
  contactId: string,
): Promise<ActiviteDuContact[]> {
  const liens = await db.contactActivity.findMany({
    where: { contactId },
    orderBy: parRang,
    select: lien,
  });
  return liens.map((l) => ({ ...l.activity, source: l.source }));
}

/** Les activités de plusieurs contacts, d'une requête — pour une liste. */
export async function activitesDesContacts(
  db: TenantDb | Tx,
  contactIds: string[],
): Promise<Map<string, ActiviteDuContact[]>> {
  const parContact = new Map<string, ActiviteDuContact[]>();
  if (contactIds.length === 0) return parContact;
  const liens = await db.contactActivity.findMany({
    where: { contactId: { in: contactIds } },
    orderBy: parRang,
    select: lien,
  });
  for (const l of liens) {
    const siennes = parContact.get(l.contactId) ?? [];
    siennes.push({ ...l.activity, source: l.source });
    parContact.set(l.contactId, siennes);
  }
  return parContact;
}

/** Les contacts d'une activité — l'autre sens —, par nom. */
export async function listContactsOfActivity(
  db: TenantDb | Tx,
  activityId: string,
) {
  assertFound(
    await db.activity.findFirst({
      where: { id: activityId },
      select: { id: true },
    }),
    "Activité",
  );
  const liens = await db.contactActivity.findMany({
    where: { activityId },
    select: {
      contact: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          company: true,
          status: true,
        },
      },
    },
  });
  return liens
    .map((l) => ({ ...l.contact, nom: contactDisplayName(l.contact) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

/**
 * RELVO POSE l'activité d'un contact d'après la boîte où il vient d'écrire.
 * Appelé à l'entrée de tout message reçu d'un contact connu. Ne fait rien si
 * la boîte ne sert pas exactement UNE activité, si le dirigeant a corrigé ce
 * contact, ou si le lien existe déjà.
 */
export async function noterActiviteDuContact(
  tx: Tx,
  contactId: string,
  channelId: string,
): Promise<void> {
  const servies = await tx.channelActivity.findMany({
    where: { channelId },
    select: { activityId: true, activity: { select: { name: true } } },
    take: 2,
  });
  const [seule] = servies;
  if (servies.length !== 1 || !seule) return;
  await poserActiviteDuContact(tx, contactId, seule.activityId, {
    description: "D'après la boîte où il écrit.",
    metadata: { channelId },
  });
}

/**
 * RELVO POSE l'activité d'un contact d'après LE SUJET où il vient de ranger
 * son message (M36.6) — sur une boîte qui ne dit pas l'activité à elle seule.
 * Mêmes réserves : rien si le dirigeant a corrigé ce contact, ou si le lien
 * existe déjà.
 */
export async function noterActiviteDuContactParSujet(
  tx: Tx,
  contactId: string,
  input: { activityId: string; subjectId: string },
): Promise<void> {
  await poserActiviteDuContact(tx, contactId, input.activityId, {
    description: "D'après le sujet où son message est rangé.",
    metadata: { subjectId: input.subjectId },
  });
}

async function poserActiviteDuContact(
  tx: Tx,
  contactId: string,
  activityId: string,
  trace: { description: string; metadata: Record<string, string> },
): Promise<void> {
  const [contact, activite] = await Promise.all([
    tx.contact.findFirst({
      where: { id: contactId },
      select: {
        activitiesCorrectedAt: true,
        activities: { where: { activityId }, select: { id: true } },
      },
    }),
    tx.activity.findFirst({
      where: { id: activityId },
      select: { name: true },
    }),
  ]);
  if (
    !contact ||
    !activite ||
    contact.activitiesCorrectedAt ||
    contact.activities.length
  ) {
    return;
  }
  await tx.contactActivity.createMany({
    data: [{ contactId, activityId, source: Actor.ai }] as never,
    skipDuplicates: true,
  });
  await logEvent(tx as Tx, {
    entityType: "system",
    entityId: contactId,
    eventType: EVENT_TYPES.contactActivitiesChanged,
    title: `Contact rattaché à ${activite.name}`,
    description: trace.description,
    actor: Actor.ai,
    metadata: { ajoutee: activityId, ...trace.metadata },
  });
}

export const setContactActivitiesSchema = z.object({
  contactId: z.uuid(),
  activityIds: z.array(z.uuid()).max(50),
});

/**
 * LE DIRIGEANT CORRIGE les activités d'un contact : le jeu entier, d'un geste.
 * Ce qu'il garde de Relvo reste posé par Relvo ; ce qu'il ajoute est de lui.
 * Dès lors Relvo n'y touche plus. Un jeu vide est permis.
 */
export async function setContactActivities(
  db: TenantDb,
  input: z.input<typeof setContactActivitiesSchema>,
  origine?: Origine,
) {
  const data = setContactActivitiesSchema.parse(input);
  const voulues = [...new Set(data.activityIds)];
  return db.$transaction(async (tx) => {
    const contact = assertFound(
      await tx.contact.findFirst({
        where: { id: data.contactId },
        select: { id: true, firstName: true, lastName: true, company: true },
      }),
      "Contact",
    );
    const connues = await tx.activity.findMany({
      where: { id: { in: voulues } },
      select: { id: true },
    });
    if (connues.length !== voulues.length) {
      throw new DomainError("NOT_FOUND", "Activité introuvable.");
    }
    const avant = (await activitesDuContact(tx as Tx, contact.id)).map(
      (a) => a.id,
    );
    const retirees = avant.filter((id) => !voulues.includes(id));
    const ajoutees = voulues.filter((id) => !avant.includes(id));

    if (retirees.length) {
      await tx.contactActivity.deleteMany({
        where: { contactId: contact.id, activityId: { in: retirees } },
      });
    }
    if (ajoutees.length) {
      await tx.contactActivity.createMany({
        data: ajoutees.map((activityId) => ({
          contactId: contact.id,
          activityId,
          source: Actor.user,
        })) as never,
      });
    }
    // Sa version l'emporte, même quand il confirme ce que Relvo avait posé.
    await tx.contact.updateMany({
      where: { id: contact.id },
      data: { activitiesCorrectedAt: new Date() },
    });
    const apres = await activitesDuContact(tx as Tx, contact.id);
    if (retirees.length || ajoutees.length) {
      await logEvent(tx as Tx, {
        entityType: "system",
        entityId: contact.id,
        eventType: EVENT_TYPES.contactActivitiesChanged,
        title: apres.length
          ? `${contactDisplayName(contact)} : ${apres.map((a) => a.name).join(", ")}`
          : `${contactDisplayName(contact)} : plus aucune activité`,
        actor: "user",
        metadata: avecOrigine(
          { from: avant, to: apres.map((a) => a.id) },
          origine,
        ),
      });
    }
    return apres;
  });
}
