import { describe, expect, it } from "vitest";
import {
  createActivity,
  createFolder,
  createSubject,
  createTask,
  fonderLActivite,
  prisma,
  tenantDb,
  updateSubjectStatus,
} from "../src/index";

// LA PREMIÈRE ACTIVITÉ ADOPTE — un compte peut relier une boîte, recevoir des
// sujets et noter des tâches avant d'avoir une activité. Rien de cela n'en
// porte ; la première qu'il crée les prend, sinon ils n'en auraient jamais.

async function compte(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Galo", lastName: "Diallo" },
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

const sujetEnBase = (id: string) =>
  prisma.subject.findUniqueOrThrow({ where: { id } });
const tacheEnBase = (id: string) =>
  prisma.task.findUniqueOrThrow({ where: { id } });

describe("la première activité d'un compte", () => {
  it("adopte ses sujets, leurs tâches et ses tâches sans sujet", async () => {
    const c = await compte("premiere@relvo.test");
    const ouvert = await createSubject(c.db, { title: "Bail du local" });
    const ferme = await createSubject(c.db, { title: "Devis de la hotte" });
    await updateSubjectStatus(c.db, ferme.id, "closed");
    const duSujet = await createTask(c.db, {
      title: "Relire le bail",
      subjectId: ouvert.id,
    });
    const seule = await createTask(c.db, { title: "Rappeler le notaire" });

    const activite = await createActivity(c.db, {
      name: "Mon restaurant",
      color: "blue",
    });

    expect((await sujetEnBase(ouvert.id)).activityId).toBe(activite.id);
    expect((await sujetEnBase(ferme.id)).activityId).toBe(activite.id);
    expect((await tacheEnBase(duSujet.id)).activityId).toBe(activite.id);
    expect((await tacheEnBase(seule.id)).activityId).toBe(activite.id);
    // Le journal dit ce qu'elle a pris.
    const ligne = await prisma.eventLog.findFirstOrThrow({
      where: { accountId: c.account.id, entityId: activite.id },
    });
    expect(ligne.metadata).toMatchObject({ adoptes: { sujets: 2, taches: 1 } });
  });

  it("sort de l'ancien arbre un sujet qui y était rangé", async () => {
    const c = await compte("arbre@relvo.test");
    const ancien = await createFolder(c.db, { name: "Clients" });
    const sujet = await createSubject(c.db, {
      title: "Devis de la terrasse",
      folderId: ancien.id,
    });

    const activite = await createActivity(c.db, {
      name: "Mon restaurant",
      color: "blue",
    });

    expect(await sujetEnBase(sujet.id)).toMatchObject({
      activityId: activite.id,
      folderId: null,
    });
  });

  it("adopte aussi quand elle naît du parcours, avec ses dossiers", async () => {
    const c = await compte("parcours@relvo.test");
    const sujet = await createSubject(c.db, { title: "Bail du local" });

    const fondee = await fonderLActivite(c.db, {
      name: "Mon restaurant",
      color: "blue",
      dossiers: [{ name: "Fournisseurs" }],
    });

    expect((await sujetEnBase(sujet.id)).activityId).toBe(fondee.id);
  });

  it("ne note rien au journal quand il n'y avait rien à adopter", async () => {
    const c = await compte("rien@relvo.test");

    const activite = await createActivity(c.db, {
      name: "Mon restaurant",
      color: "blue",
    });

    const ligne = await prisma.eventLog.findFirstOrThrow({
      where: { accountId: c.account.id, entityId: activite.id },
    });
    expect(ligne.metadata).not.toHaveProperty("adoptes");
  });

  it("ne prend rien à un autre compte", async () => {
    const c = await compte("moi@relvo.test");
    const autre = await compte("voisin@relvo.test");
    const sien = await createSubject(autre.db, { title: "Planning de mars" });
    const sienne = await createTask(autre.db, { title: "Appeler le traiteur" });

    await createActivity(c.db, { name: "Mon restaurant", color: "blue" });

    expect((await sujetEnBase(sien.id)).activityId).toBeNull();
    expect((await tacheEnBase(sienne.id)).activityId).toBeNull();
  });
});

describe("les activités suivantes", () => {
  it("n'adoptent rien : tout est déjà dans une activité", async () => {
    const c = await compte("suivante@relvo.test");
    const sujet = await createSubject(c.db, { title: "Bail du local" });
    const premiere = await createActivity(c.db, {
      name: "Mon restaurant",
      color: "blue",
    });

    const seconde = await createActivity(c.db, {
      name: "Coaching",
      color: "pink",
    });

    expect((await sujetEnBase(sujet.id)).activityId).toBe(premiere.id);
    const ligne = await prisma.eventLog.findFirstOrThrow({
      where: { accountId: c.account.id, entityId: seconde.id },
    });
    expect(ligne.metadata).not.toHaveProperty("adoptes");
  });
});
