import { describe, expect, it } from "vitest";
import {
  activitesDeLaBoite,
  contenuDeLActivite,
  createActivity,
  createChannel,
  createFolderInActivity,
  createNote,
  createSubject,
  createTask,
  ingestInboundEmail,
  attacherMessages,
  createContact,
  setContactActivities,
  supprimerLActivite,
  verserLActivite,
  listActivities,
  listActivityInstructions,
  listActivityTree,
  listChannelsWithoutActivity,
  prisma,
  setChannelActivities,
  tenantDb,
} from "../src/index";

// SUPPRIMER UNE ACTIVITÉ EFFACE TOUT CE QU'ELLE PORTE (`supprimerLActivite`) :
// ses dossiers, ses sujets, leurs tâches, ses instructions, les conversations
// qui lui tiennent, ses contacts, et les messageries qui ne servent qu'elle.
// Ce qu'une autre activité partage lui reste. La dernière se supprime.
//
// VERSER une activité dans une autre (`verserLActivite`) n'efface rien : le
// geste qui annule une activité que Relvo vient de créer. Ses règles sont
// tenues plus bas, sous « verser une activité ».

async function decor(email: string) {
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
  const db = tenantDb(account.id);
  const comptoir = await createActivity(db, {
    name: "Le Comptoir des Arènes",
    color: "teal",
  });
  const coaching = await createActivity(db, {
    name: "Coaching",
    color: "pink",
  });
  const personnel = await createActivity(db, {
    name: "Personnel",
    color: "blue",
  });
  return { account, db, comptoir, coaching, personnel };
}

/** Le Coaching, garni : deux dossiers, trois sujets, des tâches, une instruction, une boîte. */
async function coachingGarni(email: string) {
  const c = await decor(email);
  const clients = await createFolderInActivity(c.db, {
    activityId: c.coaching.id,
    name: "Clients",
  });
  const salles = await createFolderInActivity(c.db, {
    activityId: c.coaching.id,
    name: "Salles",
  });
  const range = await createSubject(c.db, {
    title: "Séance du jeudi",
    folderId: clients.id,
  });
  const autreRange = await createSubject(c.db, {
    title: "Location de la salle",
    folderId: salles.id,
  });
  const sansDossier = await createSubject(c.db, {
    title: "Assurance du cabinet",
    activityId: c.coaching.id,
  });
  const tacheDuSujet = await createTask(c.db, {
    subjectId: range.id,
    title: "Confirmer l'horaire",
  });
  const tacheLibre = await createTask(c.db, {
    title: "Racheter des tapis",
    activityId: c.coaching.id,
  });
  await createNote(c.db, {
    activityId: c.coaching.id,
    name: "Séances",
    content: "Annulation gratuite jusqu'à la veille.",
  });
  const boite = await createChannel(c.db, {
    name: "coach@",
    type: "email",
    identifier: "coach@coaching.test",
  });
  await setChannelActivities(c.db, {
    channelId: boite.id,
    activityIds: [c.coaching.id],
  });
  return {
    ...c,
    clients,
    salles,
    range,
    autreRange,
    sansDossier,
    tacheDuSujet,
    tacheLibre,
    boite,
  };
}

/** Un e-mail reçu dans une boîte, et sa conversation. */
async function mail(
  db: ReturnType<typeof tenantDb>,
  channelId: string,
  id: string,
  from: string,
) {
  const { message } = await ingestInboundEmail(db, {
    channelId,
    externalId: id,
    senderRaw: from,
    subjectLine: `Objet ${id}`,
    content: `Contenu de ${id}`,
    receivedAt: new Date(Date.now() - 86_400_000),
  });
  return message;
}

