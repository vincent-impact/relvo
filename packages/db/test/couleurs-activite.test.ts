import { describe, expect, it } from "vitest";
import {
  createActivity,
  createFolder,
  createFolderInActivity,
  createSubject,
  createTask,
  enrichSubjects,
  enrichTasks,
  loadFolderTree,
  presentationDe,
  prisma,
  tenantDb,
} from "../src/index";

// LES COULEURS SUIVENT L'ACTIVITÉ (M36.11). Ce qu'on montre d'un sujet ou
// d'une tâche prend la couleur de SON ACTIVITÉ — rangé dans un dossier ou non,
// avec ou sans sujet. La couleur d'un dossier ne sert plus qu'à ce qui n'a pas
// d'activité.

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
    color: "ochre",
  });
  const fournisseurs = await createFolderInActivity(c.db, {
    activityId: comptoir.id,
    name: "Fournisseurs",
    icon: "truck",
  });
  return { ...c, comptoir, coaching, fournisseurs };
}

describe("ce qu'on montre d'un rangement", () => {
  it("un dossier d'une activité : la couleur de l'activité, l'icône du dossier", async () => {
    const c = await decor("couleur-a1@relvo.test");
    const tree = await loadFolderTree(c.db);

    expect(presentationDe(tree, c.fournisseurs.id)).toEqual({
      id: c.fournisseurs.id,
      name: "Fournisseurs",
      path: "Le Comptoir des Arènes › Fournisseurs",
      topId: c.comptoir.id,
      slug: c.comptoir.slug,
      color: "activite:teal",
      icon: "truck",
      chainIds: [c.fournisseurs.id],
      activite: { id: c.comptoir.id, name: "Le Comptoir des Arènes" },
    });
  });

  it("sans dossier : la couleur de l'activité, aucune icône", async () => {
    const c = await decor("couleur-a2@relvo.test");
    const tree = await loadFolderTree(c.db);

    expect(presentationDe(tree, null, c.coaching.id)).toMatchObject({
      name: "Coaching",
      path: "Coaching",
      topId: c.coaching.id,
      color: "activite:ochre",
      icon: null,
      chainIds: [],
    });
  });

  it("ne montre pas un dossier d'une autre activité que celle qu'on donne", async () => {
    const c = await decor("couleur-a3@relvo.test");
    const tree = await loadFolderTree(c.db);

    expect(
      presentationDe(tree, c.fournisseurs.id, c.coaching.id),
    ).toMatchObject({ path: "Coaching", color: "activite:ochre", icon: null });
  });

  it("sans activité : la couleur du premier niveau de l'ancien arbre, comme avant", async () => {
    const c = await makeAccount("couleur-a4@relvo.test");
    const clients = await createFolder(c.db, { name: "Clients", color: "red" });
    const franchises = await createFolder(c.db, {
      name: "Franchises",
      parentId: clients.id,
    });
    const tree = await loadFolderTree(c.db);

    const p = presentationDe(tree, franchises.id);
    expect(p).toMatchObject({
      path: "Clients › Franchises",
      topId: clients.id,
      color: "red",
    });
    expect(p?.activite).toBeUndefined();
    expect(presentationDe(tree, null)).toBeNull();
  });
});

describe("les listes", () => {
  it("un sujet porte la couleur de son activité, rangé ou non", async () => {
    const c = await decor("couleur-b1@relvo.test");
    const range = await createSubject(c.db, {
      title: "Livraison de la farine",
      folderId: c.fournisseurs.id,
    });
    const libre = await createSubject(c.db, {
      title: "Séance du jeudi",
      activityId: c.coaching.id,
    });

    const lignes = await enrichSubjects(
      c.db,
      await prisma.subject.findMany({
        where: { id: { in: [range.id, libre.id] } },
        orderBy: { title: "asc" },
      }),
    );

    expect(
      lignes.map((l) => ({
        titre: l.subject.title,
        chemin: l.folderPath,
        couleur: l.folderColor,
        icone: l.folderIcon,
      })),
    ).toEqual([
      {
        titre: "Livraison de la farine",
        chemin: "Le Comptoir des Arènes › Fournisseurs",
        couleur: "activite:teal",
        icone: "truck",
      },
      {
        titre: "Séance du jeudi",
        chemin: "Coaching",
        couleur: "activite:ochre",
        icone: null,
      },
    ]);
  });

  it("une tâche porte la couleur de son activité, même sans sujet", async () => {
    const c = await decor("couleur-b2@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Livraison de la farine",
      folderId: c.fournisseurs.id,
    });
    const duSujet = await createTask(c.db, {
      subjectId: sujet.id,
      title: "Rappeler le meunier",
    });
    const libre = await createTask(c.db, {
      title: "Racheter des tapis",
      activityId: c.coaching.id,
    });

    const lignes = await enrichTasks(
      c.db,
      await prisma.task.findMany({
        where: { id: { in: [duSujet.id, libre.id] } },
        orderBy: { title: "asc" },
      }),
    );

    expect(lignes.map((l) => [l.task.title, l.folderColor])).toEqual([
      ["Racheter des tapis", "activite:ochre"],
      ["Rappeler le meunier", "activite:teal"],
    ]);
  });
});
