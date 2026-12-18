import { describe, expect, it } from "vitest";
import {
  cheminDuRangement,
  createActivity,
  createFolderInActivity,
  createNote,
  createSubject,
  defaireGeste,
  getEchangeProjection,
  listActivities,
  listActivityTree,
  moveFolderToActivity,
  prisma,
  reorderActivities,
  resoudreRangement,
  searchKnowledge,
  searchSubjects,
  tenantDb,
  updateSubject,
  type ArbreDActivites,
} from "../src/index";

// L'ÉCHANGE PARLE ET AGIT EN « ACTIVITÉ › DOSSIER » (M36.10). Ce que ses
// outils demandent au domaine dans un compte passé aux activités : résoudre
// ce que le dirigeant dit d'un rangement, lire par activité, décrire le
// compte par ses activités, et défaire chaque geste.

const a = new Date().toISOString();

const arbre: ArbreDActivites = [
  {
    id: "a1",
    name: "Le Comptoir des Arènes",
    dossiers: [
      { id: "d1", name: "Fournisseurs" },
      { id: "d2", name: "Équipe" },
    ],
  },
  {
    id: "a2",
    name: "Coaching",
    dossiers: [{ id: "d3", name: "Fournisseurs" }],
  },
];

describe("resoudreRangement — ce que le dirigeant dit d'un rangement", () => {
  const dit = (texte: string) => {
    const r = resoudreRangement(arbre, texte);
    return r.rangement
      ? cheminDuRangement(r.rangement)
      : r.candidats.map(cheminDuRangement);
  };

  it("le nom d'une activité désigne l'activité, sans dossier — casse et accents ne comptent pas", () => {
    expect(dit("coaching")).toBe("Coaching");
    expect(dit("Le comptoir des arenes")).toBe("Le Comptoir des Arènes");
    // Un bout du nom suffit s'il ne désigne qu'un rangement.
    expect(dit("Comptoir")).toBe("Le Comptoir des Arènes");
  });

  it("« Activité › Dossier » désigne le dossier, quel que soit le séparateur", () => {
    expect(dit("Coaching › Fournisseurs")).toBe("Coaching › Fournisseurs");
    expect(dit("coaching / fournisseurs")).toBe("Coaching › Fournisseurs");
    expect(dit("Comptoir > Équipe")).toBe("Le Comptoir des Arènes › Équipe");
  });

  it("un nom de dossier seul le désigne s'il est seul à le porter", () => {
    expect(dit("equipe")).toBe("Le Comptoir des Arènes › Équipe");
  });

  it("un nom que plusieurs rangements portent n'est jamais tranché : ils reviennent en candidats", () => {
    expect(dit("Fournisseurs")).toEqual([
      "Le Comptoir des Arènes › Fournisseurs",
      "Coaching › Fournisseurs",
    ]);
  });

  it("ce qui ne désigne rien ne désigne rien", () => {
    expect(resoudreRangement(arbre, "Juridique")).toEqual({
      rangement: null,
      candidats: [],
    });
    expect(resoudreRangement(arbre, "  ")).toEqual({
      rangement: null,
      candidats: [],
    });
    expect(dit("Coaching › Juridique")).toEqual([]);
  });
});

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  const db = tenantDb(account.id);
  const comptoir = await createActivity(db, {
    name: "Le Comptoir des Arènes",
    color: "teal",
    metier: "restaurant",
  });
  const coaching = await createActivity(db, {
    name: "Coaching",
    color: "pink",
  });
  const fournisseurs = await createFolderInActivity(db, {
    activityId: comptoir.id,
    name: "Fournisseurs",
  });
  return { account, db, comptoir, coaching, fournisseurs };
}

