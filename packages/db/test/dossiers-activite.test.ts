import { describe, expect, it } from "vitest";
import {
  createActivity,
  createContact,
  createFolder,
  createFolderInActivity,
  createNote,
  createSubject,
  deleteFolderInActivity,
  listActivityTree,
  moveFolder,
  moveFolderToActivity,
  prisma,
  tenantDb,
  updateFolderInActivity,
} from "../src/index";

// LE DOSSIER À UN NIVEAU (M36.2) : Activité › Dossier › Sujet. Un dossier
// appartient à une activité, porte un nom et une icône, pas de couleur, et ne
// contient que des sujets — ni père, ni fils : c'est la BASE qui le refuse, le
// domaine le dit en clair. L'ancien arbre vit à côté, sans mélange.

async function makeAccount(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  const general = await prisma.folder.create({
    data: {
      accountId: account.id,
      name: "Général",
      slug: "general",
      isDefault: true,
    },
  });
  return { account, general, db: tenantDb(account.id) };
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

const journal = (accountId: string, eventType: string) =>
  prisma.eventLog.findMany({
    where: { accountId, eventType },
    orderBy: { createdAt: "asc" },
    select: { title: true, metadata: true, entityId: true },
  });

describe("créer un dossier dans une activité", () => {
  it("lui donne un nom et une icône — ni couleur, ni père", async () => {
    const { account, db, comptoir } = await deuxActivites("creer-d@relvo.test");

    const clients = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: " Clients ",
      icon: "users",
    });

    expect(clients).toMatchObject({
      name: "Clients",
      slug: "clients",
      icon: "users",
      color: null,
      parentId: null,
      activityId: comptoir.id,
      isDefault: false,
    });
    expect(await journal(account.id, "folder_created")).toMatchObject([
      {
        title: "Dossier « Clients » créé dans Le Comptoir des Arènes",
        entityId: clients.id,
        metadata: { activityId: comptoir.id },
      },
    ]);
  });

  it("tient un nom par activité : le même nom vit dans deux activités, pas deux fois dans une", async () => {
    const { db, comptoir, coaching } = await deuxActivites("nom-d@relvo.test");
    await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
    });

    await expect(
      createFolderInActivity(db, { activityId: comptoir.id, name: "CLIENTS" }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "Un dossier « Clients » existe déjà dans cette activité.",
    });
    await expect(
      createFolderInActivity(db, { activityId: coaching.id, name: "Clients" }),
    ).resolves.toMatchObject({ activityId: coaching.id });
  });

  it("refuse l'activité d'un autre compte", async () => {
    const a = await deuxActivites("chez-a@relvo.test");
    const b = await makeAccount("chez-b@relvo.test");
    await expect(
      createFolderInActivity(b.db, { activityId: a.comptoir.id, name: "Volé" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("range les dossiers sous leur activité, les activités dans leur ordre", async () => {
    const { db, comptoir, coaching } =
      await deuxActivites("arbre-d@relvo.test");
    await createFolderInActivity(db, { activityId: comptoir.id, name: "RH" });
    await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
    });
    await createFolderInActivity(db, {
      activityId: coaching.id,
      name: "Séances",
    });

    const arbre = await listActivityTree(db);
    expect(
      arbre.map((a) => [a.name, a.color, a.dossiers.map((d) => d.name)]),
    ).toEqual([
      ["Le Comptoir des Arènes", "teal", ["Clients", "RH"]],
      ["Coaching", "pink", ["Séances"]],
    ]);
  });
});

describe("un dossier dans un dossier est impossible", () => {
  it("le domaine refuse de ranger un dossier sous un dossier d'activité", async () => {
    const { db, comptoir } = await deuxActivites("niveau-1@relvo.test");
    const clients = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
    });
    const ancien = await createFolder(db, { name: "Franchises" });

    await expect(
      createFolder(db, { name: "Dedans", parentId: clients.id }),
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message: "Un dossier d'une activité ne contient que des sujets.",
    });
    await expect(moveFolder(db, ancien.id, clients.id)).rejects.toMatchObject({
      code: "VALIDATION",
    });
  });

  it("la base le refuse aussi, quoi qu'écrive le code", async () => {
    const { account, general, db, comptoir } = await deuxActivites(
      "niveau-2@relvo.test",
    );
    const clients = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
    });
    const base = { accountId: account.id, name: "X", slug: "x" };

    // un dossier SOUS un dossier d'activité
    await expect(
      prisma.folder.create({ data: { ...base, parentId: clients.id } }),
    ).rejects.toThrow(/folders_un_niveau_dans_l_arbre/);
    // un dossier d'activité AVEC un père
    await expect(
      prisma.folder.create({
        data: { ...base, parentId: general.id, activityId: comptoir.id },
      }),
    ).rejects.toThrow(/folders_un_niveau/);
    // un dossier qui a des fils n'entre pas dans une activité
    const pere = await createFolder(db, { name: "Père" });
    await createFolder(db, { name: "Fils", parentId: pere.id });
    await expect(
      prisma.folder.update({
        where: { id: pere.id },
        data: { parentId: null, activityId: comptoir.id },
      }),
    ).rejects.toThrow(/folders_un_niveau_dans_l_arbre/);
    // « Général » n'appartient à aucune activité
    await expect(
      prisma.folder.update({
        where: { id: general.id },
        data: { activityId: comptoir.id },
      }),
    ).rejects.toThrow(/folders_un_niveau/);
    // un dossier est rangé quelque part : ni père ni activité, c'est non
    await expect(prisma.folder.create({ data: base })).rejects.toThrow(
      /folders_parent_requis/,
    );
  });
});