describe("ce que la suppression efface se compte avant", () => {
  it("dossiers, sujets, tâches, instructions, conversations, contacts — et les messageries qui ne servent qu'elle", async () => {
    const c = await coachingGarni("suppr-a1@relvo.test");
    await mail(c.db, c.boite.id, "m1", "client@exemple.fr");

    expect(await contenuDeLActivite(c.db, c.coaching.id)).toEqual({
      dossiers: 2,
      sujets: 3,
      taches: 2,
      instructions: 1,
      conversations: 1,
      contacts: 0,
      messageries: ["coach@coaching.test"],
    });
    expect(await contenuDeLActivite(c.db, c.personnel.id)).toEqual({
      dossiers: 0,
      sujets: 0,
      taches: 0,
      instructions: 0,
      conversations: 0,
      contacts: 0,
      messageries: [],
    });
  });
});

describe("supprimer une activité efface tout ce qu'elle porte", () => {
  it("ses dossiers, ses sujets, leurs tâches, ses instructions — et la messagerie qui ne sert qu'elle, avec toutes ses conversations", async () => {
    const c = await coachingGarni("suppr-e1@relvo.test");
    const libre = await mail(c.db, c.boite.id, "m1", "inconnu@exemple.fr");
    const autreSujet = await createSubject(c.db, {
      title: "Devis de la terrasse",
      activityId: c.comptoir.id,
    });

    const bilan = await supprimerLActivite(c.db, c.coaching.id);

    expect(bilan).toMatchObject({
      nom: "Coaching",
      dossiers: 2,
      sujets: 3,
      instructions: 1,
      conversations: 1,
      contacts: 0,
      messageries: ["coach@coaching.test"],
    });
    // La messagerie retirée est rendue, pour être déconnectée chez son fournisseur.
    expect(bilan.retirees.map((r) => r.id)).toEqual([c.boite.id]);
    expect(await c.db.channel.count({ where: { id: c.boite.id } })).toBe(0);
    // Même une conversation sans sujet : elle était dans SA boîte.
    expect(await c.db.message.count({ where: { id: libre.id } })).toBe(0);
    expect(
      await c.db.subject.count({ where: { activityId: c.coaching.id } }),
    ).toBe(0);
    expect(
      await c.db.subject.count({
        where: { id: { in: [c.range.id, c.autreRange.id, c.sansDossier.id] } },
      }),
    ).toBe(0);
    expect(
      await c.db.task.count({
        where: { id: { in: [c.tacheDuSujet.id, c.tacheLibre.id] } },
      }),
    ).toBe(0);
    expect(
      await c.db.folder.count({ where: { activityId: c.coaching.id } }),
    ).toBe(0);
    expect(await listActivityInstructions(c.db, c.comptoir.id)).toEqual([]);
    // Les autres activités n'ont rien perdu, et leur rang se resserre.
    expect(await c.db.subject.count({ where: { id: autreSujet.id } })).toBe(1);
    expect(
      (await listActivities(c.db)).map((a) => [a.name, a.position]),
    ).toEqual([
      ["Le Comptoir des Arènes", 0],
      ["Personnel", 1],
    ]);
    // Journalisé, avec le compte de ce qui est effacé.
    const evt = await c.db.eventLog.findFirstOrThrow({
      where: { eventType: "activity_deleted" },
    });
    expect(evt.title).toBe(
      "Activité « Coaching » supprimée : tout ce qu'elle portait est effacé",
    );
    expect(evt.metadata).toMatchObject({
      efface: true,
      sujets: 3,
      dossiers: 2,
    });
  });

  it("une messagerie partagée reste reliée : seules les conversations qui ne tiennent qu'à elle partent", async () => {
    const c = await decor("suppr-e2@relvo.test");
    const partagee = await createChannel(c.db, {
      name: "contact@",
      type: "email",
      identifier: "contact@partage.test",
    });
    await setChannelActivities(c.db, {
      channelId: partagee.id,
      activityIds: [c.coaching.id, c.comptoir.id],
    });
    const duCoaching = await mail(c.db, partagee.id, "m1", "eleve@exemple.fr");
    const duComptoir = await mail(
      c.db,
      partagee.id,
      "m2",
      "fournisseur@exemple.fr",
    );
    const desDeux = await mail(c.db, partagee.id, "m3", "banque@exemple.fr");
    const sansSujet = await mail(c.db, partagee.id, "m4", "pub@exemple.fr");
    const seance = await createSubject(c.db, {
      title: "Séance du jeudi",
      activityId: c.coaching.id,
    });
    const livraison = await createSubject(c.db, {
      title: "Livraison",
      activityId: c.comptoir.id,
    });
    await attacherMessages(c.db, {
      conversationId: duCoaching.conversationId,
      messageIds: [duCoaching.id],
      subjectId: seance.id,
    });
    await attacherMessages(c.db, {
      conversationId: duComptoir.conversationId,
      messageIds: [duComptoir.id],
      subjectId: livraison.id,
    });
    // Une conversation qui nourrit un sujet de chaque activité.
    const second = await ingestInboundEmail(c.db, {
      channelId: partagee.id,
      externalId: "m3b",
      senderRaw: "banque@exemple.fr",
      subjectLine: "Objet m3b",
      content: "Suite",
      receivedAt: new Date(),
    });
    expect(second.message.conversationId).toBe(desDeux.conversationId);
    await attacherMessages(c.db, {
      conversationId: desDeux.conversationId,
      messageIds: [desDeux.id],
      subjectId: seance.id,
    });
    await attacherMessages(c.db, {
      conversationId: desDeux.conversationId,
      messageIds: [second.message.id],
      subjectId: livraison.id,
    });

    expect((await contenuDeLActivite(c.db, c.coaching.id)).conversations).toBe(
      1,
    );
    const bilan = await supprimerLActivite(c.db, c.coaching.id);

    expect(bilan.messageries).toEqual([]);
    expect(bilan.retirees).toEqual([]);
    expect(bilan.conversations).toBe(1);
    // La boîte reste, et ne sert plus que l'autre activité.
    expect(
      (await activitesDeLaBoite(c.db, partagee.id)).map((a) => a.name),
    ).toEqual(["Le Comptoir des Arènes"]);
    const reste = async (id: string) =>
      c.db.conversation.count({ where: { id } });
    expect(await reste(duCoaching.conversationId)).toBe(0);
    expect(await reste(duComptoir.conversationId)).toBe(1);
    // Une autre activité s'en nourrit : elle reste, ses messages aussi.
    expect(await reste(desDeux.conversationId)).toBe(1);
    expect(await c.db.message.count({ where: { id: desDeux.id } })).toBe(1);
    // Sans sujet, dans une boîte qui reste : ce n'est pas à elle.
    expect(await reste(sansSujet.conversationId)).toBe(1);
    expect(await c.db.subject.count({ where: { id: livraison.id } })).toBe(1);
  });

  it("un contact qui n'est qu'à elle est supprimé ; celui d'une autre activité aussi lui reste", async () => {
    const c = await decor("suppr-e3@relvo.test");
    const zoe = await createContact(c.db, {
      firstName: "Zoé",
      lastName: "Albert",
    });
    const laurent = await createContact(c.db, {
      firstName: "Laurent",
      lastName: "Petit",
    });
    const sans = await createContact(c.db, {
      firstName: "Sans",
      lastName: "Lien",
    });
    await setContactActivities(c.db, {
      contactId: zoe.id,
      activityIds: [c.coaching.id],
    });
    await setContactActivities(c.db, {
      contactId: laurent.id,
      activityIds: [c.coaching.id, c.comptoir.id],
    });

    expect((await contenuDeLActivite(c.db, c.coaching.id)).contacts).toBe(1);
    const bilan = await supprimerLActivite(c.db, c.coaching.id);

    expect(bilan.contacts).toBe(1);
    expect(await c.db.contact.count({ where: { id: zoe.id } })).toBe(0);
    expect(await c.db.contact.count({ where: { id: laurent.id } })).toBe(1);
    expect(await c.db.contact.count({ where: { id: sans.id } })).toBe(1);
    expect(
      await c.db.contactActivity.findMany({
        where: { contactId: laurent.id },
        select: { activityId: true },
      }),
    ).toEqual([{ activityId: c.comptoir.id }]);
  });

  it("la dernière activité d'un compte se supprime : il revient à aucune", async () => {
    const c = await decor("suppr-e4@relvo.test");
    await supprimerLActivite(c.db, c.comptoir.id);
    await supprimerLActivite(c.db, c.coaching.id);
    const sujet = await createSubject(c.db, { title: "Le dernier" });
    expect(sujet.activityId).toBe(c.personnel.id);

    await supprimerLActivite(c.db, c.personnel.id);

    expect(await listActivities(c.db)).toEqual([]);
    expect(await c.db.subject.count()).toBe(0);
    await expect(supprimerLActivite(c.db, c.personnel.id)).rejects.toThrow(
      /introuvable/i,
    );
  });
});

