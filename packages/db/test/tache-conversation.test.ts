import { describe, expect, it } from "vitest";
import {
  ChannelType,
  EVENT_TYPES,
  completeTask,
  createDraftReply,
  createSubject,
  createTask,
  defaireGeste,
  deleteSubject,
  deleteTask,
  ingestInboundEmail,
  prisma,
  restoreTask,
  tenantDb,
} from "../src/index";

// M30.4 — LA TÂCHE PORTE SA CONVERSATION. Une tâche née d'un message prend la
// conversation de ce message, déduite par le domaine ; elle la garde quand le
// message disparaît, et survit à la disparition de la conversation. Une tâche
// créée à la main n'en a pas.
//
// Et ce qu'une suppression annulée doit rendre : L'ÉTAT EXACT de la tâche —
// conversation comprise —, relu du journal.

async function makeAccount(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Mam's", lastName: "Crousty", sectors: ["food"] },
  });
  const db = tenantDb(account.id);
  await db.folder.create({
    data: { name: "Général", slug: "general", isDefault: true },
  });
  const channel = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "Boîte email",
      type: ChannelType.email,
      identifier: email,
    },
  });
  return { account, db, channel };
}

async function recu(
  db: ReturnType<typeof tenantDb>,
  channelId: string,
  externalId: string,
  subjectLine = "RIB à jour",
) {
  const { message } = await ingestInboundEmail(db, {
    channelId,
    externalId,
    senderRaw: "karim@sogood.fr",
    senderName: "Karim Benali",
    subjectLine,
    content: "Au fait, il me faudrait votre RIB à jour.",
    receivedAt: new Date(Date.now() - 3_600_000),
  });
  return message;
}

