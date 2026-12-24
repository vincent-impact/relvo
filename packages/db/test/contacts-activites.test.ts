import { describe, expect, it } from "vitest";
import {
  activitesDesContacts,
  activitesDuContact,
  createActivity,
  createChannel,
  createContact,
  verserLActivite,
  fondreLesFichesEnDouble,
  ingestInboundEmail,
  listContactsOfActivity,
  prisma,
  setChannelActivities,
  setContactActivities,
  tenantDb,
} from "../src/index";

// CONTACT ↔ ACTIVITÉS (M36.7). Relvo pose l'activité d'un contact d'après la
// boîte où il écrit ; vu sur deux boîtes d'activités différentes, il porte les
// deux. Le dirigeant corrige, et sa version l'emporte.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  await prisma.folder.create({
    data: {
      accountId: account.id,
      name: "Général",
      slug: "general",
      isDefault: true,
    },
  });
  const db = tenantDb(account.id);
  const comptoir = await createActivity(db, {
    name: "Le Comptoir des Arènes",
    color: "teal",
  });
  const coaching = await createActivity(db, {
    name: "Coaching",
    color: "pink",
  });
  const contact = await createChannel(db, {
    name: "contact@",
    type: "email",
    identifier: "contact@comptoir.test",
  });
  const coach = await createChannel(db, {
    name: "coach@",
    type: "email",
    identifier: "coach@coaching.test",
  });
  const compta = await createChannel(db, {
    name: "compta@",
    type: "email",
    identifier: "compta@comptoir.test",
  });
  await setChannelActivities(db, {
    channelId: contact.id,
    activityIds: [comptoir.id],
  });
  await setChannelActivities(db, {
    channelId: coach.id,
    activityIds: [coaching.id],
  });
  await setChannelActivities(db, {
    channelId: compta.id,
    activityIds: [comptoir.id, coaching.id],
  });
  const laurent = await createContact(db, {
    firstName: "Laurent",
    lastName: "Mercier",
    email: "laurent@froid.test",
  });
  return {
    account,
    db,
    comptoir,
    coaching,
    boites: { contact, coach, compta },
    laurent,
  };
}

let n = 0;
const ecrit = (
  db: ReturnType<typeof tenantDb>,
  channelId: string,
  de = "laurent@froid.test",
) =>
  ingestInboundEmail(db, {
    channelId,
    externalId: `contact-activite-${++n}`,
    senderRaw: de,
    senderName: "Laurent Mercier",
    subjectLine: "Devis chambre froide",
    content: "Pouvez-vous confirmer avant vendredi ?",
    receivedAt: new Date(Date.now() - 60_000),
  });

const noms = async (db: ReturnType<typeof tenantDb>, contactId: string) =>
  (await activitesDuContact(db, contactId)).map((a) => a.name);

describe("Relvo pose l'activité d'un contact", () => {
  it("d'après la boîte où il écrit, quand elle sert une seule activité", async () => {
    const c = await decor("ca-a1@relvo.test");

    await ecrit(c.db, c.boites.contact.id);

    expect(await activitesDuContact(c.db, c.laurent.id)).toEqual([
      {
        id: c.comptoir.id,
        name: "Le Comptoir des Arènes",
        color: "teal",
        source: "ai",
      },
    ]);
    const [entree] = await prisma.eventLog.findMany({
      where: {
        accountId: c.account.id,
        eventType: "contact_activities_changed",
      },
      select: { title: true, actor: true, entityId: true },
    });
    expect(entree).toEqual({
      title: "Contact rattaché à Le Comptoir des Arènes",
      actor: "ai",
      entityId: c.laurent.id,
    });
  });

  it("vu sur deux boîtes d'activités différentes, il porte les deux", async () => {
    const c = await decor("ca-a2@relvo.test");

    await ecrit(c.db, c.boites.contact.id);
    await ecrit(c.db, c.boites.coach.id);

    expect(await noms(c.db, c.laurent.id)).toEqual([
      "Le Comptoir des Arènes",
      "Coaching",
    ]);
  });

  it("une seule fois : plusieurs messages ne font qu'un lien et qu'une ligne de journal", async () => {
    const c = await decor("ca-a3@relvo.test");

    for (let i = 0; i < 3; i++) await ecrit(c.db, c.boites.contact.id);

    expect(await prisma.contactActivity.count()).toBe(1);
    expect(
      await prisma.eventLog.count({
        where: { eventType: "contact_activities_changed" },
      }),
    ).toBe(1);
  });

  it("ne pose rien d'après une boîte partagée : elle ne dit pas laquelle", async () => {
    const c = await decor("ca-a4@relvo.test");

    await ecrit(c.db, c.boites.compta.id);

    expect(await activitesDuContact(c.db, c.laurent.id)).toEqual([]);
  });

  it("ne pose rien pour un expéditeur qui n'est pas un contact", async () => {
    const c = await decor("ca-a5@relvo.test");

    await ecrit(c.db, c.boites.contact.id, "inconnu@ailleurs.test");

    expect(await prisma.contactActivity.count()).toBe(0);
  });
});

