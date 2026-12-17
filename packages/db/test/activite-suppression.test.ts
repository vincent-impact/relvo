import { describe, expect, it } from "vitest";
import {
  activitesDeLaBoite,
  contenuDeLActivite,
  createActivity,
  createChannel,
  createFolderInActivity,
  createNote,
  createSubject,
  createTask,
  deleteActivity,
  listActivities,
  listActivityInstructions,
  listActivityTree,
  listChannelsWithoutActivity,
  prisma,
  setChannelActivities,
  tenantDb,
} from "../src/index";

// SUPPRIMER UNE ACTIVITÉ N'EFFACE RIEN (M36.9) : ses dossiers, ses sujets,
// leurs tâches, ses instructions et ses boîtes rejoignent une autre activité,
// au choix. Après, aucun sujet orphelin.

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
  const personnel = await createActivity(db, {
    name: "Personnel",
    color: "blue",
  });
  return { account, db, comptoir, coaching, personnel };
}

/** Le Coaching, garni : deux dossiers, trois sujets, des tâches, une instruction, une boîte. */
async function coachingGarni(email: string) {
  const c = await decor(email);
  const clients = await createFolderInActivity(c.db, {
    activityId: c.coaching.id,
    name: "Clients",
  });
  const salles = await createFolderInActivity(c.db, {
    activityId: c.coaching.id,
    name: "Salles",
  });
  const range = await createSubject(c.db, {
    title: "Séance du jeudi",
    folderId: clients.id,
  });
  const autreRange = await createSubject(c.db, {
    title: "Location de la salle",
    folderId: salles.id,
  });
  const sansDossier = await createSubject(c.db, {
    title: "Assurance du cabinet",
    activityId: c.coaching.id,
  });
  const tacheDuSujet = await createTask(c.db, {
    subjectId: range.id,
    title: "Confirmer l'horaire",
  });
  const tacheLibre = await createTask(c.db, {
    title: "Racheter des tapis",
    activityId: c.coaching.id,
  });
  await createNote(c.db, {
    activityId: c.coaching.id,
    name: "Séances",
    content: "Annulation gratuite jusqu'à la veille.",
  });
  const boite = await createChannel(c.db, {
    name: "coach@",
    type: "email",
    identifier: "coach@coaching.test",
  });
  await setChannelActivities(c.db, {
    channelId: boite.id,
    activityIds: [c.coaching.id],
  });
  return {
    ...c,
    clients,
    salles,
    range,
    autreRange,
    sansDossier,
    tacheDuSujet,
    tacheLibre,
    boite,
  };
}

describe("ce que porte une activité", () => {
  it("se compte avant de supprimer : dossiers, sujets, instructions", async () => {
    const c = await coachingGarni("suppr-a1@relvo.test");

    expect(await contenuDeLActivite(c.db, c.coaching.id)).toEqual({
      dossiers: 2,
      sujets: 3,
      instructions: 1,
    });
    expect(await contenuDeLActivite(c.db, c.personnel.id)).toEqual({
      dossiers: 0,
      sujets: 0,
      instructions: 0,
    });
  });
});

describe("supprimer une activité", () => {
  it("envoie tout ce qu'elle porte dans l'activité choisie, et n'efface rien", async () => {
    const c = await coachingGarni("suppr-b1@relvo.test");
    const avant = {
      sujets: await prisma.subject.count(),
      taches: await prisma.task.count(),
      dossiers: await prisma.folder.count(),
      instructions: await prisma.knowledgeDocument.count(),
    };

    const bilan = await deleteActivity(c.db, {
      id: c.coaching.id,
      versActivityId: c.personnel.id,
    });

    expect(bilan).toMatchObject({
      dossiers: 2,
      sujets: 3,
      taches: 1,
      instructions: 1,
      boites: 1,
      renommes: [],
    });
    // Rien n'est effacé.
    expect({
      sujets: await prisma.subject.count(),
      taches: await prisma.task.count(),
      dossiers: await prisma.folder.count(),
      instructions: await prisma.knowledgeDocument.count(),
    }).toEqual(avant);
    // Tout est dans Personnel : les sujets rangés gardent leur dossier.
    const sujets = await prisma.subject.findMany({
      orderBy: { title: "asc" },
      select: { title: true, activityId: true, folderId: true },
    });
    expect(sujets).toEqual([
      {
        title: "Assurance du cabinet",
        activityId: c.personnel.id,
        folderId: null,
      },
      {
        title: "Location de la salle",
        activityId: c.personnel.id,
        folderId: c.salles.id,
      },
      {
        title: "Séance du jeudi",
        activityId: c.personnel.id,
        folderId: c.clients.id,
      },
    ]);
    expect(
      (await prisma.task.findMany({ select: { activityId: true } })).every(
        (t) => t.activityId === c.personnel.id,
      ),
    ).toBe(true);
    expect(
      (await listActivityInstructions(c.db, c.personnel.id)).map((i) => i.name),
    ).toEqual(["Séances"]);
    expect(
      (await activitesDeLaBoite(c.db, c.boite.id)).map((a) => a.name),
    ).toEqual(["Personnel"]);
    expect(await listChannelsWithoutActivity(c.db)).toEqual([]);
  });

  it("ne laisse aucun sujet ni aucune tâche orphelins", async () => {
    const c = await coachingGarni("suppr-b2@relvo.test");

    await deleteActivity(c.db, {
      id: c.coaching.id,
      versActivityId: c.comptoir.id,
    });

    expect(await prisma.subject.count({ where: { activityId: null } })).toBe(0);
    expect(await prisma.task.count({ where: { activityId: null } })).toBe(0);
    expect(await prisma.activity.count({ where: { id: c.coaching.id } })).toBe(
      0,
    );
  });

  it("resserre le rang des activités qui restent", async () => {
    const c = await coachingGarni("suppr-b3@relvo.test");

    await deleteActivity(c.db, {
      id: c.coaching.id,
      versActivityId: c.personnel.id,
    });

    expect(
      (await listActivities(c.db)).map((a) => [a.name, a.position]),
    ).toEqual([
      ["Le Comptoir des Arènes", 0],
      ["Personnel", 1],
    ]);
    const arbre = await listActivityTree(c.db);
    expect(
      arbre.find((a) => a.name === "Personnel")?.dossiers.map((d) => d.name),
    ).toEqual(["Clients", "Salles"]);
  });

  it("le dit au journal, avec le compte de ce qui a bougé", async () => {
    const c = await coachingGarni("suppr-b4@relvo.test");

    await deleteActivity(c.db, {
      id: c.coaching.id,
      versActivityId: c.personnel.id,
    });

    const [entree] = await prisma.eventLog.findMany({
      where: { accountId: c.account.id, eventType: "activity_deleted" },
      select: { title: true, metadata: true },
    });
    expect(entree?.title).toBe(
      "Activité « Coaching » supprimée : ce qu'elle portait rejoint Personnel",
    );
    expect(entree?.metadata).toMatchObject({
      nom: "Coaching",
      vers: c.personnel.id,
      dossiers: 2,
      sujets: 3,
      instructions: 1,
    });
  });
});

