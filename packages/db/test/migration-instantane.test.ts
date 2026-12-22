import { describe, expect, it } from "vitest";
import {
  baseDAvantLesActivites,
  compteEstAPasser,
  comptesAPasser,
  createChannel,
  createContact,
  createFolder,
  createNote,
  createSubject,
  createTask,
  dernierInstantane,
  dossiersDeLArbre,
  garderInstantane,
  ingestInboundEmail,
  lireInstantane,
  prisma,
  tenantDb,
} from "../src/index";

// L'INSTANTANÉ (M37.1) — l'organisation d'un compte, lue d'un coup avant son
// passage aux activités : il suffit à rejouer le rangement, et garde ce qui
// ne passera pas.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Mam's", lastName: "Diallo" },
  });
  const general = await prisma.folder.create({
    data: {
      accountId: account.id,
      name: "Général",
      slug: "general",
      isDefault: true,
    },
  });
  const db = tenantDb(account.id);
  const epinay = await createFolder(db, { name: "Épinay", color: "red" });
  const rh = await createFolder(db, { name: "RH", parentId: epinay.id });
  await createNote(db, {
    folderId: general.id,
    name: "Urgences",
    content: "Le froid presse toujours.",
  });
  await createNote(db, {
    folderId: rh.id,
    name: "Congés",
    content: "Toute demande de congé passe par moi.",
  });
  const boite = await createChannel(db, {
    name: "epinay@",
    type: "email",
    identifier: "epinay@tastycrousty.test",
  });
  return { account, db, general, epinay, rh, boite };
}

describe("lireInstantane", () => {
  it("rend l'arbre, « Général » compris, avec ce que chaque dossier porte", async () => {
    const c = await decor("inst-a1@relvo.test");

    const i = await lireInstantane(c.db);

    expect(i.version).toBe(1);
    expect(
      i.dossiers
        .map((d) => [d.nom, d.pere, d.parDefaut, d.couleur])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]), "fr")),
    ).toEqual([
      ["Épinay", c.general.id, false, "red"],
      ["Général", null, true, null],
      ["RH", c.epinay.id, false, null],
    ]);
    expect(
      i.connaissances.map((k) => [k.nom, k.dossier, k.genre, k.contenu]),
    ).toEqual([
      ["Congés", c.rh.id, "note", "Toute demande de congé passe par moi."],
      ["Urgences", c.general.id, "note", "Le froid presse toujours."],
    ]);
  });

  it("dit où est chaque sujet, sa boîte et ses contacts ; un sujet sans boîte prend celle de ses messages", async () => {
    const c = await decor("inst-a2@relvo.test");
    const karim = await createContact(c.db, {
      firstName: "Karim",
      lastName: "Benali",
      email: "karim@sauces.test",
      defaultFolderId: c.epinay.id,
    });
    const range = await createSubject(c.db, {
      title: "Planning de mars",
      folderId: c.rh.id,
      sourceChannelId: c.boite.id,
      contactIds: [karim.id],
    });
    const { message } = await ingestInboundEmail(c.db, {
      channelId: c.boite.id,
      externalId: "inst-1",
      senderRaw: "karim@sauces.test",
      senderName: "Karim Benali",
      subjectLine: "Palette",
      content: "La palette est bloquée.",
      receivedAt: new Date(Date.now() - 60_000),
    });
    const sansRien = await createSubject(c.db, { title: "Palette bloquée" });
    await prisma.message.update({
      where: { id: message.id },
      data: { subjectId: sansRien.id },
    });
    const tache = await createTask(c.db, {
      title: "Rappeler Karim",
      messageId: message.id,
    });

    const i = await lireInstantane(c.db);

    expect(i.sujets.find((s) => s.id === range.id)).toEqual({
      id: range.id,
      dossier: c.rh.id,
      boite: c.boite.id,
      contacts: [karim.id],
      etat: "open",
    });
    expect(i.sujets.find((s) => s.id === sansRien.id)).toMatchObject({
      dossier: null,
      boite: c.boite.id,
    });
    expect(i.taches).toEqual([
      { id: tache.id, boite: c.boite.id, contact: karim.id },
    ]);
    expect(i.contacts).toEqual([
      { id: karim.id, dossier: c.epinay.id, boites: [c.boite.id] },
    ]);
    // Aucun message : ni objet, ni texte.
    expect(JSON.stringify(i)).not.toContain("bloquée.");
  });

  it("ne lit que son compte", async () => {
    const c = await decor("inst-a3@relvo.test");
    const autre = await decor("inst-a4@relvo.test");

    const i = await lireInstantane(c.db);

    expect(i.dossiers.map((d) => d.id)).not.toContain(autre.epinay.id);
    expect(i.boites.map((b) => b.id)).toEqual([c.boite.id]);
  });
});

// Les lectures du passage le PRÉPARENT : elles lisent aussi une base qui n'a
// pas encore les migrations des activités. Une seule colonne les en sépare.
describe("une base d'avant les activités", () => {
  it("la base se dit elle-même : celle des tests a les activités", async () => {
    expect(await baseDAvantLesActivites()).toBe(false);
  });

  it("le filtre de l'arbre n'y nomme pas la colonne qui manque : tout dossier est de l'arbre", () => {
    expect(dossiersDeLArbre()).toEqual({ activityId: null });
    expect(dossiersDeLArbre({ baseDAvant: true })).toEqual({});
  });

  it("lue comme telle, l'organisation d'un compte est la même", async () => {
    const c = await decor("inst-b1@relvo.test");
    const base = { baseDAvant: true };

    expect(await lireInstantane(c.db, base)).toEqual(
      await lireInstantane(c.db),
    );
    expect(await compteEstAPasser(c.db, base)).toBe(true);
    expect(
      (await comptesAPasser(base)).find((x) => x.id === c.account.id),
    ).toMatchObject({ email: "inst-b1@relvo.test", dossiers: 2 });
  });
});

describe("garderInstantane", () => {
  it("garde l'instantané tel qu'il a été pris, avec les ajustements ; le dernier fait foi", async () => {
    const c = await decor("inst-b1@relvo.test");
    expect(await dernierInstantane(c.db)).toBeNull();
    const pris = await lireInstantane(c.db);

    await garderInstantane(c.db, pris);
    const garde = await garderInstantane(c.db, pris, {
      fondre: { Épinay: "Tasty Crousty" },
    });
    // Ce qui change ensuite ne le change pas.
    await createFolder(c.db, { name: "Saint-Denis" });

    const relu = await dernierInstantane(c.db);
    expect(relu?.id).toBe(garde.id);
    expect(relu?.instantane).toEqual(pris);
    expect(relu?.ajustements).toEqual({ fondre: { Épinay: "Tasty Crousty" } });
    expect(relu?.appliedAt).toBeNull();
  });
});
