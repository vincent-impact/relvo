import { describe, expect, it } from "vitest";
import {
  MessageDirection,
  MessageStatus,
  SubjectStatus,
  createMessage,
  createSubject,
  createTask,
  getConversationThread,
  ingestInboundEmail,
  ingestOutboundEmail,
  normalizeSubjectLine,
  prisma,
  tenantDb,
  updateSubjectStatus,
} from "../src/index";
import { ouvrirSujetSurMessage } from "./gestes";

// Ingestion email entrante (M5) — deux garanties qui portent tout le flux :
//   1. un email reçu devient un Message ORPHELIN (« Sans sujet ») ;
//   2. un webhook rejoué (même channelId + externalId) ne crée pas de doublon.
// Le mapper payload→entrée est testé côté apps/web (fonction pure) ; ici on
// vérifie le comportement en base, invérifiable en mock (contrainte unique).

async function makeAccountWithChannel(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Test", lastName: "User" },
  });
  const channel = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "Boîte email",
      type: "email",
      identifier: email,
    },
  });
  return { account, channel, db: tenantDb(account.id) };
}

describe("ingestInboundEmail (M5)", () => {
  it("crée un Message orphelin (« Sans sujet »)", async () => {
    const { channel, db } = await makeAccountWithChannel("in@test.fr");

    const { message, created } = await ingestInboundEmail(db, {
      channelId: channel.id,
      externalId: "unipile-email-1",
      senderRaw: "karim@sogood.fr",
      subjectLine: "Livraison sauce blanche",
      content: "Bonjour, la livraison arrive jeudi.",
    });

    expect(created).toBe(true);
    expect(message.subjectId).toBeNull();
    expect(message.direction).toBe(MessageDirection.incoming);
    expect(message.status).toBe(MessageStatus.received);
    expect(message.externalId).toBe("unipile-email-1");
    expect(message.senderRaw).toBe("karim@sogood.fr");
    expect(message.receivedAt).not.toBeNull();
  });

  it("est idempotent : un webhook rejoué ne duplique pas le message", async () => {
    const { channel, db } = await makeAccountWithChannel("dup@test.fr");
    const input = {
      channelId: channel.id,
      externalId: "unipile-email-2",
      subjectLine: "Relance",
      content: "Rappel",
    };

    const first = await ingestInboundEmail(db, input);
    const second = await ingestInboundEmail(db, input);

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(second.message.id).toBe(first.message.id);
    expect(await db.message.count()).toBe(1);
  });

  it("isole par canal : même externalId sur deux canaux = deux messages", async () => {
    const { account, channel, db } =
      await makeAccountWithChannel("iso@test.fr");
    const channel2 = await prisma.channel.create({
      data: {
        accountId: account.id,
        name: "Boîte 2",
        type: "email",
        identifier: "iso2@test.fr",
      },
    });

    await ingestInboundEmail(db, {
      channelId: channel.id,
      externalId: "shared-id",
      content: "A",
    });
    const second = await ingestInboundEmail(db, {
      channelId: channel2.id,
      externalId: "shared-id",
      content: "B",
    });

    expect(second.created).toBe(true);
    expect(await db.message.count()).toBe(2);
  });
});

