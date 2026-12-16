import { describe, expect, it } from "vitest";
import {
  ChannelType,
  SubjectStatus,
  createAttachment,
  enrichSubjects,
  getSubjectDetail,
  closeSubject,
  ignoreConversation,
  ingestInboundEmail,
  ingestInboundWhatsApp,
  prisma,
  reactivateConversation,
  reopenSubject,
  tenantDb,
  validateSubject,
  delierConversation,
} from "../src/index";
import { ouvrirSujetSurConversation, ouvrirSujetSurMessage } from "./gestes";

// UN SUJET ET SES CONVERSATIONS — le lien d'inventaire ne fait rien entrer :
// un message arrive sans sujet, quel que soit l'état du sujet qui tient à sa
// conversation, et les pièces suivent leur message.

async function makeAccount(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Test", lastName: "User" },
  });
  const emailChannel = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "Boîte email",
      type: ChannelType.email,
      identifier: email,
    },
  });
  const waChannel = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "WhatsApp",
      type: ChannelType.whatsapp,
      identifier: "+33600000000",
    },
  });
  return { account, emailChannel, waChannel, db: tenantDb(account.id) };
}

function mailInto(
  db: ReturnType<typeof tenantDb>,
  channelId: string,
  externalId: string,
  content: string,
  subjectLine = "Livraison sauce blanche",
) {
  return ingestInboundEmail(db, {
    channelId,
    externalId,
    senderRaw: "karim@sogood.fr",
    subjectLine,
    content,
  });
}

function groupeInto(
  db: ReturnType<typeof tenantDb>,
  channelId: string,
  externalId: string,
  content: string,
) {
  return ingestInboundWhatsApp(db, {
    channelId,
    externalId,
    externalThreadId: "chantier@g.us",
    senderRaw: "33600000010@s.whatsapp.net",
    isGroup: true,
    content,
  });
}

describe("les pièces jointes suivent leur message dans le sujet", () => {
  async function filAvecPieces(email: string) {
    const { db, emailChannel } = await makeAccount(email);
    const { message } = await mailInto(db, emailChannel.id, "pj-1", "Ci-joint");
    // Comme à la réception : les pièces sont stockées AVANT qu'un sujet existe.
    for (const name of [
      "devis.pdf",
      "cockpit.xlsx",
      "logo.png",
      "contrat.docx",
    ]) {
      await createAttachment(db, {
        messageId: message.id,
        subjectId: null,
        name,
        mimeType: null,
        storageKey: `accounts/test/attachments/${email}-${name}`,
        fileSize: 10,
      });
    }
    return { db, message };
  }

  it("ouvrir un sujet sur le fil rattache aussi les pièces déjà stockées", async () => {
    const { db, message } = await filAvecPieces("pj-sweep@test.fr");
    const subject = await ouvrirSujetSurConversation(
      db,
      message.conversationId,
    );

    const pieces = await db.attachment.findMany({
      where: { messageId: message.id },
    });
    expect(pieces).toHaveLength(4);
    expect(pieces.map((p) => p.subjectId)).toEqual(Array(4).fill(subject.id));

    const detail = await getSubjectDetail(db, subject.id);
    expect(detail?.attachments).toHaveLength(4);
    const [enrichi] = await enrichSubjects(db, [subject]);
    expect(enrichi?.attachmentCount).toBe(4);
  });

  it("l'onglet Documents lit le sujet du MESSAGE, même si la pièce a dérivé", async () => {
    const { db, message } = await filAvecPieces("pj-derive@test.fr");
    const subject = await ouvrirSujetSurConversation(
      db,
      message.conversationId,
    );
    // L'état laissé en production par l'ancien balayage : le message est dans
    // le sujet, ses pièces ne le savent pas.
    await prisma.attachment.updateMany({
      where: { messageId: message.id },
      data: { subjectId: null },
    });

    expect((await getSubjectDetail(db, subject.id))?.attachments).toHaveLength(
      4,
    );
    const [enrichi] = await enrichSubjects(db, [subject]);
    expect(enrichi?.attachmentCount).toBe(4);
  });

  it("détacher le fil retire les pièces du sujet", async () => {
    const { db, message } = await filAvecPieces("pj-detache@test.fr");
    const subject = await ouvrirSujetSurConversation(
      db,
      message.conversationId,
    );
    await delierConversation(db, {
      subjectId: subject.id,
      conversationId: message.conversationId,
    });

    const pieces = await db.attachment.findMany({
      where: { messageId: message.id },
    });
    expect(pieces.every((p) => p.subjectId === null)).toBe(true);
    expect((await getSubjectDetail(db, subject.id))?.attachments).toHaveLength(
      0,
    );
  });
});

describe("rien n'entre d'office dans un sujet", () => {
  it("e-mail : la suite d'un fil qu'un sujet porte arrive sans sujet, et ne le rouvre pas", async () => {
    const { db, emailChannel } = await makeAccount("mail-suite@test.fr");
    const first = await mailInto(db, emailChannel.id, "i1", "Bonjour");
    const subject = await ouvrirSujetSurConversation(
      db,
      first.message.conversationId,
    );
    await closeSubject(db, subject.id);

    const reply = await mailInto(
      db,
      emailChannel.id,
      "i2",
      "Relance",
      "Re: Livraison sauce blanche",
    );
    expect(reply.message.subjectId).toBeNull();
    const still = await db.subject.findFirst({ where: { id: subject.id } });
    expect(still?.status).toBe(SubjectStatus.closed);
  });

  it("groupe : valider puis rouvrir le sujet ne touche pas au lien, et un message entre sans sujet", async () => {
    const { db, waChannel } = await makeAccount("wa-close@test.fr");
    const m1 = await groupeInto(db, waChannel.id, "k1", "Bonjour");
    const m2 = await groupeInto(db, waChannel.id, "k2", "Encore");
    const subject = await ouvrirSujetSurMessage(db, m1.message.id);
    const liens = () =>
      db.subjectConversation.count({ where: { subjectId: subject.id } });
    expect(
      (await db.message.findFirst({ where: { id: m2.message.id } }))?.subjectId,
    ).toBe(subject.id);
    expect(await liens()).toBe(1);

    await validateSubject(db, subject.id);
    expect(await liens()).toBe(1);
    const m3 = await groupeInto(db, waChannel.id, "k3", "Après coup");
    expect(m3.message.subjectId).toBeNull();

    await reopenSubject(db, subject.id);
    expect(await liens()).toBe(1);
    const m4 = await groupeInto(db, waChannel.id, "k4", "Ça repart");
    expect(m4.message.subjectId).toBeNull();
  });

  it("ignorer un groupe laisse le sujet ouvert ; réactivé, ses messages entrent sans sujet", async () => {
    const { db, waChannel } = await makeAccount("wa-pause@test.fr");
    const m1 = await groupeInto(db, waChannel.id, "p1", "Bonjour");
    const subject = await ouvrirSujetSurMessage(db, m1.message.id);

    await ignoreConversation(db, m1.message.conversationId);
    const stillOpen = await db.subject.findFirst({ where: { id: subject.id } });
    expect(stillOpen?.status).toBe(SubjectStatus.open);

    await reactivateConversation(db, m1.message.conversationId);
    const m3 = await groupeInto(db, waChannel.id, "p3", "De retour");
    expect(m3.message.subjectId).toBeNull();
  });
});
