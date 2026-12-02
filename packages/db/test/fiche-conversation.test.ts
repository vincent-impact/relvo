import { describe, expect, it } from "vitest";
import {
  ACTUALITE_SUMMARY_MAX,
  ACTUALITE_TITLE_MAX,
  ChannelType,
  bornerTexte,
  createSubject,
  deleteSubject,
  ecrireActualite,
  ingestInboundEmail,
  prisma,
  recordTriageVerdict,
  tenantDb,
  tenirNature,
} from "../src/index";

// M30.3 — LA FICHE DE LA CONVERSATION : son actualité (titre, résumé, sujet,
// date) et sa nature tenue. On verrouille ce que le domaine écrit et ce qu'il
// refuse : les bornes sont tenues ici, le sujet d'une actualité est un sujet
// du compte, un sujet effacé laisse l'actualité sans sujet ; la nature est
// posée par Relvo, tient quand un avis n'en porte pas, et l'avis de tri — qui
// reste en place — la tient à jour sans rien perdre de ce qu'il écrivait.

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

async function conversation(
  db: ReturnType<typeof tenantDb>,
  channelId: string,
  externalId = "e-1",
) {
  const { message } = await ingestInboundEmail(db, {
    channelId,
    externalId,
    senderRaw: "karim@sogood.fr",
    senderName: "Karim Benali",
    subjectLine: "Palette bloquée à Narbonne",
    content: "Une palette de frites est bloquée à Narbonne.",
    receivedAt: new Date(Date.now() - 3_600_000),
  });
  return message;
}

describe("l'actualité d'une conversation", () => {
  it("une conversation naît sans actualité ni nature", async () => {
    const { db, channel } = await makeAccount("fiche-vide@test.fr");
    const message = await conversation(db, channel.id);
    const c = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId },
    });
    expect(c.actualiteTitle).toBeNull();
    expect(c.actualiteSummary).toBeNull();
    expect(c.actualiteSubjectId).toBeNull();
    expect(c.actualiteAt).toBeNull();
    expect(c.nature).toBeNull();
  });

  it("s'écrit sans sujet, puis se récrit avec le sujet auquel elle se rattache", async () => {
    const { db, channel } = await makeAccount("fiche-ecrit@test.fr");
    const message = await conversation(db, channel.id);
    const le = new Date("2026-11-30T09:40:00.000Z");

    const ecrite = await ecrireActualite(db, {
      conversationId: message.conversationId,
      title: "Palette de frites bloquée à Narbonne",
      summary: "Karim signale une palette bloquée et demande le BL signé.",
      at: le,
    });
    expect(ecrite.subjectId).toBeNull();
    let c = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId },
    });
    expect(c.actualiteTitle).toBe("Palette de frites bloquée à Narbonne");
    expect(c.actualiteSummary).toBe(
      "Karim signale une palette bloquée et demande le BL signé.",
    );
    expect(c.actualiteSubjectId).toBeNull();
    expect(c.actualiteAt?.toISOString()).toBe(le.toISOString());

    const sujet = await createSubject(db, { title: "Palette Narbonne" });
    await ecrireActualite(db, {
      conversationId: message.conversationId,
      title: "BL signé envoyé",
      summary: "Le BL est parti, Karim relance le transporteur.",
      subjectId: sujet.id,
    });
    c = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId },
    });
    expect(c.actualiteTitle).toBe("BL signé envoyé");
    expect(c.actualiteSubjectId).toBe(sujet.id);
    // Sans date donnée, c'est maintenant.
    expect(c.actualiteAt!.getTime()).toBeGreaterThan(le.getTime());
  });

  it("tient le titre et le résumé dans leurs bornes, au mot entier", async () => {
    const { db, channel } = await makeAccount("fiche-bornes@test.fr");
    const message = await conversation(db, channel.id);
    const long = "Livraison de sauce blanche en retard chez le fournisseur ";
    const ecrite = await ecrireActualite(db, {
      conversationId: message.conversationId,
      title: long.repeat(3),
      summary: long.repeat(8),
    });
    expect(ecrite.title.length).toBeLessThanOrEqual(ACTUALITE_TITLE_MAX);
    expect(ecrite.summary.length).toBeLessThanOrEqual(ACTUALITE_SUMMARY_MAX);
    expect(ecrite.title.endsWith("…")).toBe(true);
    // Coupé à un mot entier : ce qui précède les points de suspension est le
    // début exact du texte, et la suite reprend à un espace.
    const debut = ecrite.title.slice(0, -1);
    const texte = long.repeat(3).trim();
    expect(texte.startsWith(debut)).toBe(true);
    expect(texte[debut.length]).toBe(" ");
    const c = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId },
    });
    expect(c.actualiteTitle).toBe(ecrite.title);
    expect(c.actualiteSummary).toBe(ecrite.summary);

    // À la borne exacte, rien n'est coupé ; un mot sans espace se coupe net.
    expect(bornerTexte("a".repeat(60), 60)).toBe("a".repeat(60));
    expect(bornerTexte("a".repeat(61), 60)).toBe(`${"a".repeat(59)}…`);
    expect(bornerTexte("  deux   espaces  ", 60)).toBe("deux espaces");
  });

  it("refuse un titre vide, une conversation ou un sujet d'un autre compte", async () => {
    const { db, channel } = await makeAccount("fiche-a@test.fr");
    const autre = await makeAccount("fiche-b@test.fr");
    const message = await conversation(db, channel.id);
    const sujetAutre = await createSubject(autre.db, { title: "Chez l'autre" });

    await expect(
      ecrireActualite(db, {
        conversationId: message.conversationId,
        title: "   ",
        summary: "Un résumé.",
      }),
    ).rejects.toThrow();
    await expect(
      ecrireActualite(db, {
        conversationId: message.conversationId,
        title: "Un titre",
        summary: "Un résumé.",
        subjectId: sujetAutre.id,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      ecrireActualite(autre.db, {
        conversationId: message.conversationId,
        title: "Un titre",
        summary: "Un résumé.",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    // Rien n'a été écrit par les tentatives refusées.
    const c = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId },
    });
    expect(c.actualiteTitle).toBeNull();
  });

  it("un sujet effacé laisse l'actualité sans sujet : le titre et le résumé restent", async () => {
    const { db, channel } = await makeAccount("fiche-sujet-efface@test.fr");
    const message = await conversation(db, channel.id);
    const sujet = await createSubject(db, { title: "Palette Narbonne" });
    await ecrireActualite(db, {
      conversationId: message.conversationId,
      title: "Palette bloquée",
      summary: "En attente du BL signé.",
      subjectId: sujet.id,
    });
    await deleteSubject(db, sujet.id);
    const c = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId },
    });
    expect(c.actualiteSubjectId).toBeNull();
    expect(c.actualiteTitle).toBe("Palette bloquée");
    expect(c.actualiteSummary).toBe("En attente du BL signé.");
  });
});

