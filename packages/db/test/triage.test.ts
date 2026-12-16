import { describe, expect, it } from "vitest";
import {
  Actor,
  ChannelType,
  EVENT_TYPES,
  ignoreConversation,
  ingestInboundEmail,
  isAssistantEnabled,
  listConversationItems,
  logAiSolicitation,
  logLectureFailure,
  prisma,
  reactivateConversation,
  recordTriageVerdict,
  setAssistantEnabled,
  tenantDb,
} from "../src/index";

// L'AVIS ET LE COMPTEUR — ce que Relvo écrit sur une conversation qu'il a lue,
// et ce que l'inférence consigne. La lecture elle-même vit dans l'application
// et se teste sans base ; ici on verrouille les écritures : l'avis ne
// conditionne rien, le journal porte la proposition et le coût, un échec
// n'invente rien.

async function makeAccount(email: string) {
  const account = await prisma.account.create({
    data: {
      email,
      firstName: "Mam's",
      lastName: "Crousty",
      sectors: ["food"],
    },
  });
  const db = tenantDb(account.id);
  const general = await db.folder.create({
    data: { name: "Général", slug: "general", isDefault: true },
  });
  const fournisseurs = await db.folder.create({
    data: {
      name: "Fournisseurs",
      slug: "fournisseurs",
      description: "Achats et livraisons",
      parentId: general.id,
    },
  });
  await db.folder.create({
    data: {
      name: "Ancien",
      slug: "ancien",
      isActive: false,
      parentId: general.id,
    },
  });
  const channel = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "Boîte email",
      type: ChannelType.email,
      identifier: email,
    },
  });
  return { account, db, general, fournisseurs, channel };
}

function mail(
  db: ReturnType<typeof tenantDb>,
  channelId: string,
  externalId: string,
  overrides: Partial<Parameters<typeof ingestInboundEmail>[1]> = {},
) {
  return ingestInboundEmail(db, {
    channelId,
    externalId,
    senderRaw: "karim@sogood.fr",
    senderName: "Karim Benali",
    subjectLine: "Rupture sauce blanche",
    content:
      "Bonjour, la sauce blanche est en rupture, on remplace par SB-210 ?",
    ...overrides,
  });
}

const mesure = {
  sollicitation: "lecture",
  tier: "extraction",
  modele: "gpt-5.6-luna",
  niveau: "low",
  jetons: {
    entree: 700,
    cacheLecture: 1_800,
    cacheEcriture: 0,
    sortie: 120,
    raisonnement: 20,
  },
  cout: { eur: 0.00029, usd: 0.00032, version: "2026-09" },
  dureeMs: 2_400,
  reponseId: "resp_1",
};

describe("assistant actif sur le compte", () => {
  it("est actif par défaut, se coupe et se rallume par la méthode du domaine, journalisé", async () => {
    // Actif dès l'ouverture du compte (recette de l'alpha, R5) : rien ne se
    // trie tant que personne n'a trouvé l'interrupteur, sinon.
    const { account, db } = await makeAccount("a@test.fr");
    expect(await isAssistantEnabled(db, account.id)).toBe(true);
    // Idempotent : aucun événement en double.
    expect(await setAssistantEnabled(db, account.id, true)).toEqual({
      assistantEnabled: true,
      changed: false,
    });

    expect(
      await setAssistantEnabled(db, account.id, false, Actor.system),
    ).toMatchObject({ assistantEnabled: false, changed: true });
    expect(await isAssistantEnabled(db, account.id)).toBe(false);

    expect(await setAssistantEnabled(db, account.id, true)).toEqual({
      assistantEnabled: true,
      changed: true,
    });
    expect(await isAssistantEnabled(db, account.id)).toBe(true);

    const events = await db.eventLog.findMany({
      where: {
        eventType: {
          in: [EVENT_TYPES.assistantEnabled, EVENT_TYPES.assistantDisabled],
        },
      },
      orderBy: { createdAt: "asc" },
    });
    expect(events.map((e) => [e.eventType, e.actor])).toEqual([
      [EVENT_TYPES.assistantDisabled, Actor.system],
      [EVENT_TYPES.assistantEnabled, Actor.user],
    ]);
  });
});

