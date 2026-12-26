import { describe, expect, it } from "vitest";
import {
  answerQuestion,
  blocageDe,
  createChannel,
  deleteChannel,
  dismissQuestion,
  etapeDePassage,
  EVENT_TYPES,
  filDUnePersonne,
  isDomainError,
  leverBlocageDeMessagerie,
  listOpenQuestions,
  noterBlocageDeMessagerie,
  noterLAncienCompteRetire,
  numeroDeLaMessagerie,
  passageDe,
  passagesEnRoute,
  passerWhatsAppAuServeur,
  prisma,
  proposerLePassageWhatsApp,
  recevoirWhatsAppEntrant,
  retirerLaPropositionDePassage,
  tenantDb,
  upsertChannelConfig,
  whatsappAPasser,
  whatsappAuPassage,
} from "../src/index";

// LE PASSAGE DE WHATSAPP AU SERVEUR DE L'ORGANISATION (M51.15). Ce que ce
// fichier tient : le passage se PROPOSE par une question que seule la liaison
// ferme ; à la bascule le canal change de fournisseur en gardant ses
// conversations, et leurs fils prennent les identifiants de WhatsApp — un
// message qui arrive ensuite par le serveur retombe dans sa conversation, sans
// doublon ; le même numéro, ou rien ; et la trace du passage survit à un
// blocage.

const NUMERO = "33600000001";
const COMPTE_AGREGATEUR = "acc-unipile-1";
const GROUPE_AGREGATEUR = "fil-opaque-du-groupe-01";
const GROUPE_WHATSAPP = "120363000000000001@g.us";

let n = 0;
async function compteAvecWhatsApp(identifier = `+${NUMERO}`) {
  n += 1;
  const account = await prisma.account.create({
    data: {
      email: `passage-${n}-${Date.now()}@relvo.test`,
      firstName: "Test",
      lastName: "User",
    },
  });
  const db = tenantDb(account.id);
  const channel = await createChannel(db, {
    name: "WhatsApp",
    type: "whatsapp",
    identifier,
  });
  await upsertChannelConfig(db, channel.id, {
    provider: "unipile",
    status: "connected",
  });
  await prisma.channelConfig.updateMany({
    where: { channelId: channel.id },
    data: { externalAccountId: `${COMPTE_AGREGATEUR}-${n}` },
  });
  return {
    account,
    db,
    channelId: channel.id,
    compte: `${COMPTE_AGREGATEUR}-${n}`,
  };
}

/** Un message du groupe et un message d'une personne, tels que l'agrégateur les a rangés. */
async function conversationsDAvant(
  db: ReturnType<typeof tenantDb>,
  channelId: string,
) {
  const groupe = await recevoirWhatsAppEntrant(db, {
    channelId,
    externalId: "msg-agregateur-groupe",
    externalThreadId: GROUPE_AGREGATEUR,
    senderRaw: "+33600000002",
    senderName: "Camille Durand",
    isGroup: true,
    content: "Le devis est prêt.",
    receivedAt: new Date(Date.now() - 5 * 60_000),
  });
  const personne = await recevoirWhatsAppEntrant(db, {
    channelId,
    externalId: "msg-agregateur-direct",
    externalThreadId: "fil-opaque-de-camille",
    senderRaw: "+33600000002",
    senderName: "Camille Durand",
    isGroup: false,
    content: "Vous l'avez reçu ?",
    receivedAt: new Date(Date.now() - 4 * 60_000),
  });
  if (groupe.ecartee || personne.ecartee) throw new Error("message écarté");
  return {
    groupe: groupe.message.conversationId,
    personne: personne.message.conversationId,
  };
}

const bascule = (channelId: string, plus = {}) => ({
  session: channelId,
  numero: NUMERO,
  groupes: [{ ancien: GROUPE_AGREGATEUR, neuf: GROUPE_WHATSAPP }],
  messages: [],
  depuis: new Date(Date.now() - 10 * 60_000),
  ...plus,
});

describe("les règles pures", () => {
  it("lit le numéro d'une messagerie dans le nom de son canal, et rien d'autre", () => {
    expect(numeroDeLaMessagerie("+33 6 00 00 00 01")).toBe("33600000001");
    expect(numeroDeLaMessagerie("33600000001")).toBe("33600000001");
    expect(numeroDeLaMessagerie("WhatsApp")).toBeNull();
    expect(numeroDeLaMessagerie("Vincent 0600000001")).toBeNull();
    expect(numeroDeLaMessagerie("12345")).toBeNull();
    expect(numeroDeLaMessagerie(null)).toBeNull();
  });

  it("nomme le fil d'une personne par son numéro, d'après la clé de sa conversation", () => {
    expect(filDUnePersonne("wa-direct:+33600000002")).toBe("33600000002@c.us");
    expect(filDUnePersonne("wa-direct:33600000002")).toBe("33600000002@c.us");
    // Sans numéro dans la clé, le fil reste ce qu'il était.
    expect(filDUnePersonne("wa-direct:thread:fil-opaque")).toBeNull();
    expect(filDUnePersonne("wa-direct:")).toBeNull();
    expect(filDUnePersonne("wa-group:120363000000000001@g.us")).toBeNull();
  });
});