describe("le dirigeant corrige", () => {
  it("donne le jeu entier ; ce qu'il ajoute est de lui, ce qu'il garde reste de Relvo", async () => {
    const c = await decor("ca-b1@relvo.test");
    await ecrit(c.db, c.boites.contact.id);

    const apres = await setContactActivities(c.db, {
      contactId: c.laurent.id,
      activityIds: [c.comptoir.id, c.coaching.id],
    });

    expect(apres.map((a) => [a.name, a.source])).toEqual([
      ["Le Comptoir des Arènes", "ai"],
      ["Coaching", "user"],
    ]);
    const journal = await prisma.eventLog.findMany({
      where: {
        accountId: c.account.id,
        eventType: "contact_activities_changed",
        actor: "user",
      },
      select: { title: true },
    });
    expect(journal.map((e) => e.title)).toEqual([
      "Laurent Mercier : Le Comptoir des Arènes, Coaching",
    ]);
  });

  it("sa version l'emporte : Relvo ne remet pas ce qu'il a retiré", async () => {
    const c = await decor("ca-b2@relvo.test");
    await ecrit(c.db, c.boites.contact.id);

    await setContactActivities(c.db, {
      contactId: c.laurent.id,
      activityIds: [c.coaching.id],
    });
    await ecrit(c.db, c.boites.contact.id);

    expect(await noms(c.db, c.laurent.id)).toEqual(["Coaching"]);
  });

  it("peut ne lui laisser aucune activité, et Relvo n'en remet pas", async () => {
    const c = await decor("ca-b3@relvo.test");
    await ecrit(c.db, c.boites.contact.id);

    await setContactActivities(c.db, {
      contactId: c.laurent.id,
      activityIds: [],
    });
    await ecrit(c.db, c.boites.coach.id);

    expect(await noms(c.db, c.laurent.id)).toEqual([]);
  });

  it("refuse une activité ou un contact d'un autre compte", async () => {
    const c = await decor("ca-b4@relvo.test");
    const autre = await decor("ca-b4-autre@relvo.test");

    await expect(
      setContactActivities(c.db, {
        contactId: c.laurent.id,
        activityIds: [autre.comptoir.id],
      }),
    ).rejects.toThrow(/Activité/);
    await expect(
      setContactActivities(c.db, {
        contactId: autre.laurent.id,
        activityIds: [c.comptoir.id],
      }),
    ).rejects.toThrow(/Contact/);
  });
});