describe("la nature tenue d'une conversation", () => {
  it("Relvo la pose et la change ; sans nature, celle qu'elle porte tient", async () => {
    const { db, channel } = await makeAccount("nature@test.fr");
    const autre = await makeAccount("nature-autre@test.fr");
    const message = await conversation(db, channel.id);
    const id = message.conversationId;
    const nature = async () =>
      (await db.conversation.findFirstOrThrow({ where: { id } })).nature;

    expect(
      await tenirNature(db, { conversationId: id, nature: "professional" }),
    ).toBe(true);
    expect(await nature()).toBe("professional");

    expect(await tenirNature(db, { conversationId: id, nature: null })).toBe(
      false,
    );
    expect(await nature()).toBe("professional");

    await tenirNature(db, { conversationId: id, nature: "personal" });
    expect(await nature()).toBe("personal");

    await expect(
      tenirNature(autre.db, { conversationId: id, nature: "advertising" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await nature()).toBe("personal");
  });

  it("l'avis de tri la tient à jour, et un avis sans nature ne l'efface pas", async () => {
    const { db, channel } = await makeAccount("nature-tri@test.fr");
    const message = await conversation(db, channel.id);
    const id = message.conversationId;
    const lue = () => db.conversation.findFirstOrThrow({ where: { id } });

    await recordTriageVerdict(db, {
      conversationId: id,
      messageId: message.id,
      verdict: "matter",
      nature: "professional",
      confidence: "high",
      reason: "Un fournisseur signale une palette bloquée.",
      source: "model",
    });
    let c = await lue();
    expect(c.triageNature).toBe("professional");
    expect(c.nature).toBe("professional");

    // Le filtre déterministe conclut sans nature : l'avis n'en porte plus, la
    // conversation garde la sienne.
    await recordTriageVerdict(db, {
      conversationId: id,
      messageId: message.id,
      verdict: "noise",
      confidence: "high",
      reason: "Accusé de réception automatique.",
      source: "deterministic",
      rule: "accuse",
    });
    c = await lue();
    expect(c.triageNature).toBeNull();
    expect(c.nature).toBe("professional");
    // Ce que l'avis écrivait reste écrit comme avant.
    expect(c.triageVerdict).toBe("noise");
    expect(c.triageConfidence).toBe("high");
    expect(c.triageReason).toBe("Accusé de réception automatique.");
    expect(c.noiseStreak).toBe(1);

    await recordTriageVerdict(db, {
      conversationId: id,
      messageId: message.id,
      verdict: "noise",
      nature: "advertising",
      confidence: "high",
      reason: "Lettre d'information.",
      source: "model",
    });
    c = await lue();
    expect(c.nature).toBe("advertising");
  });
});
