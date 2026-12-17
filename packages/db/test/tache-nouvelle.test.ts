import { describe, expect, it } from "vitest";
import {
  activitesPourUneTache,
  createActivity,
  createSubject,
  createTask,
  prisma,
  tenantDb,
} from "../src/index";

// CE QUE « NOUVELLE TÂCHE » PROPOSE (M38.4) : les activités du compte, et la
// dernière que le dirigeant a utilisée pour une tâche posée à la main.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  const db = tenantDb(account.id);
  const comptoir = await createActivity(db, {
    name: "Le Comptoir",
    color: "teal",
  });
  const coaching = await createActivity(db, {
    name: "VM Coaching",
    color: "pink",
  });
  return { account, db, comptoir, coaching };
}

describe("les activités d'une nouvelle tâche", () => {
  it("les propose dans leur ordre, avec leur couleur ; sans tâche posée à la main, aucune n'est la dernière", async () => {
    const c = await decor("tache-nouvelle-a1@relvo.test");

    expect(await activitesPourUneTache(c.db)).toEqual({
      activites: [
        { id: c.comptoir.id, name: "Le Comptoir", color: "teal" },
        { id: c.coaching.id, name: "VM Coaching", color: "pink" },
      ],
      derniere: null,
    });
  });

  it("la dernière utilisée est celle de la dernière tâche posée à la main — sans sujet, ou dans un sujet", async () => {
    const c = await decor("tache-nouvelle-a2@relvo.test");
    await createTask(c.db, {
      activityId: c.comptoir.id,
      title: "Commander le pain",
    });
    expect((await activitesPourUneTache(c.db)).derniere).toBe(c.comptoir.id);

    const sujet = await createSubject(c.db, {
      title: "Séance découverte",
      activityId: c.coaching.id,
    });
    await createTask(c.db, {
      subjectId: sujet.id,
      title: "Préparer la séance",
    });
    expect((await activitesPourUneTache(c.db)).derniere).toBe(c.coaching.id);
  });

  it("une tâche née d'un message ou posée par Relvo ne compte pas : le dirigeant n'a rien choisi", async () => {
    const c = await decor("tache-nouvelle-a3@relvo.test");
    await createTask(c.db, {
      activityId: c.comptoir.id,
      title: "Commander le pain",
    });
    await createTask(c.db, {
      activityId: c.coaching.id,
      title: "Répondre à Chloé",
      sourceActor: "ai",
    });

    expect((await activitesPourUneTache(c.db)).derniere).toBe(c.comptoir.id);
  });

  it("un compte sans activité n'en propose aucune", async () => {
    const account = await prisma.account.create({
      data: {
        email: "tache-nouvelle-a4@relvo.test",
        firstName: "Vincent",
        lastName: "Morin",
      },
    });

    expect(await activitesPourUneTache(tenantDb(account.id))).toEqual({
      activites: [],
      derniere: null,
    });
  });
});
