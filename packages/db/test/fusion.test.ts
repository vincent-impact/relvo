import { describe, expect, it } from "vitest";
import {
  ChannelType,
  EVENT_TYPES,
  annulerFusion,
  attacherMessages,
  createSubject,
  createTask,
  delierConversation,
  ecarterProche,
  ecrireActualite,
  fusionnerSujets,
  getAccountCorrections,
  getProcheDe,
  prisma,
  recevoirEmailEntrant,
  tenantDb,
  validateSubject,
} from "../src/index";

// M32.13 et M32.14 — DEUX SUJETS PROCHES, ET LEUR FUSION. Ce que ce fichier
// tient : le plus récent passe dans le plus ancien — messages, tâches, liens,
// actualité —, le récent disparaît, l'ancien garde son titre ; la fusion
// s'annule et rend le sujet absorbé tel qu'il était ; « ce n'est pas lié »
// retire la marque.

const ilYA = (minutes: number) => new Date(Date.now() - minutes * 60_000);

async function compte() {
  const email = `fusion-${Date.now()}-${Math.random()}@relvo.test`;
  const account = await prisma.account.create({
    data: {
      email,
      firstName: "Mam's",
      lastName: "Crousty",
      basculeAt: new Date(),
    },
  });
  const boite = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "Boîte",
      type: ChannelType.email,
      identifier: email,
    },
  });
  await prisma.channelConfig.create({
    data: {
      accountId: account.id,
      channelId: boite.id,
      provider: "gmail",
      externalAccountId: `acc-${boite.id}`,
      status: "connected",
    },
  });
  return { account, boite, moi: email, db: tenantDb(account.id) };
}
type Compte = Awaited<ReturnType<typeof compte>>;

let seq = 0;
async function mail(c: Compte, de: string, objet: string, minutes: number) {
  seq += 1;
  const r = await recevoirEmailEntrant(c.db, {
    channelId: c.boite.id,
    externalId: `fu-${seq}`,
    senderRaw: de,
    recipients: [c.moi],
    subjectLine: objet,
    content: "Bonjour.",
    receivedAt: ilYA(minutes),
  });
  if (r.ecartee) throw new Error(`le message devait entrer (${r.motif})`);
  return r.message;
}

/** Deux sujets sur deux conversations : « Export Canada », puis « Devis Toronto » marqué proche. */
async function decor(c: Compte) {
  const m1 = await mail(c, "julie@douanes.fr", "Export Canada", 300);
  const ancien = await attacherMessages(c.db, {
    conversationId: m1.conversationId,
    messageIds: [m1.id],
    nouveau: { title: "Export Canada" },
  });
  await prisma.subject.update({
    where: { id: ancien.subjectId },
    data: { openedAt: ilYA(300), labels: ["export"] },
  });
  const m2 = await mail(c, "marc@transport.fr", "Devis Toronto", 60);
  const recent = await attacherMessages(c.db, {
    conversationId: m2.conversationId,
    messageIds: [m2.id],
    nouveau: { title: "Devis transport Toronto" },
  });
  await prisma.subject.update({
    where: { id: recent.subjectId },
    data: { procheDeId: ancien.subjectId, labels: ["devis"] },
  });
  const tache = await createTask(c.db, {
    title: "Relire le devis du transporteur",
    messageId: m2.id,
    subjectId: recent.subjectId,
  });
  await ecrireActualite(c.db, {
    conversationId: m2.conversationId,
    title: "Devis transport Toronto",
    summary: "Marc envoie son devis.",
    subjectId: recent.subjectId,
  });
  return { m1, m2, ancien, recent, tache };
}