// Qui a écrit, et où lui répondre : chaque message garde le nom qu'il PORTE
// à côté de son adresse — la fiche liée, elle, est choisie d'après l'adresse
// seule, et une adresse partagée la fait mentir.
describe("l'expéditeur d'un e-mail et l'adresse où lui répondre", () => {
  it("deux noms sur une même adresse : chaque message garde le sien, sous la fiche liée à l'adresse", async () => {
    const { account, channel, db } =
      await makeAccountWithChannel("partage@test.fr");
    // L'adresse d'accueil d'un fournisseur, rangée sous la fiche de Julie.
    const julie = await prisma.contact.create({
      data: {
        accountId: account.id,
        firstName: "Julie",
        lastName: "Martin",
        email: "contact@sogood.fr",
        sourceActor: "user",
      },
    });
    const commun = {
      channelId: channel.id,
      senderRaw: "contact@sogood.fr",
      recipients: ["partage@test.fr", "chantier@exemple.fr"],
      externalThreadId: "fil-partage",
      subjectLine: "Fwd: Devis cuisine",
    };
    const { message: un } = await ingestInboundEmail(db, {
      ...commun,
      externalId: "partage-1",
      senderName: "Julie Martin",
      content: "Voici le devis.",
    });
    const { message: deux } = await ingestInboundEmail(db, {
      ...commun,
      externalId: "partage-2",
      senderName: "Karim Benali",
      content: "Je reprends le dossier. Karim",
    });
    // La fiche liée vient de l'adresse : la même pour les deux.
    expect(un.senderContactId).toBe(julie.id);
    expect(deux.senderContactId).toBe(julie.id);
    expect(deux.conversationId).toBe(un.conversationId);

    const fil = await getConversationThread(db, un.conversationId);
    // Le nom que chaque message porte reste lisible, à côté de son adresse.
    expect(
      fil.messages.map((m) => [m.senderOwnName, m.senderRaw, m.replyTo]),
    ).toEqual([
      ["Julie Martin", "contact@sogood.fr", null],
      ["Karim Benali", "contact@sogood.fr", null],
    ]);
  });

  it("garde `Reply-To` quand il désigne une autre adresse que l'expéditeur, et seulement alors", async () => {
    const { channel, db } = await makeAccountWithChannel("liste@test.fr");
    const { message: deListe } = await ingestInboundEmail(db, {
      channelId: channel.id,
      externalId: "liste-1",
      senderRaw: "equipe@chantier.fr",
      senderName: "Karim Benali via Équipe",
      replyToRaw: " Karim@SoGood.fr ",
      replyToName: "Karim Benali",
      recipients: ["liste@test.fr", "equipe@chantier.fr"],
      externalThreadId: "fil-liste",
      subjectLine: "Planning de la semaine",
      content: "Le planning est en pièce jointe.",
    });
    expect(deListe.replyToRaw).toBe("karim@sogood.fr");
    expect(deListe.replyToName).toBe("Karim Benali");

    // La plupart des e-mails répètent leur expéditeur dans `Reply-To` : rien à garder.
    const { message: banal } = await ingestInboundEmail(db, {
      channelId: channel.id,
      externalId: "liste-2",
      senderRaw: "julie@sogood.fr",
      senderName: "Julie Martin",
      replyToRaw: "Julie@SoGood.fr",
      replyToName: "Julie Martin",
      recipients: ["liste@test.fr", "equipe@chantier.fr"],
      externalThreadId: "fil-liste",
      subjectLine: "Re: Planning de la semaine",
      content: "Bien reçu.",
    });
    expect(banal.replyToRaw).toBeNull();
    expect(banal.replyToName).toBeNull();

    const fil = await getConversationThread(db, deListe.conversationId);
    expect(fil.messages.map((m) => m.replyTo)).toEqual([
      { raw: "karim@sogood.fr", name: "Karim Benali" },
    ]);
  });
});

describe("normalizeSubjectLine", () => {
  it("retire les préfixes de réponse/transfert, même répétés et multilingues", () => {
    const base = "livraison sauce blanche";
    expect(normalizeSubjectLine("Livraison sauce blanche")).toBe(base);
    expect(normalizeSubjectLine("Re: Livraison sauce blanche")).toBe(base);
    expect(normalizeSubjectLine("RE: RE: Livraison sauce blanche")).toBe(base);
    expect(normalizeSubjectLine("Ré : Livraison sauce blanche")).toBe(base);
    expect(normalizeSubjectLine("Fwd: Livraison sauce blanche")).toBe(base);
    expect(normalizeSubjectLine("TR: Livraison sauce blanche")).toBe(base);
    expect(normalizeSubjectLine("Re[2]: Livraison sauce blanche")).toBe(base);
  });
});

