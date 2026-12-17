import { describe, expect, it } from "vitest";
import {
  activitesDeLaBoite,
  createActivity,
  createChannel,
  createSubject,
  deleteChannel,
  listChannelsOfActivity,
  listChannelsWithActivities,
  listChannelsWithoutActivity,
  prisma,
  serveActivity,
  setChannelActivities,
  tenantDb,
} from "../src/index";

// BOÎTE ↔ ACTIVITÉS (M36.5) : une boîte e-mail sert une ou plusieurs
// activités, WhatsApp aussi. Le lien se lit dans les deux sens ; une boîte qui
// ne sert aucune activité est signalée ; le changer ne déplace rien.

async function makeAccount(email: string) {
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
  return { account, db: tenantDb(account.id) };
}

async function decor(email: string) {
  const c = await makeAccount(email);
  const comptoir = await createActivity(c.db, {
    name: "Le Comptoir des Arènes",
    color: "teal",
  });
  const coaching = await createActivity(c.db, {
    name: "Coaching",
    color: "pink",
  });
  const contact = await createChannel(c.db, {
    name: "contact@",
    type: "email",
    identifier: "contact@comptoir.test",
  });
  const compta = await createChannel(c.db, {
    name: "compta@",
    type: "email",
    identifier: "compta@comptoir.test",
  });
  const whatsapp = await createChannel(c.db, {
    name: "WhatsApp",
    type: "whatsapp",
    identifier: "33600000000",
  });
  return { ...c, comptoir, coaching, contact, compta, whatsapp };
}

const journal = (accountId: string) =>
  prisma.eventLog.findMany({
    where: { accountId, eventType: "channel_activities_changed" },
    orderBy: { createdAt: "asc" },
    select: { title: true, metadata: true, entityId: true },
  });

describe("donner ses activités à une boîte", () => {
  it("une seule : la boîte la sert, et le journal le dit", async () => {
    const c = await decor("boite-a1@relvo.test");

    const apres = await setChannelActivities(c.db, {
      channelId: c.contact.id,
      activityIds: [c.comptoir.id],
    });

    expect(apres.map((a) => a.name)).toEqual(["Le Comptoir des Arènes"]);
    const [entree] = await journal(c.account.id);
    expect(entree).toMatchObject({
      title: "contact@ sert à Le Comptoir des Arènes",
      entityId: c.contact.id,
      metadata: { from: [], to: [c.comptoir.id] },
    });
  });

  it("plusieurs : une boîte e-mail se partage, comme WhatsApp", async () => {
    const c = await decor("boite-a2@relvo.test");

    await setChannelActivities(c.db, {
      channelId: c.compta.id,
      activityIds: [c.coaching.id, c.comptoir.id],
    });
    await setChannelActivities(c.db, {
      channelId: c.whatsapp.id,
      activityIds: [c.comptoir.id, c.coaching.id],
    });

    // Dans l'ordre des activités, quel que soit l'ordre donné.
    expect(
      (await activitesDeLaBoite(c.db, c.compta.id)).map((a) => a.name),
    ).toEqual(["Le Comptoir des Arènes", "Coaching"]);
    expect(
      (await activitesDeLaBoite(c.db, c.whatsapp.id)).map((a) => a.name),
    ).toEqual(["Le Comptoir des Arènes", "Coaching"]);
  });

  it("remplace le jeu entier, et ne journalise que ce qui change", async () => {
    const c = await decor("boite-a3@relvo.test");
    await setChannelActivities(c.db, {
      channelId: c.contact.id,
      activityIds: [c.comptoir.id],
    });

    await setChannelActivities(c.db, {
      channelId: c.contact.id,
      activityIds: [c.comptoir.id],
    });
    await setChannelActivities(c.db, {
      channelId: c.contact.id,
      activityIds: [c.coaching.id],
    });

    expect(
      (await activitesDeLaBoite(c.db, c.contact.id)).map((a) => a.name),
    ).toEqual(["Coaching"]);
    expect((await journal(c.account.id)).map((e) => e.title)).toEqual([
      "contact@ sert à Le Comptoir des Arènes",
      "contact@ sert à Coaching",
    ]);
  });

  it("refuse une activité ou une boîte d'un autre compte", async () => {
    const c = await decor("boite-a4@relvo.test");
    const autre = await decor("boite-a4-autre@relvo.test");

    await expect(
      setChannelActivities(c.db, {
        channelId: c.contact.id,
        activityIds: [autre.comptoir.id],
      }),
    ).rejects.toThrow(/Activité/);
    await expect(
      setChannelActivities(c.db, {
        channelId: autre.contact.id,
        activityIds: [c.comptoir.id],
      }),
    ).rejects.toThrow(/Boîte/);
    expect(await prisma.channelActivity.count()).toBe(0);
  });

  it("ne déplace rien de ce qui est déjà rangé", async () => {
    const c = await decor("boite-a5@relvo.test");
    await setChannelActivities(c.db, {
      channelId: c.contact.id,
      activityIds: [c.comptoir.id],
    });
    const sujet = await createSubject(c.db, {
      title: "Commande de tabliers",
      activityId: c.comptoir.id,
      sourceChannelId: c.contact.id,
    });

    await setChannelActivities(c.db, {
      channelId: c.contact.id,
      activityIds: [c.coaching.id],
    });

    expect(
      (await prisma.subject.findUniqueOrThrow({ where: { id: sujet.id } }))
        .activityId,
    ).toBe(c.comptoir.id);
  });
});

