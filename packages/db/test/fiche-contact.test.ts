import { describe, expect, it } from "vitest";
import {
  completeContact,
  completeContactByRelvo,
  createActivity,
  createChannel,
  createContact,
  createSubject,
  ficheDuContact,
  prisma,
  setContactActivities,
  tenantDb,
  updateContact,
} from "../src/index";

// LA FICHE D'UN CONTACT (M44.7) : elle mène à ses conversations — celles où il
// est seul en face du dirigeant — et à ses sujets en cours ; elle dit d'où il
// écrit. Elle ne lit aucun message.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  const db = tenantDb(account.id);
  const comptoir = await createActivity(db, {
    name: "Le Comptoir",
    color: "teal",
  });
  const boite = await createChannel(db, {
    name: "contact@",
    type: "email",
    identifier: "contact@comptoir.test",
  });
  const whatsapp = await createChannel(db, {
    name: "WhatsApp",
    type: "whatsapp",
    identifier: "+33600000002",
  });
  const hugo = await createContact(db, {
    firstName: "Hugo",
    lastName: "Baron",
    company: "Atelier Lumen",
    email: "contact@atelier-lumen.test",
    additionalEmails: ["hugo.baron@exemple.test"],
    phone: "06 12 34 56 78",
  });
  await setContactActivities(db, {
    contactId: hugo.id,
    activityIds: [comptoir.id],
  });
  let n = 0;
  const conversation = (
    channelId: string,
    type: "email_subject" | "whatsapp_direct" | "whatsapp_group",
    lastMessageAt: Date | null,
    extra: object,
  ) =>
    prisma.conversation.create({
      data: {
        accountId: account.id,
        channelId,
        type,
        key: `fiche-${++n}`,
        title: `Conversation ${n}`,
        lastMessageAt,
        ...extra,
      },
    });
  const recu = (
    conversationId: string,
    channelId: string,
    senderRaw: string,
    receivedAt: Date,
    senderContactId: string | null = hugo.id,
  ) =>
    prisma.message.create({
      data: {
        accountId: account.id,
        conversationId,
        channelId,
        senderContactId,
        senderRaw,
        direction: "incoming",
        content: "Bonjour",
        receivedAt,
      },
    });
  return { account, db, comptoir, boite, whatsapp, hugo, conversation, recu };
}

describe("la fiche d'un contact", () => {
  it("donne la fiche, ses activités, et rien d'autre tant qu'on n'a rien échangé", async () => {
    const { db, hugo, comptoir } = await decor("fiche-contact-1@relvo.test");
    const fiche = await ficheDuContact(db, hugo.id);
    expect(fiche!.contact).toMatchObject({
      firstName: "Hugo",
      lastName: "Baron",
      company: "Atelier Lumen",
      email: "contact@atelier-lumen.test",
      additionalEmails: ["hugo.baron@exemple.test"],
      relvoNote: null,
      notes: null,
    });
    expect(fiche!.activites).toEqual([
      { id: comptoir.id, name: "Le Comptoir", color: "teal" },
    ]);
    expect(fiche!.conversations).toEqual([]);
    expect(fiche!.ecritDe).toBeNull();
    expect(fiche!.sujets).toEqual([]);
  });

  it("mène à ses conversations — les siennes seulement —, la plus récente d'abord", async () => {
    const { db, hugo, boite, whatsapp, conversation } = await decor(
      "fiche-contact-2@relvo.test",
    );
    const autre = await createContact(db, { lastName: "Benali" });
    const mail = await conversation(
      boite.id,
      "email_subject",
      new Date("2026-12-13T09:00:00Z"),
      { contactId: hugo.id, contactIds: [hugo.id] },
    );
    const wa = await conversation(
      whatsapp.id,
      "whatsapp_direct",
      new Date("2026-12-15T09:00:00Z"),
      { contactId: hugo.id },
    );
    // Un fil à plusieurs, un groupe, la conversation d'un autre : pas les siennes.
    await conversation(boite.id, "email_subject", new Date(), {
      contactIds: [hugo.id, autre.id],
    });
    await conversation(whatsapp.id, "whatsapp_group", new Date(), {});
    await conversation(boite.id, "email_subject", new Date(), {
      contactId: autre.id,
      contactIds: [autre.id],
    });

    const fiche = await ficheDuContact(db, hugo.id);
    expect(fiche!.conversations).toEqual([
      {
        id: wa.id,
        canal: "whatsapp",
        boite: "WhatsApp",
        lastMessageAt: new Date("2026-12-15T09:00:00Z"),
      },
      {
        id: mail.id,
        canal: "email",
        boite: "contact@comptoir.test",
        lastMessageAt: new Date("2026-12-13T09:00:00Z"),
      },
    ]);
  });

  it("dit d'où il écrit : la coordonnée de la fiche qui a envoyé son dernier message", async () => {
    const { db, hugo, boite, whatsapp, conversation, recu } = await decor(
      "fiche-contact-3@relvo.test",
    );
    const mail = await conversation(boite.id, "email_subject", null, {
      contactId: hugo.id,
    });
    await recu(
      mail.id,
      boite.id,
      "Hugo.Baron@exemple.test",
      new Date("2026-12-10T09:00:00Z"),
    );
    expect((await ficheDuContact(db, hugo.id))!.ecritDe).toBe(
      "hugo.baron@exemple.test",
    );

    // Puis il écrit de son téléphone : le numéro de la fiche, quelle que soit son écriture.
    const wa = await conversation(whatsapp.id, "whatsapp_direct", null, {
      contactId: hugo.id,
    });
    await recu(
      wa.id,
      whatsapp.id,
      "+33612345678",
      new Date("2026-12-12T09:00:00Z"),
    );
    expect((await ficheDuContact(db, hugo.id))!.ecritDe).toBe("06 12 34 56 78");

    // D'une adresse que la fiche ne porte pas : rien n'est désigné.
    await recu(
      mail.id,
      boite.id,
      "inconnue@ailleurs.test",
      new Date("2026-12-14T09:00:00Z"),
    );
    expect((await ficheDuContact(db, hugo.id))!.ecritDe).toBeNull();
  });

  it("liste ses sujets en cours, pas ceux qui sont terminés ou à la corbeille", async () => {
    const { db, hugo, comptoir } = await decor("fiche-contact-4@relvo.test");
    const autre = await createContact(db, { lastName: "Benali" });
    const sujet = (title: string, contactIds: string[]) =>
      createSubject(db, { title, activityId: comptoir.id, contactIds });
    const nimes = await sujet("Ouverture Nîmes", [hugo.id]);
    const enseigne = await sujet("Enseigne", [autre.id, hugo.id]);
    const fini = await sujet("Devis de mars", [hugo.id]);
    const jete = await sujet("Relance", [hugo.id]);
    await sujet("Sans lui", [autre.id]);
    await db.subject.updateMany({
      where: { id: fini.id },
      data: { status: "validated" },
    });
    await db.subject.updateMany({
      where: { id: jete.id },
      data: { status: "closed" },
    });
    await db.subject.updateMany({
      where: { id: nimes.id },
      data: { lastActivityAt: new Date("2026-12-18T09:00:00Z") },
    });
    await db.subject.updateMany({
      where: { id: enseigne.id },
      data: { lastActivityAt: new Date("2026-12-10T09:00:00Z") },
    });

    const fiche = await ficheDuContact(db, hugo.id);
    expect(fiche!.sujets.map((s) => s.title)).toEqual([
      "Ouverture Nîmes",
      "Enseigne",
    ]);
  });

  it("ne lit pas la fiche d'un autre compte", async () => {
    const a = await decor("fiche-contact-5@relvo.test");
    const b = await decor("fiche-contact-6@relvo.test");
    expect(await ficheDuContact(b.db, a.hugo.id)).toBeNull();
  });
});