describe("proposer le passage", () => {
  it("pose une question que le dirigeant ne peut ni répondre ni écarter", async () => {
    const { db, channelId } = await compteAvecWhatsApp();
    // L'agrégateur s'arrête : ce WhatsApp est à passer avant même qu'on le
    // lui propose. La question n'est plus une permission, c'est le rappel.
    expect(await whatsappAPasser(db)).toBe(channelId);
    expect(await whatsappAuPassage(db, channelId)).toMatchObject({
      etat: "a-relier",
    });

    const { question, deja, numero } = await proposerLePassageWhatsApp(
      db,
      channelId,
    );
    expect(deja).toBe(false);
    expect(numero).toBe(NUMERO);
    expect(question.originStep).toBe(etapeDePassage(channelId));
    // Elle dit jusqu'à quand.
    expect(question.text).toContain("avant le lundi 4 janvier");

    const [ouverte] = await listOpenQuestions(db);
    expect(ouverte).toMatchObject({
      passeWhatsApp: channelId,
      migreBoite: null,
      proposedAnswers: [{ key: "whatsapp" }],
    });
    expect(await whatsappAPasser(db)).toBe(channelId);
    expect(await whatsappAuPassage(db, channelId)).toEqual({
      id: channelId,
      numero: NUMERO,
      etat: "a-relier",
    });

    // Elle ne s'écarte pas : elle attend que WhatsApp soit relié.
    const refus = await dismissQuestion(db, question.id).catch((e) => e);
    expect(isDomainError(refus) && refus.code).toBe("INVALID_STATE");

    // Reproposée, la question ouverte n'est pas doublée.
    expect((await proposerLePassageWhatsApp(db, channelId)).deja).toBe(true);
    expect(
      await prisma.relvoQuestion.count({
        where: { originStep: etapeDePassage(channelId) },
      }),
    ).toBe(1);

    // Une réponse directe ne bascule rien : elle est notée, et la proposition
    // reste connue tant que l'agrégateur lit.
    const r = await answerQuestion(db, question.id, {
      key: "whatsapp",
      answer: "Relier WhatsApp à nouveau",
    });
    expect(r.outcome.kind).toBe("noted");
    expect(await whatsappAPasser(db)).toBe(channelId);
  });

  it("refuse un WhatsApp dont le numéro n'est pas connu", async () => {
    const { db, channelId } = await compteAvecWhatsApp("WhatsApp");
    const refus = await proposerLePassageWhatsApp(db, channelId).catch(
      (e) => e,
    );
    expect(isDomainError(refus) && refus.code).toBe("INVALID_STATE");
  });

  it("se retire : la question disparaît, l'agrégateur continue de lire — et le WhatsApp reste à passer", async () => {
    const { db, channelId } = await compteAvecWhatsApp();
    await proposerLePassageWhatsApp(db, channelId);
    expect(await retirerLaPropositionDePassage(db, channelId)).toEqual({
      retiree: true,
    });
    // La question s'en va ; le geste reste, l'agrégateur le sert encore.
    expect(await whatsappAPasser(db)).toBe(channelId);
    expect(await listOpenQuestions(db)).toEqual([]);
    expect(await retirerLaPropositionDePassage(db, channelId)).toEqual({
      retiree: false,
    });
    const config = await prisma.channelConfig.findUnique({
      where: { channelId },
    });
    expect(config).toMatchObject({ provider: "unipile", status: "connected" });
  });
});

describe("retirer la messagerie", () => {
  it("emporte la question qui attendait qu'elle soit reliée à nouveau — plus rien ne la fermerait", async () => {
    const { db, channelId } = await compteAvecWhatsApp();
    await proposerLePassageWhatsApp(db, channelId);
    expect(await listOpenQuestions(db)).toHaveLength(1);
    await deleteChannel(db, channelId);
    expect(await listOpenQuestions(db)).toEqual([]);
    expect(await whatsappAPasser(db)).toBeNull();
  });
});