describe("lire par activité", () => {
  it("les sujets d'une activité, rangés ou non ; ceux d'un dossier", async () => {
    const c = await decor("ech-act-a1@relvo.test");
    const range = await createSubject(c.db, {
      title: "Commande de bar",
      folderId: c.fournisseurs.id,
    });
    const sansDossier = await createSubject(c.db, {
      title: "Terrasse d'été",
      activityId: c.comptoir.id,
    });
    await createSubject(c.db, {
      title: "Séance d'essai",
      activityId: c.coaching.id,
    });

    const duComptoir = await searchSubjects(c.db, {
      activityId: c.comptoir.id,
    });
    expect(duComptoir.map((s) => s.id).sort()).toEqual(
      [range.id, sansDossier.id].sort(),
    );
    const duDossier = await searchSubjects(c.db, {
      folderId: c.fournisseurs.id,
    });
    expect(duDossier.map((s) => s.id)).toEqual([range.id]);
  });

  it("les instructions d'une activité se cherchent, et pas celles d'une autre", async () => {
    const c = await decor("ech-act-a2@relvo.test");
    const regle = await createNote(c.db, {
      activityId: c.comptoir.id,
      name: "Marée",
      content: "La marée se commande le mardi.",
    });
    await createNote(c.db, {
      activityId: c.coaching.id,
      name: "Tarifs",
      content: "Une séance se paie d'avance.",
    });

    expect(await searchKnowledge(c.db, { activityId: c.comptoir.id })).toEqual([
      {
        id: regle.id,
        genre: "instruction",
        titre: "Marée",
        domaine: "Le Comptoir des Arènes",
        folderId: null,
        activityId: c.comptoir.id,
        active: true,
        contenu: "La marée se commande le mardi.",
        etiquette: null,
      },
    ]);
    // Sans critère : celles de toutes les activités.
    expect(
      (await searchKnowledge(c.db, { recherche: "séance" })).map(
        (k) => k.domaine,
      ),
    ).toEqual(["Coaching"]);
  });

  it("une instruction qui vaut partout se cherche aussi, et dit où elle vaut", async () => {
    const c = await decor("ech-act-a2b@relvo.test");
    const partout = await createNote(c.db, {
      name: "Signature",
      content: "Signer de mon prénom.",
    });

    expect(await searchKnowledge(c.db, { recherche: "prénom" })).toEqual([
      {
        id: partout.id,
        genre: "instruction",
        titre: "Signature",
        domaine: "Partout",
        folderId: null,
        activityId: null,
        active: true,
        contenu: "Signer de mon prénom.",
        etiquette: null,
      },
    ]);
    // Dans une activité dite, seules les siennes.
    expect(await searchKnowledge(c.db, { activityId: c.comptoir.id })).toEqual(
      [],
    );
  });

  it("le compte se décrit par ses activités, dans leur ordre, avec leurs dossiers", async () => {
    const c = await decor("ech-act-a3@relvo.test");
    await createFolderInActivity(c.db, {
      activityId: c.comptoir.id,
      name: "Équipe",
    });

    const { compte } = await getEchangeProjection(c.db, {
      accountId: c.account.id,
    });

    expect(compte.activites).toEqual([
      {
        nom: "Le Comptoir des Arènes",
        metier: "restaurant",
        dossiers: ["Équipe", "Fournisseurs"],
      },
      { nom: "Coaching", metier: null, dossiers: [] },
    ]);
    expect(compte.domaines.map((d) => d.nom)).toEqual([
      "Le Comptoir des Arènes › Équipe",
      "Le Comptoir des Arènes › Fournisseurs",
    ]);
  });

  it("un compte sans activité se décrit comme avant, par ses dossiers", async () => {
    const account = await prisma.account.create({
      data: {
        email: "ech-act-a4@relvo.test",
        firstName: "Awa",
        lastName: "Diallo",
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

    const { compte } = await getEchangeProjection(tenantDb(account.id), {
      accountId: account.id,
    });

    expect(compte.activites).toBeUndefined();
    expect(compte.domaines).toEqual([]);
  });
});

describe("défaire un geste de l'échange sur les activités", () => {
  it("un sujet changé d'activité retrouve la sienne, et son dossier", async () => {
    const c = await decor("ech-act-b1@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Commande de bar",
      folderId: c.fournisseurs.id,
    });
    await updateSubject(c.db, sujet.id, {
      activityId: c.coaching.id,
      folderId: null,
    });

    await defaireGeste(c.db, {
      type: "affaire-rangee",
      id: sujet.id,
      precedent: c.fournisseurs.id,
      activite: c.comptoir.id,
      a,
    });

    expect(
      await c.db.subject.findFirst({ where: { id: sujet.id } }),
    ).toMatchObject({
      activityId: c.comptoir.id,
      folderId: c.fournisseurs.id,
    });
  });

  it("un sujet qui n'avait pas de dossier retrouve son activité, sans dossier", async () => {
    const c = await decor("ech-act-b2@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Séance d'essai",
      activityId: c.coaching.id,
    });
    await updateSubject(c.db, sujet.id, { folderId: c.fournisseurs.id });

    await defaireGeste(c.db, {
      type: "affaire-rangee",
      id: sujet.id,
      precedent: null,
      activite: c.coaching.id,
      a,
    });

    expect(
      await c.db.subject.findFirst({ where: { id: sujet.id } }),
    ).toMatchObject({ activityId: c.coaching.id, folderId: null });
  });

  it("un dossier changé d'activité y retourne ; un dossier créé se retire", async () => {
    const c = await decor("ech-act-b3@relvo.test");
    await moveFolderToActivity(c.db, c.fournisseurs.id, c.coaching.id);

    await defaireGeste(c.db, {
      type: "dossier-change-d-activite",
      id: c.fournisseurs.id,
      precedent: c.comptoir.id,
      a,
    });
    expect(
      (await c.db.folder.findFirst({ where: { id: c.fournisseurs.id } }))
        ?.activityId,
    ).toBe(c.comptoir.id);

    expect(
      await defaireGeste(c.db, { type: "dossier", id: c.fournisseurs.id, a }),
    ).toEqual({ fait: "Dossier retiré." });
    expect(await c.db.folder.count()).toBe(0);
  });

  it("une activité créée se retire ; un ordre changé revient", async () => {
    const c = await decor("ech-act-b4@relvo.test");
    const neuve = await createActivity(c.db, { name: "Gîte", color: "blue" });
    const ordre = (await listActivities(c.db)).map((x) => x.id);
    await reorderActivities(c.db, [neuve.id, c.comptoir.id, c.coaching.id]);

    await defaireGeste(c.db, { type: "activites-ordre", precedent: ordre, a });
    expect((await listActivities(c.db)).map((x) => x.id)).toEqual(ordre);

    await defaireGeste(c.db, { type: "activite", id: neuve.id, a });
    expect((await listActivityTree(c.db)).map((x) => x.name)).toEqual([
      "Le Comptoir des Arènes",
      "Coaching",
    ]);
  });

  it("une instruction d'activité supprimée se recrée sur son activité", async () => {
    const c = await decor("ech-act-b5@relvo.test");

    await defaireGeste(c.db, {
      type: "note-supprimee",
      precedent: {
        activityId: c.comptoir.id,
        name: "Marée",
        content: "La marée se commande le mardi.",
      },
      a,
    });

    expect(
      await c.db.knowledgeDocument.findFirst({ where: { name: "Marée" } }),
    ).toMatchObject({ activityId: c.comptoir.id, folderId: null });
  });
});