describe("verdict de tri", () => {
  it("écrit le dernier verdict sur la conversation et journalise la proposition", async () => {
    const { db, channel } = await makeAccount("e@test.fr");
    const { message } = await mail(db, channel.id, "e1");
    await recordTriageVerdict(db, {
      conversationId: message.conversationId,
      messageId: message.id,
      verdict: "noise",
      nature: "advertising",
      confidence: "high",
      reason: "Promotion générique sans action attendue.",
      source: "model",
      proposal: { action: "rien_a_faire", titre: null },
    });
    const c = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId },
    });
    expect(c.triageVerdict).toBe("noise");
    expect(c.triageNature).toBe("advertising");
    expect(c.triageConfidence).toBe("high");
    expect(c.triageReason).toBe("Promotion générique sans action attendue.");
    expect(c.triagedAt).not.toBeNull();
    // Le verdict ne conditionne rien : toujours active, toujours orpheline.
    expect(c.status).toBe("active");

    const ev = await db.eventLog.findFirstOrThrow({
      where: { eventType: EVENT_TYPES.triageVerdict, messageId: message.id },
    });
    expect(ev.actor).toBe(Actor.ai);
    expect(ev.title).toBe("Tri : rien à faire · publicité (confiance haute)");
    expect(ev.metadata).toMatchObject({
      verdict: "noise",
      nature: "advertising",
      source: "model",
      proposal: { action: "rien_a_faire" },
    });

    // Un second verdict REMPLACE le premier (le dernier fait foi, 02).
    await recordTriageVerdict(db, {
      conversationId: message.conversationId,
      messageId: message.id,
      verdict: "matter",
      nature: "professional", // la nature est toujours posée, quelle que soit l'action
      confidence: "medium",
      reason: "Une commande à valider.",
      source: "model",
    });
    const c2 = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId },
    });
    expect(c2.triageVerdict).toBe("matter");
    expect(c2.triageNature).toBe("professional");
    expect(c2.triageConfidence).toBe("medium");
  });

  it("journalise un verdict déterministe sans appel", async () => {
    const { db, channel } = await makeAccount("f@test.fr");
    const { message } = await mail(db, channel.id, "e1", {
      senderRaw: "promo@grossiste.fr",
    });
    await recordTriageVerdict(db, {
      conversationId: message.conversationId,
      messageId: message.id,
      verdict: "noise",
      nature: "advertising",
      confidence: "high",
      reason: "Envoi en masse : l'e-mail porte un en-tête de désabonnement.",
      source: "deterministic",
      rule: "en-tete-desabonnement",
    });
    const ev = await db.eventLog.findFirstOrThrow({
      where: { eventType: EVENT_TYPES.triageVerdict, messageId: message.id },
    });
    expect(ev.title).toBe("Tri : rien à faire · publicité (règle, sans appel)");
    expect(ev.metadata).toMatchObject({
      source: "deterministic",
      rule: "en-tete-desabonnement",
    });
    expect(
      await db.eventLog.count({
        where: { eventType: EVENT_TYPES.iaSollicitation },
      }),
    ).toBe(0);
  });
});