describe("verser une activité dans une autre", () => {
  it("envoie tout ce qu'elle porte dans l'activité choisie, et n'efface rien", async () => {
    const c = await coachingGarni("suppr-b1@relvo.test");
    const avant = {
      sujets: await prisma.subject.count(),
      taches: await prisma.task.count(),
      dossiers: await prisma.folder.count(),
      instructions: await prisma.knowledgeDocument.count(),
    };

    const bilan = await verserLActivite(c.db, {
      id: c.coaching.id,
      versActivityId: c.personnel.id,
    });

    expect(bilan).toMatchObject({
      dossiers: 2,
      sujets: 3,
      taches: 1,
      instructions: 1,
      boites: 1,
      renommes: [],
    });
    // Rien n'est effacé.
    expect({
      sujets: await prisma.subject.count(),
      taches: await prisma.task.count(),
      dossiers: await prisma.folder.count(),
      instructions: await prisma.knowledgeDocument.count(),
    }).toEqual(avant);
    // Tout est dans Personnel : les sujets rangés gardent leur dossier.
    const sujets = await prisma.subject.findMany({
      orderBy: { title: "asc" },
      select: { title: true, activityId: true, folderId: true },
    });
    expect(sujets).toEqual([
      {
        title: "Assurance du cabinet",
        activityId: c.personnel.id,
        folderId: null,
      },
      {
        title: "Location de la salle",
        activityId: c.personnel.id,
        folderId: c.salles.id,
      },
      {
        title: "Séance du jeudi",
        activityId: c.personnel.id,
        folderId: c.clients.id,
      },
    ]);
    expect(
      (await prisma.task.findMany({ select: { activityId: true } })).every(
        (t) => t.activityId === c.personnel.id,
      ),
    ).toBe(true);
    expect(
      (await listActivityInstructions(c.db, c.personnel.id)).map((i) => i.name),
    ).toEqual(["Séances"]);
    expect(
      (await activitesDeLaBoite(c.db, c.boite.id)).map((a) => a.name),
    ).toEqual(["Personnel"]);
    expect(await listChannelsWithoutActivity(c.db)).toEqual([]);
  });

  it("ne laisse aucun sujet ni aucune tâche orphelins", async () => {
    const c = await coachingGarni("suppr-b2@relvo.test");

    await verserLActivite(c.db, {
      id: c.coaching.id,
      versActivityId: c.comptoir.id,
    });

    expect(await prisma.subject.count({ where: { activityId: null } })).toBe(0);
    expect(await prisma.task.count({ where: { activityId: null } })).toBe(0);
    expect(await prisma.activity.count({ where: { id: c.coaching.id } })).toBe(
      0,
    );
  });

  it("resserre le rang des activités qui restent", async () => {
    const c = await coachingGarni("suppr-b3@relvo.test");

    await verserLActivite(c.db, {
      id: c.coaching.id,
      versActivityId: c.personnel.id,
    });

    expect(
      (await listActivities(c.db)).map((a) => [a.name, a.position]),
    ).toEqual([
      ["Le Comptoir des Arènes", 0],
      ["Personnel", 1],
    ]);
    const arbre = await listActivityTree(c.db);
    expect(
      arbre.find((a) => a.name === "Personnel")?.dossiers.map((d) => d.name),
    ).toEqual(["Clients", "Salles"]);
  });

  it("le dit au journal, avec le compte de ce qui a bougé", async () => {
    const c = await coachingGarni("suppr-b4@relvo.test");

    await verserLActivite(c.db, {
      id: c.coaching.id,
      versActivityId: c.personnel.id,
    });

    const [entree] = await prisma.eventLog.findMany({
      where: { accountId: c.account.id, eventType: "activity_deleted" },
      select: { title: true, metadata: true },
    });
    expect(entree?.title).toBe(
      "Activité « Coaching » supprimée : ce qu'elle portait rejoint Personnel",
    );
    expect(entree?.metadata).toMatchObject({
      nom: "Coaching",
      vers: c.personnel.id,
      dossiers: 2,
      sujets: 3,
      instructions: 1,
    });
  });
});

