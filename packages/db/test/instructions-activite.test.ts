import { describe, expect, it } from "vitest";
import {
  createActivity,
  createFolder,
  createFolderInActivity,
  createNote,
  createSubject,
  deleteNote,
  listActivityInstructions,
  loadSubjectSheet,
  prisma,
  setNoteActive,
  tenantDb,
  updateNote,
} from "../src/index";

// LES INSTRUCTIONS SUR L'ACTIVITÉ (M36.8). Une instruction est portée par une
// activité ; celles qui valent partout restent sur « Général ». Relvo lit
// celles de l'activité concernée et celles qui valent partout — jamais celles
// d'une autre activité.

async function decor(email: string) {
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
  const db = tenantDb(account.id);
  const comptoir = await createActivity(db, {
    name: "Le Comptoir des Arènes",
    color: "teal",
  });
  const coaching = await createActivity(db, {
    name: "Coaching",
    color: "pink",
  });
  return { account, general, db, comptoir, coaching };
}

describe("écrire une instruction sur une activité", () => {
  it("la pose sur l'activité, hors de tout dossier, et le journal le dit", async () => {
    const c = await decor("instr-a1@relvo.test");

    const note = await createNote(c.db, {
      activityId: c.comptoir.id,
      name: "Fournisseurs",
      content: "Payer à trente jours.",
    });

    expect(note).toMatchObject({
      activityId: c.comptoir.id,
      folderId: null,
      kind: "note",
    });
    const [entree] = await prisma.eventLog.findMany({
      where: { accountId: c.account.id, eventType: "knowledge_created" },
      select: { title: true },
    });
    expect(entree?.title).toBe("Instruction « Fournisseurs » créée");
  });

  it("refuse une instruction sans domicile, ou avec deux", async () => {
    const c = await decor("instr-a2@relvo.test");

    await expect(
      createNote(c.db, { name: "Fournisseurs", content: "Trente jours." }),
    ).rejects.toThrow(/dossier ou dans une activité/);
    await expect(
      createNote(c.db, {
        folderId: c.general.id,
        activityId: c.comptoir.id,
        name: "Fournisseurs",
      }),
    ).rejects.toThrow(/dossier ou dans une activité/);
  });

  it("refuse l'activité d'un autre compte", async () => {
    const c = await decor("instr-a3@relvo.test");
    const autre = await decor("instr-a3-autre@relvo.test");

    await expect(
      createNote(c.db, { activityId: autre.comptoir.id, name: "Fournisseurs" }),
    ).rejects.toThrow(/Activité/);
  });

  it("se modifie, se désactive et se supprime comme toute instruction", async () => {
    const c = await decor("instr-a4@relvo.test");
    const note = await createNote(c.db, {
      activityId: c.comptoir.id,
      name: "Fournisseurs",
      content: "Payer à trente jours.",
    });
    await createNote(c.db, {
      activityId: c.comptoir.id,
      name: "Avis clients",
      content: "Répondre dans la journée.",
    });

    await updateNote(c.db, note.id, {
      content: "Payer à quarante-cinq jours.",
    });
    await setNoteActive(c.db, note.id, false);

    expect(
      (await listActivityInstructions(c.db, c.comptoir.id)).map((i) => [
        i.name,
        i.content,
        i.active,
      ]),
    ).toEqual([
      ["Avis clients", "Répondre dans la journée.", true],
      ["Fournisseurs", "Payer à quarante-cinq jours.", false],
    ]);
    expect(await listActivityInstructions(c.db, c.coaching.id)).toEqual([]);

    await deleteNote(c.db, note.id);
    expect(await listActivityInstructions(c.db, c.comptoir.id)).toHaveLength(1);
  });
});

describe("ce que la base refuse", () => {
  const ligne = (accountId: string) => ({
    accountId,
    kind: "note" as const,
    name: "Fournisseurs",
    createdByActor: "user" as const,
  });

  it("une instruction sans domicile, ou dans un dossier ET une activité", async () => {
    const c = await decor("instr-b1@relvo.test");

    await expect(
      prisma.knowledgeDocument.create({ data: ligne(c.account.id) }),
    ).rejects.toThrow(/knowledge_documents_un_domicile/);
    await expect(
      prisma.knowledgeDocument.create({
        data: {
          ...ligne(c.account.id),
          folderId: c.general.id,
          activityId: c.comptoir.id,
        },
      }),
    ).rejects.toThrow(/knowledge_documents_un_domicile/);
  });

  it("une connaissance déposée sur une activité", async () => {
    const c = await decor("instr-b2@relvo.test");

    await expect(
      prisma.knowledgeDocument.create({
        data: {
          ...ligne(c.account.id),
          kind: "file",
          activityId: c.comptoir.id,
        },
      }),
    ).rejects.toThrow(/knowledge_documents_instruction_d_activite/);
  });

  it("supprimer une activité qui porte des instructions", async () => {
    const c = await decor("instr-b3@relvo.test");
    await createNote(c.db, { activityId: c.coaching.id, name: "Séances" });

    await expect(
      prisma.activity.delete({ where: { id: c.coaching.id } }),
    ).rejects.toThrow();
  });
});