describe("la bascule", () => {
  it("ne se fait pas avec un autre numéro ; avec le même, elle se fait sans attendre une proposition", async () => {
    const { db, channelId } = await compteAvecWhatsApp();
    const autre = await passerWhatsAppAuServeur(
      db,
      channelId,
      bascule(channelId, { numero: "33699999999" }),
    ).catch((e) => e);
    expect(isDomainError(autre) && autre.code).toBe("CONFLICT");
    const config = await prisma.channelConfig.findUnique({
      where: { channelId },
    });
    expect(config).toMatchObject({ provider: "unipile", status: "connected" });
    expect(await whatsappAPasser(db)).toBe(channelId);

    // Personne ne l'a proposé : l'agrégateur s'arrête, cela suffit.
    await passerWhatsAppAuServeur(db, channelId, bascule(channelId));
    expect(await whatsappAPasser(db)).toBeNull();
    expect(await whatsappAuPassage(db, channelId)).toMatchObject({
      etat: "relie",
    });
  });

  it("garde le canal et ses conversations, renomme leurs fils, et ferme la question", async () => {
    const { db, channelId, compte, account } = await compteAvecWhatsApp();
    const avant = await conversationsDAvant(db, channelId);
    await proposerLePassageWhatsApp(db, channelId);
    const depuis = new Date(Date.now() - 10 * 60_000);

    const bilan = await passerWhatsAppAuServeur(
      db,
      channelId,
      bascule(channelId, {
        depuis,
        messages: [
          { ancien: "msg-agregateur-groupe", neuf: "3EB0GROUPE" },
          { ancien: "inconnu-de-la-base", neuf: "3EB0AILLEURS" },
        ],
      }),
    );
    expect(bilan).toEqual({
      channelId,
      ancienCompte: compte,
      groupes: { renommes: 1, laisses: 0 },
      personnes: { renommees: 1, laissees: 0 },
      messages: 1,
    });

    const config = await prisma.channelConfig.findUniqueOrThrow({
      where: { channelId },
    });
    expect(config).toMatchObject({
      provider: "waha",
      externalAccountId: channelId,
      status: "connected",
    });
    expect(config.lastSyncAt?.getTime()).toBe(depuis.getTime());
    expect(passageDe(config.connectionData)).toMatchObject({
      fournisseur: "unipile",
      compte,
      retire: false,
    });

    const groupe = await prisma.conversation.findUniqueOrThrow({
      where: { id: avant.groupe },
    });
    expect(groupe).toMatchObject({
      key: `wa-group:${GROUPE_WHATSAPP}`,
      externalThreadId: GROUPE_WHATSAPP,
    });
    const personne = await prisma.conversation.findUniqueOrThrow({
      where: { id: avant.personne },
    });
    expect(personne).toMatchObject({
      key: "wa-direct:+33600000002",
      externalThreadId: "33600000002@c.us",
    });
    // Les messages suivent leur fil ; celui des dernières minutes prend
    // l'identifiant de WhatsApp, l'autre garde le sien.
    const messages = await prisma.message.findMany({
      where: { accountId: account.id, channelId },
      orderBy: { receivedAt: "asc" },
      select: { externalId: true, externalThreadId: true },
    });
    expect(messages).toEqual([
      { externalId: "3EB0GROUPE", externalThreadId: GROUPE_WHATSAPP },
      {
        externalId: "msg-agregateur-direct",
        externalThreadId: "33600000002@c.us",
      },
    ]);

    expect(await listOpenQuestions(db)).toEqual([]);
    expect(await whatsappAPasser(db)).toBeNull();
    expect(await whatsappAuPassage(db, channelId)).toEqual({
      id: channelId,
      numero: NUMERO,
      etat: "relie",
    });
    const journal = await prisma.eventLog.findFirst({
      where: {
        accountId: account.id,
        entityId: channelId,
        eventType: EVENT_TYPES.channelConfigUpdated,
        title: "WhatsApp passé au serveur de l'organisation",
      },
    });
    expect(journal).not.toBeNull();
  });

  it("ce qui arrive ensuite par le serveur retombe dans la même conversation, sans doublon", async () => {
    const { db, channelId, account } = await compteAvecWhatsApp();
    const avant = await conversationsDAvant(db, channelId);
    await proposerLePassageWhatsApp(db, channelId);
    await passerWhatsAppAuServeur(
      db,
      channelId,
      bascule(channelId, {
        messages: [{ ancien: "msg-agregateur-groupe", neuf: "3EB0GROUPE" }],
      }),
    );

    // Le serveur relit un message que l'agrégateur avait déjà rangé : il
    // porte maintenant le même identifiant, il n'entre pas deux fois.
    const relu = await recevoirWhatsAppEntrant(db, {
      channelId,
      externalId: "3EB0GROUPE",
      externalThreadId: GROUPE_WHATSAPP,
      senderRaw: "+33600000002",
      isGroup: true,
      content: "Le devis est prêt.",
      receivedAt: new Date(Date.now() - 5 * 60_000),
    });
    expect(!relu.ecartee && relu.created).toBe(false);

    // Un message neuf du groupe, puis de la personne, nommés par WhatsApp.
    const neufGroupe = await recevoirWhatsAppEntrant(db, {
      channelId,
      externalId: "3EB0NEUF1",
      externalThreadId: GROUPE_WHATSAPP,
      senderRaw: "+33600000002",
      isGroup: true,
      content: "Je vous l'envoie.",
      receivedAt: new Date(),
    });
    const neufDirect = await recevoirWhatsAppEntrant(db, {
      channelId,
      externalId: "3EB0NEUF2",
      externalThreadId: "33600000002@c.us",
      senderRaw: "+33600000002",
      isGroup: false,
      content: "C'est parti.",
      receivedAt: new Date(),
    });
    if (neufGroupe.ecartee || neufDirect.ecartee) throw new Error("écarté");
    expect(neufGroupe.message.conversationId).toBe(avant.groupe);
    expect(neufDirect.message.conversationId).toBe(avant.personne);
    expect(
      await prisma.conversation.count({ where: { accountId: account.id } }),
    ).toBe(2);
  });

  it("laisse son ancien fil à un groupe que l'agrégateur ne sait plus nommer, et le compte", async () => {
    const { db, channelId } = await compteAvecWhatsApp();
    const avant = await conversationsDAvant(db, channelId);
    await proposerLePassageWhatsApp(db, channelId);
    const bilan = await passerWhatsAppAuServeur(
      db,
      channelId,
      bascule(channelId, { groupes: [] }),
    );
    expect(bilan.groupes).toEqual({ renommes: 0, laisses: 1 });
    const groupe = await prisma.conversation.findUniqueOrThrow({
      where: { id: avant.groupe },
    });
    expect(groupe.externalThreadId).toBe(GROUPE_AGREGATEUR);
  });

  it("ne se rejoue pas : un canal passé n'est plus à passer", async () => {
    const { db, channelId } = await compteAvecWhatsApp();
    await proposerLePassageWhatsApp(db, channelId);
    await passerWhatsAppAuServeur(db, channelId, bascule(channelId));
    const encore = await passerWhatsAppAuServeur(
      db,
      channelId,
      bascule(channelId),
    ).catch((e) => e);
    expect(isDomainError(encore) && encore.code).toBe("INVALID_STATE");
  });
});