describe("deux sujets proches", () => {
  it("« proche de » se lit, et « ce n'est pas lié » le retire", async () => {
    const c = await compte();
    const { ancien, recent } = await decor(c);
    expect(await getProcheDe(c.db, recent.subjectId)).toMatchObject({
      id: ancien.subjectId,
      title: "Export Canada",
    });

    expect(await ecarterProche(c.db, recent.subjectId)).toEqual({
      ecarte: true,
    });
    expect(await getProcheDe(c.db, recent.subjectId)).toBeNull();
    expect(
      await c.db.eventLog.count({
        where: { eventType: EVENT_TYPES.proximiteEcartee },
      }),
    ).toBe(1);
    // Une seconde fois ne fait rien.
    expect(await ecarterProche(c.db, recent.subjectId)).toEqual({
      ecarte: false,
    });
  });

  it("fusionner : le plus récent passe dans le plus ancien, qui garde son titre — quel que soit le sens du geste", async () => {
    const c = await compte();
    const { m1, m2, ancien, recent, tache } = await decor(c);

    // Le geste part du plus récent : c'est quand même lui qui disparaît.
    const r = await fusionnerSujets(c.db, {
      subjectId: recent.subjectId,
      autreId: ancien.subjectId,
    });

    expect(r).toMatchObject({
      garde: { id: ancien.subjectId, title: "Export Canada" },
      absorbe: { id: recent.subjectId, title: "Devis transport Toronto" },
      messages: 1,
      taches: 1,
    });
    expect(
      await c.db.subject.findFirst({ where: { id: recent.subjectId } }),
    ).toBeNull();
    const messages = await c.db.message.findMany({
      where: { id: { in: [m1.id, m2.id] } },
      select: { subjectId: true },
    });
    expect(messages.map((m) => m.subjectId)).toEqual([
      ancien.subjectId,
      ancien.subjectId,
    ]);
    expect(
      (await c.db.task.findFirstOrThrow({ where: { id: tache.id } })).subjectId,
    ).toBe(ancien.subjectId);
    // Les deux conversations sont liées au sujet gardé, l'actualité le suit.
    expect(
      (
        await c.db.subjectConversation.findMany({
          where: { subjectId: ancien.subjectId },
          select: { conversationId: true },
        })
      )
        .map((l) => l.conversationId)
        .sort(),
    ).toEqual([m1.conversationId, m2.conversationId].sort());
    expect(
      (
        await c.db.conversation.findFirstOrThrow({
          where: { id: m2.conversationId },
        })
      ).actualiteSubjectId,
    ).toBe(ancien.subjectId);
    const garde = await c.db.subject.findFirstOrThrow({
      where: { id: ancien.subjectId },
    });
    expect(garde.labels.sort()).toEqual(["devis", "export"]);
  });

  it("un sujet validé qui absorbe un sujet ouvert se rouvre ; un sujet fermé ne se fusionne pas", async () => {
    const c = await compte();
    const { ancien, recent } = await decor(c);
    await validateSubject(c.db, ancien.subjectId);

    await fusionnerSujets(c.db, {
      subjectId: ancien.subjectId,
      autreId: recent.subjectId,
    });
    expect(
      (await c.db.subject.findFirstOrThrow({ where: { id: ancien.subjectId } }))
        .status,
    ).toBe("open");

    const autre = await createSubject(c.db, { title: "Autre" });
    await prisma.subject.update({
      where: { id: autre.id },
      data: { status: "closed", closedAt: new Date() },
    });
    await expect(
      fusionnerSujets(c.db, {
        subjectId: ancien.subjectId,
        autreId: autre.id,
      }),
    ).rejects.toThrow(/fermé/);
  });

  it("la fusion s'annule : le sujet absorbé renaît tel qu'il était, avec ce qui venait de lui", async () => {
    const c = await compte();
    const { m1, m2, ancien, recent, tache } = await decor(c);
    const avant = {
      recent: await prisma.subject.findUniqueOrThrow({
        where: { id: recent.subjectId },
      }),
      ancien: await prisma.subject.findUniqueOrThrow({
        where: { id: ancien.subjectId },
      }),
      liens: await c.db.subjectConversation.findMany({
        orderBy: { conversationId: "asc" },
        select: {
          subjectId: true,
          conversationId: true,
          anchorMessageId: true,
        },
      }),
    };
    const r = await fusionnerSujets(c.db, {
      subjectId: ancien.subjectId,
      autreId: recent.subjectId,
    });

    const annule = await annulerFusion(c.db, r.eventId);

    expect(annule).toEqual({ subjectId: recent.subjectId, messages: 1 });
    const sans = <T extends { updatedAt: Date; lastActivityAt: Date | null }>({
      updatedAt: _u,
      lastActivityAt: _l,
      ...reste
    }: T) => reste;
    expect(
      sans(
        await prisma.subject.findUniqueOrThrow({
          where: { id: recent.subjectId },
        }),
      ),
    ).toEqual(sans(avant.recent));
    expect(
      sans(
        await prisma.subject.findUniqueOrThrow({
          where: { id: ancien.subjectId },
        }),
      ),
    ).toEqual(sans(avant.ancien));
    expect(
      (await c.db.message.findFirstOrThrow({ where: { id: m2.id } })).subjectId,
    ).toBe(recent.subjectId);
    expect(
      (await c.db.message.findFirstOrThrow({ where: { id: m1.id } })).subjectId,
    ).toBe(ancien.subjectId);
    expect(
      (await c.db.task.findFirstOrThrow({ where: { id: tache.id } })).subjectId,
    ).toBe(recent.subjectId);
    expect(
      await c.db.subjectConversation.findMany({
        orderBy: { conversationId: "asc" },
        select: {
          subjectId: true,
          conversationId: true,
          anchorMessageId: true,
        },
      }),
    ).toEqual(avant.liens);
    expect(
      (
        await c.db.conversation.findFirstOrThrow({
          where: { id: m2.conversationId },
        })
      ).actualiteSubjectId,
    ).toBe(recent.subjectId);
    // Une fusion annulée ne s'annule pas deux fois.
    await expect(annulerFusion(c.db, r.eventId)).rejects.toThrow(/déjà/);
  });
});

describe("les corrections se comptent (M31.13)", () => {
  it("détachements, fusions et « ce n'est pas lié » sur trente jours — une fusion annulée ne compte pas", async () => {
    const c = await compte();
    const { m1, ancien, recent } = await decor(c);
    expect(await getAccountCorrections(c.account.id)).toMatchObject({
      detachements: 0,
      fusions: 0,
      prochesEcartes: 0,
    });

    await ecarterProche(c.db, recent.subjectId);
    const f = await fusionnerSujets(c.db, {
      subjectId: ancien.subjectId,
      autreId: recent.subjectId,
    });
    await annulerFusion(c.db, f.eventId);
    await fusionnerSujets(c.db, {
      subjectId: ancien.subjectId,
      autreId: recent.subjectId,
    });
    await delierConversation(c.db, {
      subjectId: ancien.subjectId,
      conversationId: m1.conversationId,
    });

    expect(await getAccountCorrections(c.account.id)).toMatchObject({
      detachements: 1,
      fusions: 1,
      prochesEcartes: 1,
      reactivations: 0,
    });
  });
});
