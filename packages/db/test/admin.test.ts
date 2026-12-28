import { describe, expect, it } from "vitest";
import {
  Actor,
  EVENT_TYPES,
  MessageDirection,
  activateAccount,
  createMessage,
  createSubject,
  deleteAccount,
  getAccountForAdmin,
  listAiFailures,
  logAiFailure,
  prisma,
  setAccountRole,
  setAccountTest,
  setAssistantEnabled,
  tenantDb,
} from "../src/index";
import { rangementDEssai } from "./gestes";

// L'ADMINISTRATION (M21) : trois gestes journalisés sur le compte visé, la
// liste qui lit les mêmes fonctions que le produit, et la suppression —
// définitive — qui laisse sa trace sur le compte de l'administrateur et ses
// clés de fichiers dans l'outbox.

async function makeAccount(email: string, extra: Record<string, unknown> = {}) {
  const account = await prisma.account.create({
    data: { email, firstName: "Mam's", lastName: "Crousty", ...extra },
  });
  return { account, db: tenantDb(account.id) };
}

async function events(accountId: string, eventType: string) {
  return prisma.eventLog.findMany({
    where: { accountId, eventType },
    orderBy: { createdAt: "asc" },
  });
}

describe("les gestes d'administration sur un compte", () => {
  it("getAccountForAdmin rend un compte avec ses canaux, et null pour un inconnu", async () => {
    const { account } = await makeAccount("un@test.fr");
    const canal = await prisma.channel.create({
      data: {
        accountId: account.id,
        name: "Boîte",
        type: "email",
        identifier: "a@b.fr",
      },
    });
    await prisma.channelConfig.create({
      data: {
        accountId: account.id,
        channelId: canal.id,
        provider: "unipile",
        status: "connected",
        externalAccountId: "ext-admin",
      },
    });
    const lu = await getAccountForAdmin(account.id);
    expect(lu?.channels).toMatchObject([
      {
        provider: "unipile",
        status: "connected",
        externalAccountId: "ext-admin",
      },
    ]);
    expect(
      await getAccountForAdmin("00000000-0000-4000-8000-000000000000"),
    ).toBeNull();
  });

  it("setAccountRole change le rôle, le journalise (de → vers) et ne réécrit pas le même", async () => {
    const { account, db } = await makeAccount("role@test.fr");
    const a = await setAccountRole(db, account.id, "admin");
    expect(a).toEqual({ role: "admin", changed: true });
    const b = await setAccountRole(db, account.id, "admin");
    expect(b.changed).toBe(false);
    const logs = await events(account.id, EVENT_TYPES.roleChanged);
    expect(logs).toHaveLength(1);
    expect(logs[0].actor).toBe(Actor.system);
    expect(logs[0].metadata).toEqual({ de: "ceo", vers: "admin" });
    const relu = await prisma.account.findUnique({ where: { id: account.id } });
    expect(relu?.role).toBe("admin");
  });

  it("setAccountTest pose et retire la marque, une entrée par changement", async () => {
    const { account, db } = await makeAccount("test@test.fr");
    expect((await setAccountTest(db, account.id, true)).changed).toBe(true);
    expect((await setAccountTest(db, account.id, true)).changed).toBe(false);
    expect((await setAccountTest(db, account.id, false)).changed).toBe(true);
    expect(
      await events(account.id, EVENT_TYPES.accountTestMarked),
    ).toHaveLength(1);
    expect(
      await events(account.id, EVENT_TYPES.accountTestUnmarked),
    ).toHaveLength(1);
  });

  it("activateAccount ouvre l'accès une seule fois, et allume l'assistant", async () => {
    const { account, db } = await makeAccount("attente@test.fr");
    expect(account.activatedAt).toBeNull();
    const at = new Date("2026-10-21T08:00:00Z");
    // Un compte en attente dont l'assistant a été coupé avant l'ouverture.
    await prisma.account.update({
      where: { id: account.id },
      data: { assistantEnabled: false },
    });
    const a = await activateAccount(db, account.id, at);
    expect(a).toEqual({ activatedAt: at, changed: true });
    expect(
      (await prisma.account.findUniqueOrThrow({ where: { id: account.id } }))
        .assistantEnabled,
    ).toBe(true);
    const b = await activateAccount(db, account.id, new Date());
    expect(b.changed).toBe(false);
    expect(b.activatedAt).toEqual(at);
    expect(await events(account.id, EVENT_TYPES.accountActivated)).toHaveLength(
      1,
    );
  });

  it("setAssistantEnabled par l'administrateur porte l'acteur system et le motif", async () => {
    const { account, db } = await makeAccount("coupe@test.fr", {
      assistantEnabled: true,
    });
    await setAssistantEnabled(db, account.id, false, Actor.system, {
      motif: "  coût anormal ",
    });
    const logs = await events(account.id, EVENT_TYPES.assistantDisabled);
    expect(logs).toHaveLength(1);
    expect(logs[0].actor).toBe(Actor.system);
    expect(logs[0].metadata).toEqual({ motif: "coût anormal" });
    // Sans motif, pas de métadonnée vide.
    await setAssistantEnabled(db, account.id, true, Actor.system, {
      motif: "",
    });
    const on = await events(account.id, EVENT_TYPES.assistantEnabled);
    expect(on[0].metadata).toBeNull();
  });
});