describe("un dossier du même nom à l'arrivée", () => {
  it("ne s'y fond pas : il arrive avec le nom de l'activité qu'il quitte", async () => {
    const c = await coachingGarni("suppr-c1@relvo.test");
    const dejaLa = await createFolderInActivity(c.db, {
      activityId: c.comptoir.id,
      name: "Clients",
    });
    const duComptoir = await createSubject(c.db, {
      title: "Réservation du samedi",
      folderId: dejaLa.id,
    });

    const bilan = await deleteActivity(c.db, {
      id: c.coaching.id,
      versActivityId: c.comptoir.id,
    });

    expect(bilan.renommes).toEqual([
      { id: c.clients.id, de: "Clients", en: "Clients (Coaching)" },
    ]);
    const arbre = await listActivityTree(c.db);
    expect(
      arbre
        .find((a) => a.name === "Le Comptoir des Arènes")
        ?.dossiers.map((d) => d.name),
    ).toEqual(["Clients", "Clients (Coaching)", "Salles"]);
    // Chaque sujet reste dans SON dossier.
    expect(
      (await prisma.subject.findUniqueOrThrow({ where: { id: c.range.id } }))
        .folderId,
    ).toBe(c.clients.id);
    expect(
      (await prisma.subject.findUniqueOrThrow({ where: { id: duComptoir.id } }))
        .folderId,
    ).toBe(dejaLa.id);
  });
});

describe("les boîtes d'une activité supprimée", () => {
  it("une boîte déjà partagée avec l'arrivée la sert toujours, une seule fois", async () => {
    const c = await coachingGarni("suppr-d1@relvo.test");
    await setChannelActivities(c.db, {
      channelId: c.boite.id,
      activityIds: [c.coaching.id, c.personnel.id, c.comptoir.id],
    });

    await deleteActivity(c.db, {
      id: c.coaching.id,
      versActivityId: c.personnel.id,
    });

    expect(
      (await activitesDeLaBoite(c.db, c.boite.id)).map((a) => a.name),
    ).toEqual(["Le Comptoir des Arènes", "Personnel"]);
  });
});

describe("ce qui se refuse", () => {
  it("supprimer sans autre activité pour recevoir", async () => {
    const c = await coachingGarni("suppr-e1@relvo.test");

    await expect(
      deleteActivity(c.db, {
        id: c.coaching.id,
        versActivityId: c.coaching.id,
      }),
    ).rejects.toThrow(/une autre activité/);
    expect(await prisma.activity.count({ where: { id: c.coaching.id } })).toBe(
      1,
    );
  });

  it("une activité d'un autre compte, à supprimer ou pour recevoir", async () => {
    const c = await coachingGarni("suppr-e2@relvo.test");
    const autre = await decor("suppr-e2-autre@relvo.test");

    await expect(
      deleteActivity(c.db, {
        id: c.coaching.id,
        versActivityId: autre.personnel.id,
      }),
    ).rejects.toThrow(/Activité/);
    await expect(
      deleteActivity(c.db, {
        id: autre.coaching.id,
        versActivityId: c.personnel.id,
      }),
    ).rejects.toThrow(/Activité/);
    expect(await prisma.activity.count()).toBe(6);
  });
});