describe("un dossier du même nom à l'arrivée", () => {
  it("ne s'y fond pas : il arrive avec le nom de l'activité qu'il quitte", async () => {
    const c = await coachingGarni("suppr-c1@relvo.test");
    const dejaLa = await createFolderInActivity(c.db, {
      activityId: c.comptoir.id,
      name: "Clients",
    });
    const duComptoir = await createSubject(c.db, {
      title: "Réservation du samedi",
      folderId: dejaLa.id,
    });

    const bilan = await verserLActivite(c.db, {
      id: c.coaching.id,
      versActivityId: c.comptoir.id,
    });

    expect(bilan.renommes).toEqual([
      { id: c.clients.id, de: "Clients", en: "Clients (Coaching)" },
    ]);
    const arbre = await listActivityTree(c.db);
    expect(
      arbre
        .find((a) => a.name === "Le Comptoir des Arènes")
        ?.dossiers.map((d) => d.name),
    ).toEqual(["Clients", "Clients (Coaching)", "Salles"]);
    // Chaque sujet reste dans SON dossier.
    expect(
      (await prisma.subject.findUniqueOrThrow({ where: { id: c.range.id } }))
        .folderId,
    ).toBe(c.clients.id);
    expect(
      (await prisma.subject.findUniqueOrThrow({ where: { id: duComptoir.id } }))
        .folderId,
    ).toBe(dejaLa.id);
  });
});