// LE RÔLE, CORRIGÉ PAR LE DIRIGEANT (M44.8) : sa correction l'emporte sur ce
// que Relvo écrirait ensuite.
describe("le dirigeant corrige le rôle d'un contact", () => {
  const lu = {
    firstName: "Hugo",
    lastName: "Baron",
    company: "Atelier Lumen",
    role: "customer" as const,
  };
  const role = async (db: ReturnType<typeof tenantDb>, id: string) =>
    (await db.contact.findFirst({ where: { id }, select: { role: true } }))!
      .role;

  it("un contact créé à la main naît sans rôle, ou avec celui qu'on lui donne", async () => {
    const { db } = await decor("fiche-contact-7@relvo.test");
    const sans = await createContact(db, { lastName: "Sans" });
    const avec = await createContact(db, {
      lastName: "Avec",
      role: "partner",
    });
    expect(sans.role).toBeNull();
    expect(avec.role).toBe("partner");
  });

  it("le rôle qu'il pose tient : Relvo ne le récrit pas", async () => {
    const { db, hugo } = await decor("fiche-contact-8@relvo.test");
    await updateContact(db, hugo.id, { role: "supplier" });
    await completeContactByRelvo(db, hugo.id, lu);
    expect(await role(db, hugo.id)).toBe("supplier");
  });

  it("« aucun de ceux-là » tient aussi — c'est `other`, pas l'absence de rôle", async () => {
    const { db, hugo } = await decor("fiche-contact-9@relvo.test");
    await updateContact(db, hugo.id, { role: "other" });
    await completeContactByRelvo(db, hugo.id, lu);
    expect(await role(db, hugo.id)).toBe("other");
  });

  it("ne rien dire du rôle n'y touche pas", async () => {
    const { db, hugo } = await decor("fiche-contact-10@relvo.test");
    await updateContact(db, hugo.id, { role: "supplier" });
    await updateContact(db, hugo.id, { company: "Lumen" });
    expect(await role(db, hugo.id)).toBe("supplier");
  });

  it("compléter une fiche créée par Relvo la vérifie, avec le rôle corrigé", async () => {
    const { db } = await decor("fiche-contact-11@relvo.test");
    const auto = await createContact(db, {
      lastName: "PackPlus",
      sourceActor: "ai",
    });
    await completeContactByRelvo(db, auto.id, { ...lu, lastName: "PackPlus" });
    expect(await role(db, auto.id)).toBe("customer");
    const verifiee = await completeContact(db, auto.id, { role: "supplier" });
    expect(verifiee).toMatchObject({ status: "complete", role: "supplier" });
    await completeContactByRelvo(db, auto.id, { ...lu, lastName: "PackPlus" });
    expect(await role(db, auto.id)).toBe("supplier");
  });
});