describe("une tâche porte sa conversation", () => {
  it("née d'un message, elle prend sa conversation — avec ou sans sujet", async () => {
    const { db, channel } = await makeAccount("tache-conv@test.fr");
    const message = await recu(db, channel.id, "e-1");

    const sansSujet = await createTask(db, {
      messageId: message.id,
      title: "Envoyer le RIB à jour",
      sourceActor: "ai",
    });
    expect(sansSujet.conversationId).toBe(message.conversationId);
    expect(sansSujet.subjectId).toBeNull();

    const sujet = await createSubject(db, { title: "Mise à jour bancaire" });
    const avecSujet = await createTask(db, {
      subjectId: sujet.id,
      messageId: message.id,
      title: "Vérifier l'IBAN",
      sourceActor: "ai",
    });
    expect(avecSujet.conversationId).toBe(message.conversationId);
    expect(avecSujet.subjectId).toBe(sujet.id);

    // L'index du rang : les tâches ouvertes d'une conversation.
    expect(
      await db.task.count({
        where: { conversationId: message.conversationId, status: "open" },
      }),
    ).toBe(2);
  });

  it("créée à la main, sans message, elle n'a pas de conversation", async () => {
    const { db } = await makeAccount("tache-main@test.fr");
    const sujet = await createSubject(db, { title: "Chantier Béziers" });
    const t = await createTask(db, {
      subjectId: sujet.id,
      title: "Rappeler le plombier",
    });
    expect(t.conversationId).toBeNull();
    const flottante = await createTask(db, { title: "Penser aux vœux" });
    expect(flottante.conversationId).toBeNull();
  });

  it("refuse le message d'un autre compte, et un message qui n'existe pas", async () => {
    const { db } = await makeAccount("tache-a@test.fr");
    const autre = await makeAccount("tache-b@test.fr");
    const chezLAutre = await recu(autre.db, autre.channel.id, "e-autre");

    await expect(
      createTask(db, { messageId: chezLAutre.id, title: "Intruse" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      createTask(db, {
        messageId: "00000000-0000-4000-8000-000000000000",
        title: "Sans message",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await db.task.count()).toBe(0);
  });

  it("garde sa conversation quand son message disparaît, et survit à la disparition de la conversation", async () => {
    const { db, channel } = await makeAccount("tache-garde@test.fr");
    const message = await recu(db, channel.id, "e-1");
    const t = await createTask(db, {
      messageId: message.id,
      title: "Envoyer le RIB à jour",
      sourceActor: "ai",
    });

    await db.message.deleteMany({ where: { id: message.id } });
    let relue = await db.task.findFirstOrThrow({ where: { id: t.id } });
    expect(relue.messageId).toBeNull();
    expect(relue.conversationId).toBe(message.conversationId);

    await db.conversation.deleteMany({ where: { id: message.conversationId } });
    relue = await db.task.findFirstOrThrow({ where: { id: t.id } });
    expect(relue.conversationId).toBeNull();
    expect(relue.status).toBe("open");
  });
});

describe("annuler la suppression d'une tâche lui rend son état exact", () => {
  it("la tâche revient identique : identifiant, sujet, message, conversation, état, dates, source, raison — et retrouve son action et son journal", async () => {
    const { db, channel } = await makeAccount("tache-rendue@test.fr");
    const message = await recu(db, channel.id, "e-1");
    const sujet = await createSubject(db, { title: "Mise à jour bancaire" });
    const creee = await createTask(db, {
      subjectId: sujet.id,
      messageId: message.id,
      title: "Envoyer le RIB à jour",
      description: "Le nouveau, celui de la banque de Béziers.",
      sourceActor: "ai",
      kind: "reply",
      startDate: new Date("2026-12-10T00:00:00.000Z"),
      startTime: new Date("1970-01-01T14:30:00.000Z"),
      metadata: {
        raison: "Karim demande le RIB à jour.",
        provenance: null,
        decisions: [
          {
            id: "d1",
            question: "Quel compte ?",
            precision: null,
            options: ["Béziers", "Narbonne"],
            reponse: null,
            repondueLe: null,
          },
        ],
      },
    });
    const action = await createDraftReply(db, {
      subjectId: sujet.id,
      taskId: creee.id,
      to: "karim@sogood.fr",
      content: "Bonjour Karim,",
      title: "Brouillon de réponse",
    });
    // Cochée par le dirigeant : c'est cet état-là qui doit revenir.
    await completeTask(db, creee.id);
    const avant = await db.task.findFirstOrThrow({ where: { id: creee.id } });
    const journalAvant = await db.eventLog.findMany({
      where: { taskId: creee.id },
      select: { id: true },
      orderBy: { id: "asc" },
    });
    expect(journalAvant.length).toBeGreaterThanOrEqual(2);

    await deleteTask(db, creee.id);
    expect(await db.task.findFirst({ where: { id: creee.id } })).toBeNull();
    // L'effacement a détaché l'action et le journal.
    expect(
      (await db.action.findFirstOrThrow({ where: { id: action.id } })).taskId,
    ).toBeNull();
    expect(await db.eventLog.count({ where: { taskId: creee.id } })).toBe(0);

    const rendue = await restoreTask(db, creee.id);
    const apres = await db.task.findFirstOrThrow({ where: { id: creee.id } });
    // La ligne entière, champ pour champ.
    expect(apres).toEqual(avant);
    expect(rendue.id).toBe(creee.id);
    expect(apres.conversationId).toBe(message.conversationId);
    expect(apres.status).toBe("done");
    expect(apres.completedByActor).toBe("user");

    expect(
      (await db.action.findFirstOrThrow({ where: { id: action.id } })).taskId,
    ).toBe(creee.id);
    const journalApres = await db.eventLog.findMany({
      where: { taskId: creee.id },
      select: { id: true, eventType: true },
      orderBy: { id: "asc" },
    });
    // Les entrées d'avant sont revenues, plus celle de l'annulation.
    expect(journalApres.map((e) => e.id)).toEqual(
      expect.arrayContaining(journalAvant.map((e) => e.id)),
    );
    expect(
      journalApres.filter((e) => e.eventType === EVENT_TYPES.taskRestored),
    ).toHaveLength(1);
  });

  it("un message expiré depuis ne se réinvente pas : la tâche revient sans lui, dans sa conversation", async () => {
    const { db, channel } = await makeAccount("tache-rendue-sans@test.fr");
    const message = await recu(db, channel.id, "e-1");
    const sujet = await createSubject(db, { title: "Mise à jour bancaire" });
    const t = await createTask(db, {
      subjectId: sujet.id,
      messageId: message.id,
      title: "Envoyer le RIB à jour",
      sourceActor: "ai",
    });
    await deleteTask(db, t.id);
    await db.message.deleteMany({ where: { id: message.id } });

    const rendue = await restoreTask(db, t.id);
    expect(rendue.messageId).toBeNull();
    expect(rendue.subjectId).toBe(sujet.id);
    expect(rendue.conversationId).toBe(message.conversationId);
  });

  it("un sujet effacé emporte ses tâches, supprimées comprises : rien ne revient", async () => {
    const { db, channel } = await makeAccount("tache-sujet-efface@test.fr");
    const message = await recu(db, channel.id, "e-1");
    const sujet = await createSubject(db, { title: "Mise à jour bancaire" });
    const t = await createTask(db, {
      subjectId: sujet.id,
      messageId: message.id,
      title: "Envoyer le RIB à jour",
      sourceActor: "ai",
    });
    await deleteTask(db, t.id);
    // Le journal du sujet part avec lui, instantané compris.
    await deleteSubject(db, sujet.id);

    await expect(restoreTask(db, t.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await db.task.count()).toBe(0);
  });

  it("ne rend ni une tâche qui existe, ni une tâche d'un autre compte, ni ce qui n'a jamais été supprimé", async () => {
    const { db } = await makeAccount("tache-rendue-a@test.fr");
    const autre = await makeAccount("tache-rendue-b@test.fr");
    const t = await createTask(db, { title: "Rappeler le plombier" });

    await expect(restoreTask(db, t.id)).rejects.toMatchObject({
      code: "INVALID_STATE",
    });
    await deleteTask(db, t.id);
    // L'instantané est dans le journal du compte : un autre compte ne le lit pas.
    await expect(restoreTask(autre.db, t.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      restoreTask(db, "00000000-0000-4000-8000-000000000000"),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await restoreTask(db, t.id);
    // Une seconde annulation ne crée pas de doublon.
    await expect(restoreTask(db, t.id)).rejects.toMatchObject({
      code: "INVALID_STATE",
    });
    expect(await db.task.count()).toBe(1);
  });

  it("l'échange annule une suppression par la tâche, et rend l'état exact", async () => {
    const { db, channel } = await makeAccount("tache-echange@test.fr");
    const message = await recu(db, channel.id, "e-1");
    const t = await createTask(db, {
      messageId: message.id,
      title: "Envoyer le RIB à jour",
      sourceActor: "ai",
      kind: "reply",
    });
    const avant = await db.task.findFirstOrThrow({ where: { id: t.id } });
    await deleteTask(db, t.id, { source: "chat" });

    const defait = await defaireGeste(db, {
      type: "tache-supprimee",
      id: t.id,
      // L'ancien instantané de l'échange : il ne sert plus dès que la tâche est nommée.
      precedent: {
        subjectId: null,
        title: "Un autre titre",
        description: null,
        kind: "other",
        startDate: null,
        startTime: null,
        endDate: null,
        endTime: null,
      },
      a: new Date().toISOString(),
    });
    expect(defait.fait).toBe("Tâche remise comme avant.");
    expect(await db.task.findFirstOrThrow({ where: { id: t.id } })).toEqual(
      avant,
    );
    const entree = await db.eventLog.findFirstOrThrow({
      where: { eventType: EVENT_TYPES.taskRestored, taskId: t.id },
    });
    expect(entree.metadata).toMatchObject({ source: "chat" });
  });
});