describe("ce que Relvo lit pour un sujet", () => {
  async function avecInstructions(email: string) {
    const c = await decor(email);
    await createNote(c.db, {
      folderId: c.general.id,
      name: "Ton",
      content: "Toujours vouvoyer.",
    });
    await createNote(c.db, {
      activityId: c.comptoir.id,
      name: "Fournisseurs",
      content: "Payer à trente jours.",
    });
    await createNote(c.db, {
      activityId: c.coaching.id,
      name: "Séances",
      content: "Annulation gratuite jusqu'à la veille.",
    });
    return c;
  }

  it("les instructions de son activité et celles qui valent partout — jamais celles d'une autre", async () => {
    const c = await avecInstructions("instr-c1@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Livraison de la farine",
      activityId: c.comptoir.id,
    });

    const fiche = await loadSubjectSheet(c.db, sujet.id);

    expect(fiche.domaine).toMatchObject({
      activite: "Le Comptoir des Arènes",
      chemin: ["Le Comptoir des Arènes"],
      instructions: [
        {
          titre: "Fournisseurs",
          contenu: "Payer à trente jours.",
          dossier: "Le Comptoir des Arènes",
        },
      ],
      documents: [],
    });
    expect(fiche.compte.instructionsGenerales).toEqual([
      { titre: "Ton", contenu: "Toujours vouvoyer." },
    ]);
    const tout = JSON.stringify(fiche);
    expect(tout).not.toContain("Séances");
    expect(tout).not.toContain("Annulation gratuite");
  });

  it("l'autre activité lit les siennes, et pas celles de la première", async () => {
    const c = await avecInstructions("instr-c2@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Séance du jeudi",
      activityId: c.coaching.id,
    });

    const fiche = await loadSubjectSheet(c.db, sujet.id);

    expect(fiche.domaine?.instructions.map((i) => i.titre)).toEqual([
      "Séances",
    ]);
    expect(JSON.stringify(fiche)).not.toContain("trente jours");
  });

  it("un sujet rangé dans un dossier lit toujours les instructions de son activité", async () => {
    const c = await avecInstructions("instr-c3@relvo.test");
    const dossier = await createFolderInActivity(c.db, {
      activityId: c.comptoir.id,
      name: "Fournisseurs",
    });
    const sujet = await createSubject(c.db, {
      title: "Livraison de la farine",
      folderId: dossier.id,
    });

    const fiche = await loadSubjectSheet(c.db, sujet.id);

    expect(fiche.domaine).toMatchObject({
      activite: "Le Comptoir des Arènes",
      nom: "Fournisseurs",
      chemin: ["Le Comptoir des Arènes", "Fournisseurs"],
    });
    expect(fiche.domaine?.instructions.map((i) => i.titre)).toEqual([
      "Fournisseurs",
    ]);
    expect(fiche.sujet.domaine).toBe("Le Comptoir des Arènes › Fournisseurs");
  });

  it("une instruction désactivée n'est pas lue", async () => {
    const c = await avecInstructions("instr-c4@relvo.test");
    const [instruction] = await listActivityInstructions(c.db, c.comptoir.id);
    await setNoteActive(c.db, instruction!.id, false);
    const sujet = await createSubject(c.db, {
      title: "Livraison de la farine",
      activityId: c.comptoir.id,
    });

    const fiche = await loadSubjectSheet(c.db, sujet.id);

    expect(fiche.domaine?.instructions).toEqual([]);
  });
});

describe("un compte sans activité", () => {
  it("lit toujours la chaîne de ses dossiers", async () => {
    const account = await prisma.account.create({
      data: {
        email: "instr-d1@relvo.test",
        firstName: "Vincent",
        lastName: "Morin",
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
    const db = tenantDb(account.id);
    const clients = await createFolder(db, { name: "Clients" });
    await createNote(db, {
      folderId: clients.id,
      name: "Relances",
      content: "Relancer après sept jours.",
    });
    const sujet = await createSubject(db, {
      title: "Devis de la terrasse",
      folderId: clients.id,
    });

    const fiche = await loadSubjectSheet(db, sujet.id);

    expect(fiche.domaine?.activite).toBeUndefined();
    expect(fiche.domaine?.instructions).toEqual([
      {
        titre: "Relances",
        contenu: "Relancer après sept jours.",
        dossier: "Clients",
      },
    ]);
  });
});