describe("renommer, changer d'icône, changer d'activité", () => {
  it("renomme et change l'icône ; le journal garde l'avant et l'après", async () => {
    const { account, db, comptoir } = await deuxActivites("maj-d@relvo.test");
    const d = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Compta",
      icon: "banknote",
    });
    await createFolderInActivity(db, { activityId: comptoir.id, name: "RH" });

    const apres = await updateFolderInActivity(db, d.id, {
      name: "Comptabilité",
      icon: null,
    });
    expect(apres).toMatchObject({
      name: "Comptabilité",
      slug: "comptabilite",
      icon: null,
      color: null,
      activityId: comptoir.id,
    });
    expect((await journal(account.id, "folder_updated")).at(-1)).toMatchObject({
      title: "Dossier « Compta » renommé « Comptabilité »",
      metadata: { avant: { icon: "banknote" }, apres: { icon: null } },
    });
    await expect(
      updateFolderInActivity(db, d.id, { name: "rh" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("glisse un dossier dans une autre activité, sauf si elle a déjà ce nom", async () => {
    const { account, db, comptoir, coaching } = await deuxActivites(
      "glisser-d@relvo.test",
    );
    const rh = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "RH",
    });
    const clients = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
    });
    await createFolderInActivity(db, {
      activityId: coaching.id,
      name: "Clients",
    });

    const passe = await moveFolderToActivity(db, rh.id, coaching.id);
    expect(passe.activityId).toBe(coaching.id);
    expect(await journal(account.id, "folder_moved")).toMatchObject([
      {
        title: "Dossier « RH » passé dans Coaching",
        metadata: { from: comptoir.id, to: coaching.id },
      },
    ]);
    // sur place : rien ne bouge, rien ne s'écrit
    await moveFolderToActivity(db, rh.id, coaching.id);
    expect(await journal(account.id, "folder_moved")).toHaveLength(1);

    await expect(
      moveFolderToActivity(db, clients.id, coaching.id),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("ne touche pas un dossier de l'ancien arbre", async () => {
    const { db, comptoir } = await deuxActivites("ancien-d@relvo.test");
    const ancien = await createFolder(db, { name: "Fournisseurs" });

    for (const geste of [
      () => updateFolderInActivity(db, ancien.id, { name: "Autre" }),
      () => moveFolderToActivity(db, ancien.id, comptoir.id),
      () => deleteFolderInActivity(db, ancien.id),
    ]) {
      await expect(geste()).rejects.toMatchObject({
        code: "INVALID_STATE",
        message: "Ce dossier n'appartient pas à une activité.",
      });
    }
  });
});

describe("supprimer un dossier d'activité", () => {
  it("laisse ses sujets en place, « sans dossier », et se retire des contacts", async () => {
    const { account, db, comptoir } = await deuxActivites("suppr-d@relvo.test");
    const clients = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
    });
    const sujet = await createSubject(db, {
      title: "Ouverture Nîmes",
      folderId: clients.id,
    });
    const contact = await createContact(db, {
      firstName: "Julie",
      lastName: "Roche",
      defaultFolderId: clients.id,
    });

    await deleteFolderInActivity(db, clients.id);

    expect(
      await prisma.subject.findUnique({ where: { id: sujet.id } }),
    ).toMatchObject({ folderId: null, title: "Ouverture Nîmes" });
    expect(
      await prisma.contact.findUnique({ where: { id: contact.id } }),
    ).toMatchObject({ defaultFolderId: null });
    expect(
      await prisma.folder.findUnique({ where: { id: clients.id } }),
    ).toBeNull();
    expect(await journal(account.id, "folder_deleted")).toMatchObject([
      {
        title: "Dossier « Clients » supprimé",
        metadata: {
          activityId: comptoir.id,
          sansDossier: { sujets: 1, contacts: 1, canaux: 0 },
        },
      },
    ]);
  });

  it("ce qu'il porterait encore rejoint son activité : rien ne se perd", async () => {
    const { account, db, comptoir } = await deuxActivites("porte-d@relvo.test");
    const rh = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "RH",
    });
    // Une instruction restée sur le dossier — ce que l'ancien arbre laisse.
    const instruction = await prisma.knowledgeDocument.create({
      data: {
        accountId: account.id,
        folderId: rh.id,
        kind: "note",
        name: "Congés",
        content: "Toute demande de congé passe par moi.",
        createdByActor: "user",
      },
    });

    await deleteFolderInActivity(db, rh.id);

    expect(
      await prisma.knowledgeDocument.findUniqueOrThrow({
        where: { id: instruction.id },
        select: { folderId: true, activityId: true },
      }),
    ).toEqual({ folderId: null, activityId: comptoir.id });
  });

  it("une instruction ne s'écrit pas sur un dossier d'une activité", async () => {
    const { db, comptoir } = await deuxActivites("porte-e@relvo.test");
    const rh = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "RH",
    });

    await expect(
      createNote(db, { folderId: rh.id, name: "Congés" }),
    ).rejects.toThrow(/sur l'activité/);
  });
});
