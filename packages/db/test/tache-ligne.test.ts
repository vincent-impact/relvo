import { describe, expect, it } from "vitest";
import {
  createActivity,
  createContact,
  createFolderInActivity,
  createSubject,
  createTask,
  enrichTasks,
  prisma,
  tenantDb,
} from "../src/index";

// CE QUE LE DOMAINE DONNE À LA LIGNE D'UNE TÂCHE (M38.1) : le badge de son
// sujet — l'icône du dossier où il est rangé — et, sans sujet, la personne
// de sa conversation.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  const db = tenantDb(account.id);
  const comptoir = await createActivity(db, {
    name: "Le Comptoir des Arènes",
    color: "teal",
  });
  const canal = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "WhatsApp",
      type: "whatsapp",
      identifier: "33600000000",
    },
  });
  return { account, db, comptoir, canal };
}

describe("le badge du sujet", () => {
  it("porte l'icône du dossier où le sujet est rangé ; un sujet sans dossier n'en a pas", async () => {
    const c = await decor("tache-ligne-a1@relvo.test");
    const dossier = await createFolderInActivity(c.db, {
      activityId: c.comptoir.id,
      name: "Traiteur",
      icon: "users",
    });
    const range = await createSubject(c.db, {
      title: "Mariage Lefèvre",
      folderId: dossier.id,
    });
    const sansDossier = await createSubject(c.db, {
      title: "Demande de stage",
      activityId: c.comptoir.id,
    });
    const taches = [
      await createTask(c.db, {
        subjectId: range.id,
        title: "Envoyer le devis traiteur",
      }),
      await createTask(c.db, {
        subjectId: sansDossier.id,
        title: "Répondre à Chloé",
      }),
    ];

    const lignes = await enrichTasks(c.db, taches);

    expect(
      lignes.map((l) => ({
        sujet: l.subjectTitle,
        couleur: l.folderColor,
        icone: l.folderIcon,
        range: l.inFolder,
      })),
    ).toEqual([
      {
        sujet: "Mariage Lefèvre",
        couleur: "activite:teal",
        icone: "users",
        range: true,
      },
      {
        sujet: "Demande de stage",
        couleur: "activite:teal",
        icone: null,
        range: false,
      },
    ]);
  });
});

describe("une tâche sans sujet", () => {
  it("nomme la personne de sa conversation : sa fiche, sinon le nom de la conversation", async () => {
    const c = await decor("tache-ligne-b1@relvo.test");
    const karim = await createContact(c.db, {
      firstName: "Karim",
      lastName: "Benali",
    });
    const conversation = (titre: string, contactId: string | null) =>
      prisma.conversation.create({
        data: {
          accountId: c.account.id,
          channelId: c.canal.id,
          type: "whatsapp_direct",
          key: `wa-direct:${titre}`,
          title: titre,
          contactId,
        },
      });
    const avecFiche = await conversation("+33 6 12 34 56 78", karim.id);
    const sansFiche = await conversation("Olivier", null);
    await prisma.task.createMany({
      data: [
        {
          accountId: c.account.id,
          activityId: c.comptoir.id,
          conversationId: avecFiche.id,
          title: "Envoyer le RIB",
          sourceActor: "ai",
        },
        {
          accountId: c.account.id,
          activityId: c.comptoir.id,
          conversationId: sansFiche.id,
          title: "Goûter la sauce curry",
          sourceActor: "ai",
        },
        {
          accountId: c.account.id,
          activityId: c.comptoir.id,
          title: "Rappeler le comptable",
          sourceActor: "user",
        },
      ],
    });
    const taches = await c.db.task.findMany({ orderBy: { title: "asc" } });

    const lignes = await enrichTasks(c.db, taches);

    expect(lignes.map((l) => [l.task.title, l.contactName])).toEqual([
      ["Envoyer le RIB", "Karim Benali"],
      ["Goûter la sauce curry", "Olivier"],
      ["Rappeler le comptable", null],
    ]);
  });
});
