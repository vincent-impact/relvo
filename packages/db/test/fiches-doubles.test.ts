import { describe, expect, it } from "vitest";
import {
  Actor,
  EVENT_TYPES,
  completeContact,
  createContact,
  createSubject,
  fondreLesFichesEnDouble,
  ingestInboundWhatsApp,
  listerFichesEnDouble,
  memePersonne,
  prisma,
  tenantDb,
} from "../src/index";

// DEUX FICHES POUR UNE PERSONNE se fondent en une : elles partagent un numéro
// ou une adresse, et leurs noms ne se contredisent pas. Un numéro partagé seul
// — deux collègues derrière le même standard — ne suffit jamais.

async function compte(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Test", lastName: "User" },
  });
  await prisma.folder.create({
    data: {
      accountId: account.id,
      name: "Général",
      slug: "general",
      isDefault: true,
    },
  });
  const whatsapp = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "WhatsApp",
      type: "whatsapp",
      identifier: "+33600000000",
    },
  });
  return { account, whatsapp, db: tenantDb(account.id) };
}

const relvo = { sourceActor: Actor.ai } as const;
const main = { sourceActor: Actor.user } as const;

describe("la même personne ?", () => {
  const nom = (firstName: string | null, lastName: string) => ({
    firstName,
    lastName,
  });
  const tel = ["t:33612345678"];
  const mail = ["e:karim@sogood.fr"];

  it("le même nom, ou l'un qui reprend l'autre, sous un repère partagé", () => {
    expect(
      memePersonne(nom("Karim", "Benali"), nom("Karim", "Benali"), tel),
    ).toBe(true);
    expect(memePersonne(nom(null, "Karim"), nom("Karim", "Benali"), tel)).toBe(
      true,
    );
    expect(
      memePersonne(nom("karim", "BENALI"), nom("Karim", "Bénali"), mail),
    ).toBe(true);
  });

  it("deux noms qui se contredisent restent deux personnes, même numéro, même adresse", () => {
    expect(
      memePersonne(nom("Karim", "Benali"), nom("Sonia", "Benali"), tel),
    ).toBe(false);
    expect(
      memePersonne(nom("Karim", "Benali"), nom("Lucie", "Morel"), mail),
    ).toBe(false);
  });

  it("rien de partagé : jamais la même personne, quel que soit le nom", () => {
    expect(
      memePersonne(nom("Karim", "Benali"), nom("Karim", "Benali"), []),
    ).toBe(false);
  });

  it("un nom provisoire s'accorde quand il n'est que le repère partagé", () => {
    // Le numéro tient lieu de nom, et c'est le numéro partagé.
    expect(
      memePersonne(nom(null, "+33 6 12 34 56 78"), nom("Karim", "Benali"), tel),
    ).toBe(true);
    // L'adresse tient lieu de nom, les fiches partagent une adresse.
    expect(
      memePersonne(nom(null, "karim@sogood.fr"), nom("Karim", "Benali"), mail),
    ).toBe(true);
    // Nommée par son adresse, elle ne partage qu'un standard : à part.
    expect(
      memePersonne(nom(null, "contact@sogood.fr"), nom("Karim", "Benali"), tel),
    ).toBe(false);
  });
});