// Un e-mail envoyé DEPUIS UN CLIENT DE MESSAGERIE (M7, suite de la tranche 11) :
// l'agrégateur le rejoue en `mail_sent`. Il entre comme un envoi, dans la
// même conversation, sans sujet : la lecture le rangera ; l'écho
// d'un envoi depuis Relvo, en base sous sa référence de suivi, ne se duplique
// jamais ; un e-mail que le dirigeant écrit le premier ouvre sa conversation.
describe("ingestOutboundEmail — l'e-mail envoyé depuis un client de messagerie", () => {
  it("rejoint la conversation de son destinataire, sans sujet : la lecture le rangera", async () => {
    const { channel, db } = await makeAccountWithChannel("out@test.fr");
    const { message: entrant } = await ingestInboundEmail(db, {
      channelId: channel.id,
      externalId: "in-1",
      senderRaw: "karim@sogood.fr",
      senderName: "Karim Benali",
      recipients: ["out@test.fr"],
      subjectLine: "Rupture sauce blanche",
      content: "On vous remplace la SB-200 par la SB-210 ?",
    });
    const subject = await ouvrirSujetSurMessage(db, entrant.id);

    const { message, created } = await ingestOutboundEmail(db, {
      channelId: channel.id,
      externalId: "sent-gmail-1",
      origin: "external",
      recipients: ["karim@sogood.fr"],
      subjectLine: "Re: Rupture sauce blanche",
      content: "OK pour la SB-210, livrez-la jeudi.",
    });
    expect(created).toBe(true);
    expect(message?.direction).toBe(MessageDirection.outgoing);
    expect(message?.status).toBe(MessageStatus.sent);
    expect(message?.conversationId).toBe(entrant.conversationId);
    expect(message?.subjectId).toBeNull();
    expect(message?.recipientContactId).toBe(subject.contactIds[0]);
    expect(await db.conversation.count()).toBe(1);
  });

  it("ne duplique jamais l'écho d'un envoi fait depuis Relvo, ni un rejeu, ni un envoi de l'agrégateur inconnu", async () => {
    const { channel, db } = await makeAccountWithChannel("echo@test.fr");
    const { message: entrant } = await ingestInboundEmail(db, {
      channelId: channel.id,
      externalId: "in-1",
      senderRaw: "karim@sogood.fr",
      recipients: ["echo@test.fr"],
      subjectLine: "Rupture sauce blanche",
      content: "Bonjour",
    });
    const subject = await ouvrirSujetSurMessage(db, entrant.id);
    // Un envoi depuis Relvo : en base sous la référence de suivi de l'agrégateur.
    await createMessage(db, {
      channelId: channel.id,
      direction: MessageDirection.outgoing,
      subjectId: subject.id,
      recipientContactId: subject.contactIds[0],
      recipients: ["karim@sogood.fr"],
      externalId: "tracking-relvo",
      subjectLine: "Re: Rupture sauce blanche",
      content: "Oui",
    });
    const echo = await ingestOutboundEmail(db, {
      channelId: channel.id,
      externalId: "email-id-of-echo",
      trackingId: "tracking-relvo",
      origin: "unipile",
      recipients: ["karim@sogood.fr"],
      subjectLine: "Re: Rupture sauce blanche",
      content: "Oui",
    });
    expect(echo.created).toBe(false);
    expect(echo.message?.externalId).toBe("tracking-relvo");
    // Parti par l'agrégateur sans que Relvo le connaisse : rien n'est inventé.
    const inconnu = await ingestOutboundEmail(db, {
      channelId: channel.id,
      externalId: "email-id-unknown",
      trackingId: "tracking-unknown",
      origin: "unipile",
      recipients: ["karim@sogood.fr"],
      subjectLine: "Re: Rupture sauce blanche",
      content: "?",
    });
    expect(inconnu.created).toBe(false);
    expect(inconnu.message).toBeNull();
    const once = await ingestOutboundEmail(db, {
      channelId: channel.id,
      externalId: "sent-gmail-2",
      origin: "external",
      recipients: ["karim@sogood.fr"],
      subjectLine: "Re: Rupture sauce blanche",
      content: "À jeudi",
    });
    const twice = await ingestOutboundEmail(db, {
      channelId: channel.id,
      externalId: "sent-gmail-2",
      origin: "external",
      recipients: ["karim@sogood.fr"],
      subjectLine: "Re: Rupture sauce blanche",
      content: "À jeudi",
    });
    expect(once.created).toBe(true);
    expect(twice.created).toBe(false);
    expect(await db.message.count()).toBe(3);
  });

  it("un e-mail que le dirigeant écrit le premier ouvre sa conversation, orpheline", async () => {
    const { channel, db } = await makeAccountWithChannel("first@test.fr");
    const { message, created } = await ingestOutboundEmail(db, {
      channelId: channel.id,
      externalId: "sent-gmail-3",
      origin: "external",
      recipients: ["plombier@exemple.fr", "first@test.fr"],
      subjectLine: "Fuite en cuisine",
      content: "Bonjour, pouvez-vous passer cette semaine ?",
    });
    expect(created).toBe(true);
    expect(message?.subjectId).toBeNull();
    expect(message?.status).toBe(MessageStatus.sent);
    const conversation = await db.conversation.findFirstOrThrow({
      where: { id: message!.conversationId },
    });
    // Notre propre adresse ne fait jamais partie du set : la réponse du
    // plombier retombera dans cette même conversation.
    expect(conversation.participantsRaw).toEqual(["plombier@exemple.fr"]);
    expect(conversation.interlocutorRaw).toBe("plombier@exemple.fr");
    // La réponse arrive : même conversation, le fil est entier pour le tri.
    const { message: reponse } = await ingestInboundEmail(db, {
      channelId: channel.id,
      externalId: "in-plombier",
      senderRaw: "plombier@exemple.fr",
      recipients: ["first@test.fr"],
      subjectLine: "Re: Fuite en cuisine",
      content: "Jeudi 9h ?",
    });
    expect(reponse.conversationId).toBe(message!.conversationId);
  });
});
