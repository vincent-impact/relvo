import { describe, expect, it } from "vitest";
import {
  createActivity,
  createSubject,
  createTask,
  deleteTask,
  fusionnerSujets,
  prisma,
  restoreTask,
  tenantDb,
  updateSubject,
  updateTask,
} from "../src/index";

// LA TÂCHE PORTE SON ACTIVITÉ (M36.4), même sans sujet : celle de son sujet —
// la BASE la pose et la fait suivre —, sinon celle qu'on lui donne. Dès que le
// compte a une activité, une tâche sans activité est refusée.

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

async function deuxActivites(email: string) {
  const c = await makeAccount(email);
  const comptoir = await createActivity(c.db, {
    name: "Le Comptoir des Arènes",
    color: "teal",
  });
  const coaching = await createActivity(c.db, {
    name: "Coaching",
    color: "pink",
  });
  return { ...c, comptoir, coaching };
}

const activiteDe = async (id: string) =>
  (
    await prisma.task.findUniqueOrThrow({
      where: { id },
      select: { activityId: true },
    })
  ).activityId;

describe("créer une tâche", () => {
  it("dans un sujet : elle a l'activité de son sujet", async () => {
    const c = await deuxActivites("tache-a1@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Commande de tabliers",
      activityId: c.comptoir.id,
    });

    const tache = await createTask(c.db, {
      subjectId: sujet.id,
      title: "Rappeler le brodeur",
    });

    expect(tache.activityId).toBe(c.comptoir.id);
  });

  it("sans sujet : elle a l'activité qu'on lui donne", async () => {
    const c = await deuxActivites("tache-a2@relvo.test");

    const tache = await createTask(c.db, {
      title: "Préparer la séance du jeudi",
      activityId: c.coaching.id,
    });

    expect(tache.activityId).toBe(c.coaching.id);
  });

  it("sans sujet ni activité : la seule du compte", async () => {
    const c = await makeAccount("tache-a3@relvo.test");
    const seule = await createActivity(c.db, {
      name: "Le Comptoir des Arènes",
      color: "teal",
    });

    const tache = await createTask(c.db, { title: "Commander la farine" });

    expect(tache.activityId).toBe(seule.id);
  });

  it("refuse de deviner entre plusieurs activités", async () => {
    const c = await deuxActivites("tache-a4@relvo.test");

    await expect(
      createTask(c.db, { title: "Commander la farine" }),
    ).rejects.toThrow(/Activité requise/);
    expect(await prisma.task.count()).toBe(0);
  });

  it("refuse une autre activité que celle de son sujet", async () => {
    const c = await deuxActivites("tache-a5@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Commande de tabliers",
      activityId: c.comptoir.id,
    });

    await expect(
      createTask(c.db, {
        subjectId: sujet.id,
        title: "Rappeler le brodeur",
        activityId: c.coaching.id,
      }),
    ).rejects.toThrow(/activité de son sujet/);
  });

  it("refuse une activité d'un autre compte", async () => {
    const c = await deuxActivites("tache-a6@relvo.test");
    const autre = await deuxActivites("tache-a6-autre@relvo.test");

    await expect(
      createTask(c.db, {
        title: "Commander la farine",
        activityId: autre.comptoir.id,
      }),
    ).rejects.toThrow(/Activité/);
  });

  it("dans un compte sans activité : elle n'en a pas", async () => {
    const c = await makeAccount("tache-a7@relvo.test");

    const tache = await createTask(c.db, { title: "Commander la farine" });

    expect(tache.activityId).toBeNull();
  });
});

describe("ce que la base tient", () => {
  it("pose l'activité du sujet, quoi qu'on écrive", async () => {
    const c = await deuxActivites("tache-b1@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Commande de tabliers",
      activityId: c.comptoir.id,
    });

    const tache = await prisma.task.create({
      data: {
        accountId: c.account.id,
        subjectId: sujet.id,
        activityId: c.coaching.id,
        title: "Rappeler le brodeur",
        sourceActor: "user",
      },
    });

    expect(await activiteDe(tache.id)).toBe(c.comptoir.id);
  });

  it("refuse une tâche sans activité dans un compte qui en a", async () => {
    const c = await deuxActivites("tache-b2@relvo.test");

    await expect(
      prisma.task.create({
        data: {
          accountId: c.account.id,
          title: "Commander la farine",
          sourceActor: "user",
        },
      }),
    ).rejects.toThrow(/tasks_activite_requise/);
    expect(await prisma.task.count()).toBe(0);
  });

  it("refuse de supprimer une activité qui porte des tâches", async () => {
    const c = await deuxActivites("tache-b3@relvo.test");
    await createTask(c.db, {
      title: "Préparer la séance du jeudi",
      activityId: c.coaching.id,
    });

    await expect(
      prisma.activity.delete({ where: { id: c.coaching.id } }),
    ).rejects.toThrow();
  });
});