describe("deleteAccount — définitif, tracé chez l'administrateur", () => {
  it("efface tout le tenant, enfile ses clés de fichiers, journalise sur le compte de l'admin", async () => {
    const { account: admin, db: adminDb } = await makeAccount("admin@test.fr", {
      role: "admin",
    });
    const { account: cible, db } = await makeAccount("cible@test.fr");
    const channel = await prisma.channel.create({
      data: {
        accountId: cible.id,
        name: "Gmail",
        type: "email",
        identifier: "cible@test.fr",
      },
    });
    await prisma.channelConfig.create({
      data: {
        accountId: cible.id,
        channelId: channel.id,
        provider: "unipile",
        externalAccountId: "acc_cible",
        status: "connected",
      },
    });
    // Une activité et son dossier : la suppression du compte les emporte.
    const folder = (await rangementDEssai(db, ["Chartes"])).dossier("Chartes");
    const subject = await createSubject(db, {
      title: "Chantier",
      contactIds: [],
      createdByActor: "user",
    });
    const message = await createMessage(db, {
      channelId: channel.id,
      direction: MessageDirection.incoming,
      subjectId: subject.id,
      senderRaw: "karim@sogood.fr",
      content: "Devis en pièce jointe",
      status: "linked",
    });
    await prisma.attachment.create({
      data: {
        accountId: cible.id,
        messageId: message.id,
        name: "devis.pdf",
        storageKey: `accounts/${cible.id}/attachments/1/devis.pdf`,
      },
    });
    await prisma.knowledgeDocument.create({
      data: {
        accountId: cible.id,
        folderId: folder.id,
        kind: "file",
        name: "charte.pdf",
        storageKey: `accounts/${cible.id}/knowledge/1/charte.pdf`,
        createdByActor: "user",
      },
    });

    const res = await deleteAccount(adminDb, {
      targetId: cible.id,
      unipile: { deconnectes: ["acc_cible"], echecs: [] },
    });
    expect(res).toEqual({ email: "cible@test.fr", channels: 1 });

    // Plus une ligne du tenant, dans aucune table.
    expect(await prisma.account.count({ where: { id: cible.id } })).toBe(0);
    for (const table of [
      prisma.channel,
      prisma.channelConfig,
      prisma.subject,
      prisma.message,
      prisma.attachment,
      prisma.knowledgeDocument,
      prisma.folder,
      prisma.eventLog,
    ] as const) {
      expect(
        await (table as { count: (a: unknown) => Promise<number> }).count({
          where: { accountId: cible.id },
        }),
      ).toBe(0);
    }
    // Les deux clés de fichiers attendent le drainage.
    const outbox = await prisma.pendingFileDeletion.findMany({
      select: { storageKey: true },
    });
    expect(outbox.map((r) => r.storageKey).sort()).toEqual([
      `accounts/${cible.id}/attachments/1/devis.pdf`,
      `accounts/${cible.id}/knowledge/1/charte.pdf`,
    ]);
    // La trace survit sur le compte de l'administrateur.
    const logs = await events(admin.id, EVENT_TYPES.accountDeleted);
    expect(logs).toHaveLength(1);
    expect(logs[0].actor).toBe(Actor.user);
    expect(logs[0].metadata).toEqual(
      expect.objectContaining({
        accountId: cible.id,
        email: "cible@test.fr",
        canaux: 1,
        unipile: { deconnectes: ["acc_cible"], echecs: [] },
      }),
    );
    // L'administrateur, lui, est toujours là.
    expect(await prisma.account.count({ where: { id: admin.id } })).toBe(1);
  });

  it("refuse un compte inconnu", async () => {
    const { db: adminDb } = await makeAccount("admin2@test.fr", {
      role: "admin",
    });
    await expect(
      deleteAccount(adminDb, {
        targetId: "00000000-0000-4000-8000-000000000bad",
        unipile: { deconnectes: [], echecs: [] },
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("les échecs journalisés (M21.3)", () => {
  it("listAiFailures borne par la date et la limite", async () => {
    const { db } = await makeAccount("echecs@test.fr");
    for (let i = 0; i < 3; i++) {
      await logAiFailure(db, {
        sollicitation: "echange",
        motif: "inconnu",
        detail: `n°${i}`,
      });
    }
    expect(
      await listAiFailures(db, { since: new Date(0), limit: 2 }),
    ).toHaveLength(2);
    expect(
      await listAiFailures(db, {
        since: new Date(Date.now() + 60_000),
      }),
    ).toEqual([]);
  });
});
