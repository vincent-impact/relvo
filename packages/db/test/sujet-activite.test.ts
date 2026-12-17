import { describe, expect, it } from "vitest";
import {
  annulerFusion,
  createActivity,
  createFolder,
  createFolderInActivity,
  createSubject,
  deleteFolderInActivity,
  fusionnerSujets,
  listActivityTree,
  moveFolderToActivity,
  prisma,
  tenantDb,
  updateSubject,
  updateSubjectStatus,
} from "../src/index";

// LE SUJET PORTE SON ACTIVITÉ (M36.3). Dès que son compte a une activité, un
// sujet en a une ; son dossier reste facultatif, et il est de la même activité.
// C'est la BASE qui le tient — le domaine résout avant, et dit le refus en clair.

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
  const fournisseurs = await createFolderInActivity(c.db, {
    activityId: comptoir.id,
    name: "Fournisseurs",
  });
  const clients = await createFolderInActivity(c.db, {
    activityId: coaching.id,
    name: "Clients",
  });
  return { ...c, comptoir, coaching, fournisseurs, clients };
}

const rangement = (id: string) =>
  prisma.subject.findUniqueOrThrow({
    where: { id },
    select: { activityId: true, folderId: true },
  });

const journalDuSujet = async (id: string) =>
  (
    await prisma.eventLog.findMany({
      where: { subjectId: id, eventType: "subject_updated" },
      orderBy: { createdAt: "asc" },
      select: { title: true },
    })
  ).map((e) => e.title);

describe("créer un sujet", () => {
  it("lui donne l'activité de son dossier", async () => {
    const c = await deuxActivites("creer-s1@relvo.test");

    const sujet = await createSubject(c.db, {
      title: "Livraison de la farine",
      folderId: c.fournisseurs.id,
    });

    expect(await rangement(sujet.id)).toEqual({
      activityId: c.comptoir.id,
      folderId: c.fournisseurs.id,
    });
  });

  it("le pose « sans dossier » dans l'activité nommée", async () => {
    const c = await deuxActivites("creer-s2@relvo.test");

    const sujet = await createSubject(c.db, {
      title: "Séance du jeudi",
      activityId: c.coaching.id,
    });

    expect(await rangement(sujet.id)).toEqual({
      activityId: c.coaching.id,
      folderId: null,
    });
  });

  it("prend la seule activité du compte quand rien n'est dit", async () => {
    const c = await makeAccount("creer-s3@relvo.test");
    const seule = await createActivity(c.db, {
      name: "Le Comptoir des Arènes",
      color: "teal",
    });

    const sujet = await createSubject(c.db, { title: "Devis de la terrasse" });

    expect((await rangement(sujet.id)).activityId).toBe(seule.id);
  });

  it("refuse de deviner entre plusieurs activités", async () => {
    const c = await deuxActivites("creer-s4@relvo.test");

    await expect(
      createSubject(c.db, { title: "Devis de la terrasse" }),
    ).rejects.toThrow(/Activité requise/);
    expect(await prisma.subject.count()).toBe(0);
  });

  it("refuse un dossier qui n'est pas de l'activité nommée", async () => {
    const c = await deuxActivites("creer-s5@relvo.test");

    await expect(
      createSubject(c.db, {
        title: "Livraison de la farine",
        activityId: c.coaching.id,
        folderId: c.fournisseurs.id,
      }),
    ).rejects.toThrow(/autre activité/);
  });

  it("refuse une activité d'un autre compte", async () => {
    const c = await deuxActivites("creer-s6@relvo.test");
    const autre = await deuxActivites("creer-s6-autre@relvo.test");

    await expect(
      createSubject(c.db, {
        title: "Séance du jeudi",
        activityId: autre.coaching.id,
      }),
    ).rejects.toThrow(/Activité/);
  });

  it("refuse un dossier de l'ancien arbre dès que le compte a une activité", async () => {
    const c = await makeAccount("creer-s7@relvo.test");
    const ancien = await createFolder(c.db, { name: "Clients" });
    await createActivity(c.db, { name: "Coaching", color: "pink" });

    await expect(
      createSubject(c.db, { title: "Séance du jeudi", folderId: ancien.id }),
    ).rejects.toThrow(/aucune activité/);
  });
});