describe("après la bascule", () => {
  it("la trace du passage survit à un blocage noté puis levé", async () => {
    const { db, channelId, compte } = await compteAvecWhatsApp();
    await proposerLePassageWhatsApp(db, channelId);
    await passerWhatsAppAuServeur(db, channelId, bascule(channelId));

    await noterBlocageDeMessagerie(db, channelId, { jusqua: null });
    let config = await prisma.channelConfig.findUniqueOrThrow({
      where: { channelId },
    });
    expect(blocageDe(config.connectionData)).toEqual({ jusqua: null });
    expect(passageDe(config.connectionData)?.compte).toBe(compte);

    await leverBlocageDeMessagerie(db, channelId);
    config = await prisma.channelConfig.findUniqueOrThrow({
      where: { channelId },
    });
    expect(blocageDe(config.connectionData)).toBeNull();
    expect(passageDe(config.connectionData)?.compte).toBe(compte);
  });

  it("les crons reprennent ce que rien n'a fini : à basculer, puis à retirer", async () => {
    const { db, channelId, compte, account } = await compteAvecWhatsApp();
    const lesMiens = async () =>
      (await passagesEnRoute()).filter((p) => p.accountId === account.id);
    // Tout WhatsApp que l'agrégateur sert encore est à basculer, proposé ou non.
    expect(await lesMiens()).toEqual([
      { accountId: account.id, channelId, reste: "a-basculer", compte },
    ]);

    await passerWhatsAppAuServeur(db, channelId, bascule(channelId));
    expect(await lesMiens()).toEqual([
      { accountId: account.id, channelId, reste: "a-retirer", compte },
    ]);

    expect(await noterLAncienCompteRetire(db, channelId)).toEqual({
      note: true,
    });
    expect(await lesMiens()).toEqual([]);
    expect(await noterLAncienCompteRetire(db, channelId)).toEqual({
      note: false,
    });
  });
});