describe("la tâche suit son sujet", () => {
  it("quand le sujet change d'activité", async () => {
    const c = await deuxActivites("tache-c1@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Commande de tabliers",
      activityId: c.comptoir.id,
    });
    const tache = await createTask(c.db, {
      subjectId: sujet.id,
      title: "Rappeler le brodeur",
    });
    const libre = await createTask(c.db, {
      title: "Commander la farine",
      activityId: c.comptoir.id,
    });

    await updateSubject(c.db, sujet.id, { activityId: c.coaching.id });

    expect(await activiteDe(tache.id)).toBe(c.coaching.id);
    expect(await activiteDe(libre.id)).toBe(c.comptoir.id);
  });

  it("quand on la range dans un sujet d'une autre activité — et le journal le dit", async () => {
    const c = await deuxActivites("tache-c2@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Séance du jeudi",
      activityId: c.coaching.id,
    });
    const tache = await createTask(c.db, {
      title: "Réserver la salle",
      activityId: c.comptoir.id,
    });

    await updateTask(c.db, tache.id, { subjectId: sujet.id });

    expect(await activiteDe(tache.id)).toBe(c.coaching.id);
    const journal = await prisma.eventLog.findMany({
      where: { taskId: tache.id, eventType: "task_updated" },
      orderBy: { createdAt: "asc" },
      select: { title: true },
    });
    expect(journal.map((e) => e.title)).toContain(
      "Activité modifiée : Le Comptoir des Arènes → Coaching",
    );
  });

  it("quand son sujet est absorbé par un sujet d'une autre activité", async () => {
    const c = await deuxActivites("tache-c3@relvo.test");
    const ancien = await createSubject(c.db, {
      title: "Commande de tabliers",
      activityId: c.comptoir.id,
    });
    const recent = await createSubject(c.db, {
      title: "Tabliers brodés",
      activityId: c.coaching.id,
    });
    const tache = await createTask(c.db, {
      subjectId: recent.id,
      title: "Rappeler le brodeur",
    });

    await fusionnerSujets(c.db, { subjectId: ancien.id, autreId: recent.id });

    expect(await activiteDe(tache.id)).toBe(c.comptoir.id);
  });

  it("et garde son activité quand on la détache", async () => {
    const c = await deuxActivites("tache-c4@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Séance du jeudi",
      activityId: c.coaching.id,
    });
    const tache = await createTask(c.db, {
      subjectId: sujet.id,
      title: "Réserver la salle",
    });

    await updateTask(c.db, tache.id, { subjectId: null });

    expect(await activiteDe(tache.id)).toBe(c.coaching.id);
  });
});

describe("changer l'activité d'une tâche", () => {
  it("sans sujet : elle change, et le journal le dit", async () => {
    const c = await deuxActivites("tache-d1@relvo.test");
    const tache = await createTask(c.db, {
      title: "Réserver la salle",
      activityId: c.comptoir.id,
    });

    await updateTask(c.db, tache.id, { activityId: c.coaching.id });

    expect(await activiteDe(tache.id)).toBe(c.coaching.id);
    const journal = await prisma.eventLog.findMany({
      where: { taskId: tache.id, eventType: "task_updated" },
      select: { title: true },
    });
    expect(journal.map((e) => e.title)).toContain(
      "Activité modifiée : Le Comptoir des Arènes → Coaching",
    );
  });

  it("dans un sujet : refusé, elle a celle de son sujet", async () => {
    const c = await deuxActivites("tache-d2@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Séance du jeudi",
      activityId: c.coaching.id,
    });
    const tache = await createTask(c.db, {
      subjectId: sujet.id,
      title: "Réserver la salle",
    });

    await expect(
      updateTask(c.db, tache.id, { activityId: c.comptoir.id }),
    ).rejects.toThrow(/activité de son sujet/);
    expect(await activiteDe(tache.id)).toBe(c.coaching.id);
  });

  it("la détacher et la changer d'activité, d'un même geste", async () => {
    const c = await deuxActivites("tache-d3@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Séance du jeudi",
      activityId: c.coaching.id,
    });
    const tache = await createTask(c.db, {
      subjectId: sujet.id,
      title: "Réserver la salle",
    });

    await updateTask(c.db, tache.id, {
      subjectId: null,
      activityId: c.comptoir.id,
    });

    expect(await activiteDe(tache.id)).toBe(c.comptoir.id);
  });
});

describe("rendre une tâche supprimée", () => {
  it("lui rend son activité", async () => {
    const c = await deuxActivites("tache-e1@relvo.test");
    const tache = await createTask(c.db, {
      title: "Réserver la salle",
      activityId: c.coaching.id,
    });
    await deleteTask(c.db, tache.id);

    await restoreTask(c.db, tache.id);

    expect(await activiteDe(tache.id)).toBe(c.coaching.id);
  });

  it("dans un sujet qui a changé d'activité : celle du sujet d'aujourd'hui", async () => {
    const c = await deuxActivites("tache-e2@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Séance du jeudi",
      activityId: c.coaching.id,
    });
    const tache = await createTask(c.db, {
      subjectId: sujet.id,
      title: "Réserver la salle",
    });
    await deleteTask(c.db, tache.id);
    await updateSubject(c.db, sujet.id, { activityId: c.comptoir.id });

    await restoreTask(c.db, tache.id);

    expect(await activiteDe(tache.id)).toBe(c.comptoir.id);
  });
});
