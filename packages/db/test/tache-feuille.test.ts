import { describe, expect, it } from "vitest";
import {
  completeTask,
  createActivity,
  createContact,
  createFolderInActivity,
  createSubject,
  createTask,
  enrichTasks,
  joursDeTaches,
  prisma,
  tenantDb,
} from "../src/index";

// CE QUE LE DOMAINE DONNE À LA FEUILLE D'UNE TÂCHE (M38.3) : où elle se range,
// en clair ; par qui et par où elle est arrivée ; et, pour son calendrier, les
// jours qui portent déjà une tâche.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  const db = tenantDb(account.id);
  const comptoir = await createActivity(db, {
    name: "Le Comptoir",
    color: "teal",
  });
  return { account, db, comptoir };
}

describe("où une tâche se range", () => {
  it("dit l'activité et le dossier de son sujet ; sans dossier, l'activité ; sans sujet, la sienne", async () => {
    const c = await decor("tache-feuille-a1@relvo.test");
    const clients = await createFolderInActivity(c.db, {
      activityId: c.comptoir.id,
      name: "Clients",
    });
    const range = await createSubject(c.db, {
      title: "Mariage Lefèvre",
      folderId: clients.id,
    });
    const sansDossier = await createSubject(c.db, {
      title: "Fournisseur de pain",
      activityId: c.comptoir.id,
    });
    const taches = [
      await createTask(c.db, {
        subjectId: range.id,
        title: "Envoyer le devis",
      }),
      await createTask(c.db, {
        subjectId: sansDossier.id,
        title: "Rendez-vous fournisseur",
      }),
      await createTask(c.db, {
        activityId: c.comptoir.id,
        title: "Rappeler le comptable",
      }),
    ];

    const lignes = await enrichTasks(c.db, taches);

    expect(lignes.map((l) => l.rangement)).toEqual([
      "Le Comptoir › Clients",
      "Le Comptoir",
      "Le Comptoir",
    ]);
  });
});

describe("par qui et par où une tâche est arrivée", () => {
  it("nomme la personne de la conversation de son message, et sa boîte : « WhatsApp », ou son adresse", async () => {
    const c = await decor("tache-feuille-b1@relvo.test");
    const karim = await createContact(c.db, {
      firstName: "Karim",
      lastName: "Benali",
    });
    const canal = (type: "whatsapp" | "email", identifier: string) =>
      prisma.channel.create({
        data: { accountId: c.account.id, name: identifier, type, identifier },
      });
    const whatsapp = await canal("whatsapp", "33600000000");
    const rh = await canal("email", "rh@lecomptoir.example");
    const filWhatsapp = await prisma.conversation.create({
      data: {
        accountId: c.account.id,
        channelId: whatsapp.id,
        type: "whatsapp_direct",
        key: "wa-direct:karim",
        title: "+33 6 12 34 56 78",
        contactId: karim.id,
      },
    });
    const filEmail = await prisma.conversation.create({
      data: {
        accountId: c.account.id,
        channelId: rh.id,
        type: "email_subject",
        key: "email:stage",
        title: "Demande de stage",
      },
    });
    const message = (conversationId: string, channelId: string) =>
      prisma.message.create({
        data: {
          accountId: c.account.id,
          conversationId,
          channelId,
          direction: "incoming",
        },
      });
    const sujet = await createSubject(c.db, {
      title: "Fournisseur de pain",
      activityId: c.comptoir.id,
    });
    await prisma.task.createMany({
      data: [
        {
          // Née d'un message, rangée dans un sujet : elle n'a pas de
          // conversation à elle, celle de son message la dit.
          accountId: c.account.id,
          activityId: c.comptoir.id,
          subjectId: sujet.id,
          messageId: (await message(filWhatsapp.id, whatsapp.id)).id,
          title: "A — Rendez-vous fournisseur",
          sourceActor: "ai",
        },
        {
          accountId: c.account.id,
          activityId: c.comptoir.id,
          conversationId: filEmail.id,
          messageId: (await message(filEmail.id, rh.id)).id,
          title: "B — Répondre à Chloé",
          sourceActor: "ai",
        },
        {
          accountId: c.account.id,
          activityId: c.comptoir.id,
          title: "C — Rappeler le comptable",
          sourceActor: "user",
        },
      ],
    });
    const taches = await c.db.task.findMany({ orderBy: { title: "asc" } });

    const lignes = await enrichTasks(c.db, taches);

    expect(lignes.map((l) => [l.expediteur, l.boite])).toEqual([
      ["Karim Benali", "WhatsApp"],
      ["Demande de stage", "rh@lecomptoir.example"],
      [null, null],
    ]);
  });
});

describe("les jours qui portent une tâche", () => {
  // Mardi 15 décembre 2026, à midi.
  const now = new Date("2026-12-15T11:00:00.000Z");
  const jour = (j: string) => new Date(`${j}T00:00:00.000Z`);

  it("ne compte que les tâches ouvertes de l'intervalle — en retard avant aujourd'hui, prévues ensuite", async () => {
    const c = await decor("tache-feuille-c1@relvo.test");
    const poser = (title: string, j: string) =>
      createTask(c.db, {
        activityId: c.comptoir.id,
        title,
        startDate: jour(j),
      });
    await poser("Passée", "2026-12-09");
    await poser("Passée, la même journée", "2026-12-09");
    await poser("Aujourd'hui", "2026-12-15");
    await poser("À venir", "2026-12-18");
    await poser("Hors du mois affiché", "2027-01-20");
    const faite = await poser("Déjà faite", "2026-12-11");
    await completeTask(c.db, faite.id);
    await createTask(c.db, {
      activityId: c.comptoir.id,
      title: "Sans date",
    });

    const jours = await joursDeTaches(c.db, {
      du: "2026-11-30",
      au: "2027-01-03",
      now,
    });

    expect(jours).toEqual({
      "2026-12-09": "retard",
      "2026-12-15": "prevu",
      "2026-12-18": "prevu",
    });
  });
});