describe("compteur et échec", () => {
  it("consigne chaque sollicitation avec ses jetons et son coût", async () => {
    const { db, channel } = await makeAccount("k@test.fr");
    const { message } = await mail(db, channel.id, "e1");
    await logAiSolicitation(db, {
      ...mesure,
      messageId: message.id,
      conversationId: message.conversationId,
    });

    const ev = await db.eventLog.findFirstOrThrow({
      where: { eventType: EVENT_TYPES.iaSollicitation, messageId: message.id },
    });
    expect(ev.actor).toBe(Actor.ai);
    expect(ev.title).toBe("Sollicitation « lecture » — gpt-5.6-luna");
    expect(ev.metadata).toMatchObject({
      sollicitation: "lecture",
      tier: "extraction",
      niveau: "low",
      jetons: { entree: 700, cacheLecture: 1_800, raisonnement: 20 },
      cout: { eur: 0.00029, version: "2026-09" },
      dureeMs: 2_400,
    });
  });

  it("journalise un échec de la lecture avec son motif, sans rien inventer", async () => {
    const { db, channel } = await makeAccount("l@test.fr");
    const { message } = await mail(db, channel.id, "e1");
    await logLectureFailure(db, {
      conversationId: message.conversationId,
      messageId: message.id,
      error: "plafond atteint",
      cause: "plafond-sortie",
    });
    const ev = await db.eventLog.findFirstOrThrow({
      where: { eventType: EVENT_TYPES.lectureEchouee, messageId: message.id },
    });
    expect(ev.actor).toBe(Actor.system);
    expect(ev.description).toBe("plafond atteint");
    expect((ev.metadata as { cause: string }).cause).toBe("plafond-sortie");
    expect(await db.subject.count()).toBe(0);
    expect(
      (await db.message.findFirstOrThrow({ where: { id: message.id } }))
        .subjectId,
    ).toBeNull();
  });
});

describe("faire taire une source", () => {
  it("Relvo ignore un fil avec sa catégorie pour raison ; réactiver efface la raison, pas le verdict", async () => {
    const { db, channel } = await makeAccount("m@test.fr");
    const { message } = await mail(db, channel.id, "e1", {
      senderRaw: "promo@grossiste.fr",
    });
    await recordTriageVerdict(db, {
      conversationId: message.conversationId,
      messageId: message.id,
      verdict: "noise",
      nature: "advertising",
      confidence: "high",
      reason: "Promotion générique.",
      source: "model",
    });
    const ignored = await ignoreConversation(db, message.conversationId, {
      reason: "advertising",
      note: "Promotion générique.",
      actor: Actor.ai,
    });
    expect(ignored.status).toBe("ignored");
    expect(ignored.ignoredByActor).toBe(Actor.ai);

    const c = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId },
    });
    expect(c.ignoreReason).toBe("advertising");
    expect(c.ignoreNote).toBe("Promotion générique.");
    expect(c.ignoredByActor).toBe(Actor.ai);
    // Sortie de « Sans sujet », visible dans « Ignorées » avec son auteur.
    const unsorted = await listConversationItems(db, { filter: "unsorted" });
    expect(unsorted.items).toHaveLength(0);
    const ignoredList = await listConversationItems(db, { filter: "ignored" });
    expect(ignoredList.items[0]).toMatchObject({
      ignore: { reason: "advertising", by: Actor.ai },
      triage: { verdict: "noise", nature: "advertising" },
    });
    const ev = await db.eventLog.findFirstOrThrow({
      where: { eventType: EVENT_TYPES.conversationIgnored },
    });
    expect(ev.actor).toBe(Actor.ai);
    expect(ev.title).toContain("par Relvo");

    // L'utilisateur se dédit : la raison s'efface, le verdict de Relvo reste.
    await reactivateConversation(db, message.conversationId);
    const c2 = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId },
    });
    expect(c2.status).toBe("active");
    expect(c2.ignoreReason).toBeNull();
    expect(c2.ignoredByActor).toBeNull();
    expect(c2.triageVerdict).toBe("noise");
  });

  it("le geste de l'utilisateur reste porté par lui, sans raison obligatoire", async () => {
    const { db, channel } = await makeAccount("n@test.fr");
    const { message } = await mail(db, channel.id, "e1");
    await ignoreConversation(db, message.conversationId);
    const c = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId },
    });
    expect(c.ignoredByActor).toBe(Actor.user);
    expect(c.ignoreReason).toBeNull();
  });
});