describe("lire le lien", () => {
  it("d'une activité : ses contacts, par nom", async () => {
    const c = await decor("ca-c1@relvo.test");
    const zoe = await createContact(c.db, {
      firstName: "Zoé",
      lastName: "Albert",
      email: "zoe@salle.test",
    });
    await setContactActivities(c.db, {
      contactId: c.laurent.id,
      activityIds: [c.comptoir.id, c.coaching.id],
    });
    await setContactActivities(c.db, {
      contactId: zoe.id,
      activityIds: [c.coaching.id],
    });

    expect(
      (await listContactsOfActivity(c.db, c.coaching.id)).map((x) => x.nom),
    ).toEqual(["Laurent Mercier", "Zoé Albert"]);
    expect(
      (await listContactsOfActivity(c.db, c.comptoir.id)).map((x) => x.nom),
    ).toEqual(["Laurent Mercier"]);
  });

  it("de plusieurs contacts d'un coup, pour une liste", async () => {
    const c = await decor("ca-c2@relvo.test");
    const zoe = await createContact(c.db, {
      firstName: "Zoé",
      lastName: "Albert",
    });
    await setContactActivities(c.db, {
      contactId: c.laurent.id,
      activityIds: [c.coaching.id, c.comptoir.id],
    });

    const parContact = await activitesDesContacts(c.db, [c.laurent.id, zoe.id]);

    expect(parContact.get(c.laurent.id)?.map((a) => a.name)).toEqual([
      "Le Comptoir des Arènes",
      "Coaching",
    ]);
    expect(parContact.get(zoe.id)).toBeUndefined();
  });
});

describe("ce qui arrive autour", () => {
  it("fondre deux fiches : celle qui reste reprend les activités de l'autre", async () => {
    const c = await decor("ca-d1@relvo.test");
    // Une seconde fiche pour la même adresse, créée par Relvo.
    const double = await createContact(c.db, {
      lastName: "Mercier",
      email: "laurent@froid.test",
      sourceActor: "ai",
    });
    await prisma.contactActivity.create({
      data: {
        accountId: c.account.id,
        contactId: double.id,
        activityId: c.coaching.id,
        source: "ai",
      },
    });
    await setContactActivities(c.db, {
      contactId: c.laurent.id,
      activityIds: [c.comptoir.id],
    });

    const fait = await fondreLesFichesEnDouble(c.db);

    expect(fait.groupes).toHaveLength(1);
    expect(await prisma.contact.count({ where: { id: double.id } })).toBe(0);
    expect(await noms(c.db, c.laurent.id)).toEqual([
      "Le Comptoir des Arènes",
      "Coaching",
    ]);
  });

  it("supprimer une activité : ses contacts sont de l'activité d'arrivée, une fois", async () => {
    const c = await decor("ca-d2@relvo.test");
    const zoe = await createContact(c.db, {
      firstName: "Zoé",
      lastName: "Albert",
    });
    await setContactActivities(c.db, {
      contactId: c.laurent.id,
      activityIds: [c.comptoir.id, c.coaching.id],
    });
    await setContactActivities(c.db, {
      contactId: zoe.id,
      activityIds: [c.coaching.id],
    });

    const bilan = await verserLActivite(c.db, {
      id: c.coaching.id,
      versActivityId: c.comptoir.id,
    });

    expect(bilan.contacts).toBe(1);
    expect(await noms(c.db, c.laurent.id)).toEqual(["Le Comptoir des Arènes"]);
    expect(await noms(c.db, zoe.id)).toEqual(["Le Comptoir des Arènes"]);
  });

  it("un compte sans activité : rien ne se pose à la réception", async () => {
    const account = await prisma.account.create({
      data: {
        email: "ca-d3@relvo.test",
        firstName: "Vincent",
        lastName: "Morin",
      },
    });
    await prisma.folder.create({
      data: {
        accountId: account.id,
        name: "Général",
        slug: "general",
        isDefault: true,
      },
    });
    const db = tenantDb(account.id);
    const boite = await createChannel(db, {
      name: "contact@",
      type: "email",
      identifier: "contact@comptoir.test",
    });
    await createContact(db, {
      firstName: "Laurent",
      lastName: "Mercier",
      email: "laurent@froid.test",
    });

    await ecrit(db, boite.id);

    expect(await prisma.contactActivity.count()).toBe(0);
  });
});