describe("l'interrupteur d'une activité", () => {
  it("branche et débranche une boîte, sans toucher aux autres activités", async () => {
    const c = await decor("boite-b1@relvo.test");
    await setChannelActivities(c.db, {
      channelId: c.whatsapp.id,
      activityIds: [c.comptoir.id],
    });

    await serveActivity(c.db, {
      channelId: c.whatsapp.id,
      activityId: c.coaching.id,
      sert: true,
    });
    expect(
      (await activitesDeLaBoite(c.db, c.whatsapp.id)).map((a) => a.name),
    ).toEqual(["Le Comptoir des Arènes", "Coaching"]);

    await serveActivity(c.db, {
      channelId: c.whatsapp.id,
      activityId: c.comptoir.id,
      sert: false,
    });
    expect(
      (await activitesDeLaBoite(c.db, c.whatsapp.id)).map((a) => a.name),
    ).toEqual(["Coaching"]);
  });

  it("rebrancher ce qui l'est déjà ne fait rien", async () => {
    const c = await decor("boite-b2@relvo.test");
    await setChannelActivities(c.db, {
      channelId: c.whatsapp.id,
      activityIds: [c.comptoir.id],
    });

    await serveActivity(c.db, {
      channelId: c.whatsapp.id,
      activityId: c.comptoir.id,
      sert: true,
    });

    expect(await prisma.channelActivity.count()).toBe(1);
    expect(await journal(c.account.id)).toHaveLength(1);
  });
});