describe("les boîtes d'une activité supprimée", () => {
  it("une boîte déjà partagée avec l'arrivée la sert toujours, une seule fois", async () => {
    const c = await coachingGarni("suppr-d1@relvo.test");
    await setChannelActivities(c.db, {
      channelId: c.boite.id,
      activityIds: [c.coaching.id, c.personnel.id, c.comptoir.id],
    });

    await verserLActivite(c.db, {
      id: c.coaching.id,
      versActivityId: c.personnel.id,
    });

    expect(
      (await activitesDeLaBoite(c.db, c.boite.id)).map((a) => a.name),
    ).toEqual(["Le Comptoir des Arènes", "Personnel"]);
  });
});

describe("ce qui se refuse", () => {
  it("supprimer sans autre activité pour recevoir", async () => {
    const c = await coachingGarni("suppr-e1@relvo.test");

    await expect(
      verserLActivite(c.db, {
        id: c.coaching.id,
        versActivityId: c.coaching.id,
      }),
    ).rejects.toThrow(/une autre activité/);
    expect(await prisma.activity.count({ where: { id: c.coaching.id } })).toBe(
      1,
    );
  });

  it("une activité d'un autre compte, à supprimer ou pour recevoir", async () => {
    const c = await coachingGarni("suppr-e2@relvo.test");
    const autre = await decor("suppr-e2-autre@relvo.test");

    await expect(
      verserLActivite(c.db, {
        id: c.coaching.id,
        versActivityId: autre.personnel.id,
      }),
    ).rejects.toThrow(/Activité/);
    await expect(
      verserLActivite(c.db, {
        id: autre.coaching.id,
        versActivityId: c.personnel.id,
      }),
    ).rejects.toThrow(/Activité/);
    expect(await prisma.activity.count()).toBe(6);
  });
});