describe("fondre les fiches en double", () => {
  it("le même numéro écrit de deux façons : la fiche vérifiée garde tout, l'autre disparaît", async () => {
    const c = await compte("double-numero@test.fr");
    const { db } = c;
    const saisie = await createContact(db, {
      ...main,
      firstName: "Yass",
      lastName: "Dada",
      phone: "06 12 34 56 78",
    });
    const lue = await createContact(db, {
      ...relvo,
      lastName: "Yass",
      phone: "+33612345678",
      company: "Dada Frères",
    });
    // L'état d'avant la comparaison par les chiffres : le fil et ses messages
    // tiennent à la fiche que Relvo a créée.
    const { message } = await ingestInboundWhatsApp(db, {
      channelId: c.whatsapp.id,
      externalId: "double-1",
      externalThreadId: "chat-double",
      senderRaw: "+33612345678",
      senderName: "Yass",
      content: "Bonjour",
      receivedAt: new Date(Date.now() - 5 * 60_000),
    });
    await prisma.message.update({
      where: { id: message.id },
      data: { senderContactId: lue.id },
    });
    await prisma.conversation.update({
      where: { id: message.conversationId! },
      data: { contactId: lue.id },
    });
    const sujet = await createSubject(db, { title: "Règlement" });
    await prisma.subject.update({
      where: { id: sujet.id },
      data: { contactIds: [lue.id, saisie.id] },
    });

    const vu = await listerFichesEnDouble(db);
    expect(vu.groupes).toHaveLength(1);
    expect(vu.groupes[0]).toMatchObject({
      gardeeId: saisie.id,
      fonduesIds: [lue.id],
      par: ["numero"],
      messages: 1,
    });
    // Lister n'écrit rien.
    expect(await db.contact.count()).toBe(2);

    const fait = await fondreLesFichesEnDouble(db);
    expect(fait.groupes).toHaveLength(1);

    const fiches = await db.contact.findMany();
    expect(fiches).toHaveLength(1);
    expect(fiches[0]).toMatchObject({
      id: saisie.id,
      firstName: "Yass",
      lastName: "Dada",
      phone: "06 12 34 56 78",
      // Le même numéro n'est pas porté deux fois.
      additionalPhones: [],
      // Ce qui manquait à la fiche gardée lui vient de l'autre.
      company: "Dada Frères",
      status: "complete",
    });
    const m = await db.message.findFirstOrThrow({ where: { id: message.id } });
    expect(m.senderContactId).toBe(saisie.id);
    const conv = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId! },
    });
    expect(conv.contactId).toBe(saisie.id);
    const s = await db.subject.findFirstOrThrow({ where: { id: sujet.id } });
    expect(s.contactIds).toEqual([saisie.id]);

    // Le journal garde la ligne entière de la fiche fondue, et ce qui la désignait.
    const trace = await db.eventLog.findFirstOrThrow({
      where: { eventType: EVENT_TYPES.contactsMerged },
    });
    expect(trace.entityId).toBe(saisie.id);
    expect(trace.actor).toBe(Actor.system);
    const meta = trace.metadata as {
      fondues: { id: string; lastName: string }[];
      messages: { contactId: string; signes: string[] }[];
      sujets: { id: string; contactIds: string[] }[];
    };
    expect(meta.fondues).toHaveLength(1);
    expect(meta.fondues[0]).toMatchObject({ id: lue.id, lastName: "Yass" });
    expect(meta.messages[0]).toMatchObject({
      contactId: lue.id,
      signes: [message.id],
    });
    expect(meta.sujets[0]!.contactIds).toEqual([lue.id, saisie.id]);

    // Une seconde passe ne trouve plus rien.
    expect((await fondreLesFichesEnDouble(db)).groupes).toHaveLength(0);
  });

  it("deux collègues derrière le même standard restent deux fiches, et se comptent", async () => {
    const { db } = await compte("double-standard@test.fr");
    await createContact(db, {
      ...relvo,
      firstName: "Karim",
      lastName: "Benali",
      email: "karim@sogood.fr",
      phone: "01 23 45 67 89",
    });
    await createContact(db, {
      ...relvo,
      firstName: "Lucie",
      lastName: "Morel",
      email: "lucie@sogood.fr",
      phone: "+33123456789",
    });
    const fait = await fondreLesFichesEnDouble(db);
    expect(fait.groupes).toHaveLength(0);
    expect(fait.ecartees).toBe(1);
    expect(await db.contact.count()).toBe(2);
  });

  it("la même adresse, le même nom : une fiche, qui réunit les adresses et les numéros", async () => {
    const { db } = await compte("double-adresse@test.fr");
    const premiere = await createContact(db, {
      ...relvo,
      firstName: "Sophie",
      lastName: "Lambert",
      email: "Sophie@Moulins.fr",
    });
    const seconde = await createContact(db, {
      ...relvo,
      firstName: "Sophie",
      lastName: "Lambert",
      email: "sophie@moulins.fr",
      additionalEmails: ["s.lambert@gmail.com"],
      phone: "06 11 22 33 44",
      notes: "Préfère le matin",
    });
    await fondreLesFichesEnDouble(db);
    const fiches = await db.contact.findMany();
    expect(fiches).toHaveLength(1);
    expect(fiches[0]).toMatchObject({
      // Aucune n'est vérifiée : la plus ancienne reste.
      id: premiere.id,
      email: "Sophie@Moulins.fr",
      additionalEmails: ["s.lambert@gmail.com"],
      phone: "06 11 22 33 44",
      notes: "Préfère le matin",
      status: "auto",
    });
    expect(fiches[0]!.id).not.toBe(seconde.id);
  });

  it("le nom : provisoire, il cède ; non vérifié, il se prolonge ; vérifié, il reste", async () => {
    const { db } = await compte("double-nom@test.fr");
    // Une fiche nommée par son numéro, puis la vraie.
    await createContact(db, {
      ...relvo,
      lastName: "+33 6 20 00 00 01",
      phone: "+33620000001",
    });
    await createContact(db, {
      ...relvo,
      firstName: "Aïcha",
      lastName: "Haddad",
      phone: "06 20 00 00 01",
    });
    // « Rachid », puis « Rachid Slimani » : aucune n'est vérifiée.
    await createContact(db, {
      ...relvo,
      lastName: "Rachid",
      phone: "06 20 00 00 02",
    });
    await createContact(db, {
      ...relvo,
      firstName: "Rachid",
      lastName: "Slimani",
      phone: "+33620000002",
    });
    // « Sofiane », vérifiée par le dirigeant, puis « Sofiane Kaci ».
    const sofiane = await createContact(db, {
      ...relvo,
      lastName: "Sofiane",
      phone: "06 20 00 00 03",
    });
    await completeContact(db, sofiane.id);
    await createContact(db, {
      ...relvo,
      firstName: "Sofiane",
      lastName: "Kaci",
      phone: "+33620000003",
    });

    const fait = await fondreLesFichesEnDouble(db);
    expect(fait.groupes).toHaveLength(3);
    const noms = (await db.contact.findMany({ orderBy: { createdAt: "asc" } }))
      .map((f) => [f.firstName, f.lastName].filter(Boolean).join(" "))
      .sort();
    expect(noms).toEqual(["Aïcha Haddad", "Rachid Slimani", "Sofiane"]);
  });

  it("un nom court qui réunirait deux personnes ne fond rien", async () => {
    const { db } = await compte("double-famille@test.fr");
    for (const [firstName, lastName] of [
      [null, "Dupont"],
      ["Marie", "Dupont"],
      ["Jean", "Dupont"],
    ] as const) {
      await createContact(db, {
        ...relvo,
        firstName,
        lastName,
        phone: "01 40 00 00 00",
      });
    }
    const fait = await fondreLesFichesEnDouble(db);
    expect(fait.groupes).toHaveLength(0);
    expect(fait.ecartees).toBe(3);
    expect(await db.contact.count()).toBe(3);
  });

  it("ne touche jamais aux fiches d'un autre compte", async () => {
    const a = await compte("double-a@test.fr");
    const b = await compte("double-b@test.fr");
    for (const { db } of [a, b]) {
      await createContact(db, {
        ...relvo,
        firstName: "Karim",
        lastName: "Benali",
        phone: "06 30 00 00 00",
      });
    }
    expect((await fondreLesFichesEnDouble(a.db)).groupes).toHaveLength(0);
    expect(await a.db.contact.count()).toBe(1);
    expect(await b.db.contact.count()).toBe(1);
  });
});