describe("un compte sans activité", () => {
  it("garde ses sujets sans activité, rangés dans l'ancien arbre", async () => {
    const c = await makeAccount("sans-activite@relvo.test");
    const ancien = await createFolder(c.db, { name: "Clients" });

    const range = await createSubject(c.db, {
      title: "Séance du jeudi",
      folderId: ancien.id,
    });
    const libre = await createSubject(c.db, { title: "Devis de la terrasse" });

    expect(await rangement(range.id)).toEqual({
      activityId: null,
      folderId: ancien.id,
    });
    expect((await rangement(libre.id)).activityId).toBeNull();
  });

  it("passe aux activités d'un seul tenant : l'activité, puis ses sujets", async () => {
    const c = await makeAccount("passage@relvo.test");
    const sujet = await createSubject(c.db, { title: "Devis de la terrasse" });

    await prisma.$transaction(async (tx) => {
      const activite = await tx.activity.create({
        data: {
          accountId: c.account.id,
          name: "Le Comptoir des Arènes",
          slug: "le-comptoir-des-arenes",
          color: "teal",
          position: 0,
        },
      });
      await tx.subject.update({
        where: { id: sujet.id },
        data: { activityId: activite.id },
      });
    });

    expect((await rangement(sujet.id)).activityId).not.toBeNull();
  });
});

describe("ce que la base refuse", () => {
  it("un sujet sans activité dans un compte qui en a", async () => {
    const c = await deuxActivites("base-s1@relvo.test");

    await expect(
      prisma.subject.create({
        data: {
          accountId: c.account.id,
          reference: "SUB-00001",
          title: "Devis de la terrasse",
          createdByActor: "user",
        },
      }),
    ).rejects.toThrow(/subjects_activite_requise/);
    expect(await prisma.subject.count()).toBe(0);
  });

  it("retirer son activité à un sujet", async () => {
    const c = await deuxActivites("base-s2@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Séance du jeudi",
      activityId: c.coaching.id,
    });

    await expect(
      prisma.subject.update({
        where: { id: sujet.id },
        data: { activityId: null },
      }),
    ).rejects.toThrow(/subjects_activite_requise/);
  });

  it("un dossier d'une autre activité que celle du sujet", async () => {
    const c = await deuxActivites("base-s3@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Séance du jeudi",
      activityId: c.coaching.id,
    });

    await expect(
      prisma.subject.update({
        where: { id: sujet.id },
        data: { folderId: c.fournisseurs.id },
      }),
    ).rejects.toThrow(/subjects_dossier_de_l_activite/);
    await expect(
      prisma.subject.update({
        where: { id: sujet.id },
        data: { folderId: c.clients.id, activityId: c.comptoir.id },
      }),
    ).rejects.toThrow(/subjects_dossier_de_l_activite/);
  });

  it("supprimer une activité qui porte des sujets", async () => {
    const c = await deuxActivites("base-s4@relvo.test");
    await createSubject(c.db, {
      title: "Séance du jeudi",
      activityId: c.coaching.id,
    });
    await prisma.folder.delete({ where: { id: c.clients.id } });

    await expect(
      prisma.activity.delete({ where: { id: c.coaching.id } }),
    ).rejects.toThrow();
  });
});

describe("ranger un sujet", () => {
  it("dans un dossier d'une autre activité : il change d'activité avec lui", async () => {
    const c = await deuxActivites("ranger-s1@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Commande de tabliers",
      folderId: c.fournisseurs.id,
    });

    await updateSubject(c.db, sujet.id, { folderId: c.clients.id });

    expect(await rangement(sujet.id)).toEqual({
      activityId: c.coaching.id,
      folderId: c.clients.id,
    });
    expect(await journalDuSujet(sujet.id)).toEqual([
      "Activité modifiée : Le Comptoir des Arènes → Coaching",
      "Dossier modifié : Fournisseurs → Clients",
    ]);
  });

  it("dans une autre activité : il y arrive sans dossier", async () => {
    const c = await deuxActivites("ranger-s2@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Commande de tabliers",
      folderId: c.fournisseurs.id,
    });

    await updateSubject(c.db, sujet.id, { activityId: c.coaching.id });

    expect(await rangement(sujet.id)).toEqual({
      activityId: c.coaching.id,
      folderId: null,
    });
    expect(await journalDuSujet(sujet.id)).toEqual([
      "Activité modifiée : Le Comptoir des Arènes → Coaching",
      "Dossier modifié : Fournisseurs → Aucun",
    ]);
  });

  it("hors de son dossier : il garde son activité", async () => {
    const c = await deuxActivites("ranger-s3@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Commande de tabliers",
      folderId: c.fournisseurs.id,
    });

    await updateSubject(c.db, sujet.id, { folderId: null });

    expect(await rangement(sujet.id)).toEqual({
      activityId: c.comptoir.id,
      folderId: null,
    });
  });

  it("redire son activité ne touche pas à son dossier", async () => {
    const c = await deuxActivites("ranger-s4@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Commande de tabliers",
      folderId: c.fournisseurs.id,
    });

    await updateSubject(c.db, sujet.id, { activityId: c.comptoir.id });

    expect((await rangement(sujet.id)).folderId).toBe(c.fournisseurs.id);
    expect(await journalDuSujet(sujet.id)).toEqual([]);
  });

  it("refuse un dossier et une activité qui ne vont pas ensemble", async () => {
    const c = await deuxActivites("ranger-s5@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Commande de tabliers",
      folderId: c.fournisseurs.id,
    });

    await expect(
      updateSubject(c.db, sujet.id, {
        folderId: c.clients.id,
        activityId: c.comptoir.id,
      }),
    ).rejects.toThrow(/autre activité/);
    expect((await rangement(sujet.id)).folderId).toBe(c.fournisseurs.id);
  });
});

