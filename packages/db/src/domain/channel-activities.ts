import { z } from "zod";
import type { TenantDb, Tx } from "../tenant";
import { DomainError, assertFound } from "./errors";
import { avecOrigine, EVENT_TYPES, logEvent, type Origine } from "./events";

// BOÎTE ↔ ACTIVITÉS (M36.5). Une boîte — une adresse e-mail, WhatsApp — sert
// une ou plusieurs activités ; une activité a une ou plusieurs boîtes. Le lien
// est à plusieurs des deux côtés, et il se lit dans les deux sens.
//
// Règles tenues ici, et par `test/boites-activites.test.ts` :
//   • les activités d'une boîte se donnent EN ENTIER (la feuille « sert à »),
//     ou une à une (l'interrupteur d'une activité) — c'est le même geste ;
//   • changer les activités d'une boîte ne déplace RIEN de ce qui est déjà
//     rangé : seule la ligne du lien bouge ;
//   • une boîte PARTAGÉE en sert plusieurs ; une boîte qui n'en sert aucune,
//     dans un compte qui a des activités, est SIGNALÉE — rien ne dit où ranger
//     ce qu'elle reçoit.
// Toute écriture est journalisée. La règle de rangement à la réception, elle,
// lit `activitesDeLaBoite` (M36.6).

const activiteCourte = { id: true, name: true, color: true } as const;
const parRang = { activity: { position: "asc" } } as const;

type ActiviteCourte = { id: string; name: string; color: string };

/** Les activités que sert une boîte, dans l'ordre des activités. */
export async function activitesDeLaBoite(
  db: TenantDb | Tx,
  channelId: string,
): Promise<ActiviteCourte[]> {
  const liens = await db.channelActivity.findMany({
    where: { channelId },
    orderBy: parRang,
    select: { activity: { select: activiteCourte } },
  });
  return liens.map((l) => l.activity);
}

/**
 * Les boîtes du compte, chacune avec les activités qu'elle sert. `partagee` :
 * elle en sert plusieurs. `sansActivite` : elle n'en sert aucune alors que le
 * compte en a — c'est le signal.
 */
export async function listChannelsWithActivities(db: TenantDb | Tx) {
  const [boites, uneActivite] = await Promise.all([
    db.channel.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        type: true,
        identifier: true,
        isActive: true,
        activities: {
          orderBy: parRang,
          select: { activity: { select: activiteCourte } },
        },
      },
    }),
    db.activity.findFirst({ select: { id: true } }),
  ]);
  return boites.map(({ activities, ...boite }) => ({
    ...boite,
    activites: activities.map((l) => l.activity),
    partagee: activities.length > 1,
    sansActivite: Boolean(uneActivite) && activities.length === 0,
  }));
}

/** Les boîtes que rien ne range : aucune activité, dans un compte qui en a. */
export async function listChannelsWithoutActivity(db: TenantDb | Tx) {
  return (await listChannelsWithActivities(db)).filter((b) => b.sansActivite);
}

/**
 * Les boîtes d'une activité — l'autre sens. `aussi` : les AUTRES activités que
 * la boîte sert (« sert aussi à… »). Une activité sans boîte rend une liste
 * vide : elle n'est pas bloquée, elle est « à relier ».
 */
export async function listChannelsOfActivity(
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
  const boites = await listChannelsWithActivities(db);
  return boites
    .filter((b) => b.activites.some((a) => a.id === activityId))
    .map(({ activites, sansActivite: _sans, ...boite }) => ({
      ...boite,
      aussi: activites.filter((a) => a.id !== activityId),
    }));
}

export const setChannelActivitiesSchema = z.object({
  channelId: z.uuid(),
  activityIds: z.array(z.uuid()).max(50),
});

/**
 * Donne à une boîte LES activités qu'elle sert — le jeu entier, d'un geste.
 * Un jeu vide est permis : la boîte est alors signalée. Ce qui est déjà rangé
 * ne bouge pas. Rien ne change → rien au journal.
 */
export async function setChannelActivities(
  db: TenantDb,
  input: z.input<typeof setChannelActivitiesSchema>,
  origine?: Origine,
) {
  const data = setChannelActivitiesSchema.parse(input);
  return db.$transaction((tx) => servirDans(tx as Tx, data, origine));
}

/**
 * Le même geste, DANS une transaction qu'un autre tient déjà — la création
 * d'une activité qui reconnaît une boîte reliée, une messagerie notée qu'on
 * relie (`activity-creation.ts`, `messageries-notees.ts`).
 */
export async function servirDans(
  tx: Tx,
  data: z.output<typeof setChannelActivitiesSchema>,
  origine?: Origine,
) {
  const voulues = [...new Set(data.activityIds)];
  const boite = assertFound(
    await tx.channel.findFirst({
      where: { id: data.channelId },
      select: { id: true, name: true },
    }),
    "Boîte",
  );
  const connues = await tx.activity.findMany({
    where: { id: { in: voulues } },
    select: { id: true },
  });
  if (connues.length !== voulues.length) {
    throw new DomainError("NOT_FOUND", "Activité introuvable.");
  }
  const avant = await activitesDeLaBoite(tx, boite.id);
  const avantIds = avant.map((a) => a.id);
  const retirees = avantIds.filter((id) => !voulues.includes(id));
  const ajoutees = voulues.filter((id) => !avantIds.includes(id));
  if (retirees.length === 0 && ajoutees.length === 0) return avant;

  if (retirees.length) {
    await tx.channelActivity.deleteMany({
      where: { channelId: boite.id, activityId: { in: retirees } },
    });
  }
  if (ajoutees.length) {
    await tx.channelActivity.createMany({
      data: ajoutees.map((activityId) => ({
        channelId: boite.id,
        activityId,
      })) as never,
    });
  }
  const apres = await activitesDeLaBoite(tx, boite.id);
  await logEvent(tx, {
    entityType: "system",
    entityId: boite.id,
    eventType: EVENT_TYPES.channelActivitiesChanged,
    title: apres.length
      ? `${boite.name} sert à ${apres.map((a) => a.name).join(", ")}`
      : `${boite.name} ne sert plus aucune activité`,
    actor: "user",
    metadata: avecOrigine(
      { from: avantIds, to: apres.map((a) => a.id) },
      origine,
    ),
  });
  return apres;
}

export const serveActivitySchema = z.object({
  channelId: z.uuid(),
  activityId: z.uuid(),
  sert: z.boolean(),
});

/**
 * L'interrupteur d'UNE activité sur une boîte — WhatsApp, sur la fiche d'une
 * activité. Débranchée, la boîte n'y range plus rien ; ce qui y est reste.
 */
export async function serveActivity(
  db: TenantDb,
  input: z.input<typeof serveActivitySchema>,
  origine?: Origine,
) {
  const data = serveActivitySchema.parse(input);
  const actuelles = (await activitesDeLaBoite(db, data.channelId)).map(
    (a) => a.id,
  );
  const sans = actuelles.filter((id) => id !== data.activityId);
  return setChannelActivities(
    db,
    {
      channelId: data.channelId,
      activityIds: data.sert ? [...sans, data.activityId] : sans,
    },
    origine,
  );
}