describe("lire le lien dans les deux sens", () => {
  it("d'une boîte : ses activités, si elle est partagée, si rien ne la range", async () => {
    const c = await decor("boite-c1@relvo.test");
    await setChannelActivities(c.db, {
      channelId: c.contact.id,
      activityIds: [c.comptoir.id],
    });
    await setChannelActivities(c.db, {
      channelId: c.compta.id,
      activityIds: [c.comptoir.id, c.coaching.id],
    });

    const boites = await listChannelsWithActivities(c.db);

    expect(
      boites.map((b) => ({
        nom: b.name,
        activites: b.activites.map((a) => a.name),
        partagee: b.partagee,
        sansActivite: b.sansActivite,
      })),
    ).toEqual([
      {
        nom: "contact@",
        activites: ["Le Comptoir des Arènes"],
        partagee: false,
        sansActivite: false,
      },
      {
        nom: "compta@",
        activites: ["Le Comptoir des Arènes", "Coaching"],
        partagee: true,
        sansActivite: false,
      },
      { nom: "WhatsApp", activites: [], partagee: false, sansActivite: true },
    ]);
    expect(boites[0]!.activites[0]).toMatchObject({ color: "teal" });
  });

  it("d'une activité : ses boîtes, et ce qu'elles servent aussi", async () => {
    const c = await decor("boite-c2@relvo.test");
    await setChannelActivities(c.db, {
      channelId: c.contact.id,
      activityIds: [c.comptoir.id],
    });
    await setChannelActivities(c.db, {
      channelId: c.compta.id,
      activityIds: [c.comptoir.id, c.coaching.id],
    });

    const duComptoir = await listChannelsOfActivity(c.db, c.comptoir.id);
    const duCoaching = await listChannelsOfActivity(c.db, c.coaching.id);

    expect(duComptoir.map((b) => [b.name, b.aussi.map((a) => a.name)])).toEqual(
      [
        ["contact@", []],
        ["compta@", ["Coaching"]],
      ],
    );
    expect(duCoaching.map((b) => [b.name, b.aussi.map((a) => a.name)])).toEqual(
      [["compta@", ["Le Comptoir des Arènes"]]],
    );
  });

  it("une activité sans boîte n'en liste aucune", async () => {
    const c = await decor("boite-c3@relvo.test");

    expect(await listChannelsOfActivity(c.db, c.coaching.id)).toEqual([]);
  });
});

describe("une boîte sans activité", () => {
  it("est signalée dès que le compte a une activité", async () => {
    const c = await decor("boite-d1@relvo.test");
    await setChannelActivities(c.db, {
      channelId: c.contact.id,
      activityIds: [c.comptoir.id],
    });

    expect(
      (await listChannelsWithoutActivity(c.db)).map((b) => b.name),
    ).toEqual(["compta@", "WhatsApp"]);
  });

  it("l'est aussi quand on lui retire sa dernière activité", async () => {
    const c = await decor("boite-d2@relvo.test");
    await setChannelActivities(c.db, {
      channelId: c.contact.id,
      activityIds: [c.comptoir.id],
    });

    await setChannelActivities(c.db, {
      channelId: c.contact.id,
      activityIds: [],
    });

    expect(
      (await listChannelsWithoutActivity(c.db)).map((b) => b.name),
    ).toContain("contact@");
    expect((await journal(c.account.id)).at(-1)?.title).toBe(
      "contact@ ne sert plus aucune activité",
    );
  });

  it("ne l'est pas dans un compte qui n'a aucune activité", async () => {
    const c = await makeAccount("boite-d3@relvo.test");
    await createChannel(c.db, {
      name: "contact@",
      type: "email",
      identifier: "contact@comptoir.test",
    });

    expect(await listChannelsWithoutActivity(c.db)).toEqual([]);
  });
});

describe("le lien part avec ce qu'il relie", () => {
  it("retirer une boîte retire ses liens", async () => {
    const c = await decor("boite-e1@relvo.test");
    await setChannelActivities(c.db, {
      channelId: c.compta.id,
      activityIds: [c.comptoir.id, c.coaching.id],
    });

    await deleteChannel(c.db, c.compta.id);

    expect(await prisma.channelActivity.count()).toBe(0);
    expect(await listChannelsOfActivity(c.db, c.comptoir.id)).toEqual([]);
  });

  it("un compte ne lit que ses boîtes", async () => {
    const c = await decor("boite-e2@relvo.test");
    const autre = await decor("boite-e2-autre@relvo.test");
    await setChannelActivities(autre.db, {
      channelId: autre.contact.id,
      activityIds: [autre.comptoir.id],
    });

    expect(await activitesDeLaBoite(c.db, autre.contact.id)).toEqual([]);
    expect(
      (await listChannelsWithActivities(c.db)).every(
        (b) => b.activites.length === 0,
      ),
    ).toBe(true);
  });
});