describe("ce qui arrive au dossier arrive à ses sujets", () => {
  it("un dossier qui change d'activité emmène ses sujets", async () => {
    const c = await deuxActivites("suivre-s1@relvo.test");
    const dedans = await createSubject(c.db, {
      title: "Commande de tabliers",
      folderId: c.fournisseurs.id,
    });
    const aCote = await createSubject(c.db, {
      title: "Devis de la terrasse",
      activityId: c.comptoir.id,
    });

    await moveFolderToActivity(c.db, c.fournisseurs.id, c.coaching.id);

    expect(await rangement(dedans.id)).toEqual({
      activityId: c.coaching.id,
      folderId: c.fournisseurs.id,
    });
    expect((await rangement(aCote.id)).activityId).toBe(c.comptoir.id);
    const [entree] = await prisma.eventLog.findMany({
      where: { accountId: c.account.id, eventType: "folder_moved" },
      select: { metadata: true },
    });
    expect(entree?.metadata).toMatchObject({ sujets: 1 });
  });

  it("un dossier supprimé laisse ses sujets sans dossier, dans leur activité", async () => {
    const c = await deuxActivites("suivre-s2@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Commande de tabliers",
      folderId: c.fournisseurs.id,
    });

    await deleteFolderInActivity(c.db, c.fournisseurs.id);

    expect(await rangement(sujet.id)).toEqual({
      activityId: c.comptoir.id,
      folderId: null,
    });
  });
});

describe("l'arbre des activités", () => {
  it("compte les sujets en cours de chaque dossier, et ceux sans dossier", async () => {
    const c = await deuxActivites("arbre-s1@relvo.test");
    await createSubject(c.db, {
      title: "Commande de tabliers",
      folderId: c.fournisseurs.id,
    });
    const ferme = await createSubject(c.db, {
      title: "Livraison de la farine",
      folderId: c.fournisseurs.id,
    });
    await updateSubjectStatus(c.db, ferme.id, "closed");
    await createSubject(c.db, {
      title: "Devis de la terrasse",
      activityId: c.comptoir.id,
    });
    await createSubject(c.db, {
      title: "Contrôle d'hygiène",
      activityId: c.comptoir.id,
    });

    const arbre = await listActivityTree(c.db);

    expect(
      arbre.map((a) => ({
        nom: a.name,
        dossiers: a.dossiers.map((d) => [d.name, d.enCours]),
        sansDossier: a.sansDossier.enCours,
      })),
    ).toEqual([
      {
        nom: "Le Comptoir des Arènes",
        dossiers: [["Fournisseurs", 1]],
        sansDossier: 2,
      },
      { nom: "Coaching", dossiers: [["Clients", 0]], sansDossier: 0 },
    ]);
  });
});

describe("annuler une fusion", () => {
  it("rend au sujet absorbé son activité et son dossier", async () => {
    const c = await deuxActivites("fusion-s1@relvo.test");
    const ancien = await createSubject(c.db, {
      title: "Commande de tabliers",
      folderId: c.fournisseurs.id,
    });
    const recent = await createSubject(c.db, {
      title: "Tabliers brodés",
      folderId: c.clients.id,
    });
    const r = await fusionnerSujets(c.db, {
      subjectId: ancien.id,
      autreId: recent.id,
    });
    expect(r.absorbe.id).toBe(recent.id);

    await annulerFusion(c.db, r.eventId);

    expect(await rangement(recent.id)).toEqual({
      activityId: c.coaching.id,
      folderId: c.clients.id,
    });
  });

  it("le rend sans dossier quand son dossier a changé d'activité entre-temps", async () => {
    const c = await deuxActivites("fusion-s2@relvo.test");
    const ancien = await createSubject(c.db, {
      title: "Commande de tabliers",
      folderId: c.fournisseurs.id,
    });
    const recent = await createSubject(c.db, {
      title: "Tabliers brodés",
      folderId: c.clients.id,
    });
    const r = await fusionnerSujets(c.db, {
      subjectId: ancien.id,
      autreId: recent.id,
    });
    await moveFolderToActivity(c.db, c.clients.id, c.comptoir.id);

    await annulerFusion(c.db, r.eventId);

    expect(await rangement(recent.id)).toEqual({
      activityId: c.coaching.id,
      folderId: null,
    });
  });
});
