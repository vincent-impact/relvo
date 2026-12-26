import { describe, expect, it } from "vitest";
import {
  arbreDesActivites,
  blocageDe,
  chiffresDeParametres,
  confirmChannelConnected,
  createActivity,
  ingestInboundEmail,
  ingestInboundWhatsApp,
  leverBlocageDeMessagerie,
  messagerieAReconnecter,
  messagerieBloquee,
  noterBlocageDeMessagerie,
  prisma,
  setChannelActivities,
  setChannelConfigStatus,
  tenantDb,
} from "../src/index";

// LE STATUT D'UN CANAL SE RÉPARE PAR LES FAITS (M5.8, PITFALLS #53) : un message
// reçu prouve la connexion. Un canal resté « en attente » (reconnexion
// abandonnée) ou « en erreur » (webhook d'état périmé) repasse « connecté » au
// premier message livré — et un canal désactivé par l'utilisateur, lui, reste
// désactivé.

async function makeChannel(
  email: string,
  type: "email" | "whatsapp",
  status: "pending" | "error" | "disabled" | "connected",
) {
  const account = await prisma.account.create({
    data: { email, firstName: "Test", lastName: "User" },
  });
  const channel = await prisma.channel.create({
    data: { accountId: account.id, name: email, type, identifier: email },
  });
  await prisma.channelConfig.create({
    data: {
      accountId: account.id,
      channelId: channel.id,
      provider: "unipile",
      externalAccountId: `acc_${email}`,
      status,
    },
  });
  return { channel, db: tenantDb(account.id) };
}

async function statusOf(channelId: string) {
  const cfg = await prisma.channelConfig.findUnique({
    where: { channelId },
    select: { status: true, lastSyncAt: true },
  });
  return cfg!;
}

describe("le statut d'un canal se répare par les faits", () => {
  it("un e-mail reçu sur un canal « en attente » le passe « connecté » et date la synchro", async () => {
    const { channel, db } = await makeChannel(
      "pending@test.fr",
      "email",
      "pending",
    );
    const avant = new Date();

    const { created } = await ingestInboundEmail(db, {
      channelId: channel.id,
      externalId: "mail-1",
      senderRaw: "karim@sogood.fr",
      subjectLine: "Livraison",
      content: "Bonjour",
    });

    expect(created).toBe(true);
    const cfg = await statusOf(channel.id);
    expect(cfg.status).toBe("connected");
    expect(cfg.lastSyncAt!.getTime()).toBeGreaterThanOrEqual(
      avant.getTime() - 5,
    );
  });

  it("un message WhatsApp reçu sur un canal « en erreur » le passe « connecté »", async () => {
    const { channel, db } = await makeChannel(
      "+33600000001",
      "whatsapp",
      "error",
    );

    await ingestInboundWhatsApp(db, {
      channelId: channel.id,
      externalId: "wa-1",
      externalThreadId: "chat-1",
      senderRaw: "+33600000002",
      content: "Salut",
    });

    expect((await statusOf(channel.id)).status).toBe("connected");
  });

  it("un canal désactivé ne se rallume pas tout seul", async () => {
    const { channel, db } = await makeChannel(
      "off@test.fr",
      "email",
      "disabled",
    );

    await ingestInboundEmail(db, {
      channelId: channel.id,
      externalId: "mail-off",
      senderRaw: "karim@sogood.fr",
      content: "Bonjour",
    });

    expect((await statusOf(channel.id)).status).toBe("disabled");
  });

  it("un webhook rejoué ne touche plus au statut — la confirmation n'est pas une écriture aveugle", async () => {
    const { channel, db } = await makeChannel(
      "replay@test.fr",
      "email",
      "connected",
    );
    const input = {
      channelId: channel.id,
      externalId: "mail-replay",
      senderRaw: "karim@sogood.fr",
      content: "Bonjour",
    };
    await ingestInboundEmail(db, input);
    const apres = await statusOf(channel.id);
    // Déjà connecté : rien à réparer, la date de synchro reste celle d'avant.
    expect(apres.status).toBe("connected");
    expect(apres.lastSyncAt).toBeNull();

    const { created } = await ingestInboundEmail(db, input);
    expect(created).toBe(false);
    expect((await confirmChannelConnected(db, channel.id)).healed).toBe(false);
  });
});

// UN NUMÉRO BLOQUÉ PAR WHATSAPP (M51.10) : rien ne s'y lit, donc `error` — mais
// ce n'est PAS une messagerie à reconnecter : le relier à nouveau ne lève pas
// le blocage. La configuration garde jusqu'à quand, et tout ce qui compte les
// messageries « à reconnecter » le sait.
describe("un numéro bloqué par WhatsApp n'est pas à reconnecter", () => {
  const configDe = (channelId: string) =>
    prisma.channelConfig.findUniqueOrThrow({
      where: { channelId },
      select: { status: true, externalAccountId: true, connectionData: true },
    });

  it("le blocage se note avec son échéance, et la messagerie n'est plus comptée « à reconnecter »", async () => {
    const { channel, db } = await makeChannel(
      "bloque@test.fr",
      "whatsapp",
      "connected",
    );
    const jusqua = new Date(Date.now() + 3600_000);
    await noterBlocageDeMessagerie(db, channel.id, { jusqua });
    const config = await configDe(channel.id);
    expect(config.status).toBe("error");
    expect(blocageDe(config.connectionData)).toEqual({ jusqua });
    expect(messagerieBloquee(config)).toEqual({ jusqua });
    expect(messagerieAReconnecter({ config })).toBe(false);
    // La page Paramètres ne crie pas « à reconnecter ».
    expect((await chiffresDeParametres(db)).boitesAReconnecter).toBe(0);
    // Ni l'arbre des activités, pour l'activité qu'elle sert.
    const activite = await createActivity(db, {
      name: "Le Comptoir",
      color: "teal",
    });
    await setChannelActivities(db, {
      channelId: channel.id,
      activityIds: [activite.id],
    });
    const arbre = await arbreDesActivites(db);
    expect(arbre.find((a) => a.id === activite.id)?.aReconnecter).toBe(false);
  });

  it("l'échéance passée, c'est une messagerie à reconnecter comme une autre ; sans échéance connue, elle reste bloquée", async () => {
    const { channel, db } = await makeChannel(
      "echu@test.fr",
      "whatsapp",
      "connected",
    );
    await noterBlocageDeMessagerie(db, channel.id, {
      jusqua: new Date(Date.now() - 60_000),
    });
    let config = await configDe(channel.id);
    expect(messagerieBloquee(config)).toBeNull();
    expect(messagerieAReconnecter({ config })).toBe(true);

    await noterBlocageDeMessagerie(db, channel.id, { jusqua: null });
    config = await configDe(channel.id);
    expect(messagerieBloquee(config)).toEqual({ jusqua: null });
    expect(messagerieAReconnecter({ config })).toBe(false);
  });

  it("reliée de nouveau — par son fournisseur, ou parce qu'un message arrive —, le blocage est levé", async () => {
    const { channel, db } = await makeChannel(
      "leve@test.fr",
      "whatsapp",
      "connected",
    );
    await noterBlocageDeMessagerie(db, channel.id, { jusqua: null });
    await setChannelConfigStatus(db, channel.id, "connected", new Date());
    expect(blocageDe((await configDe(channel.id)).connectionData)).toBeNull();

    await noterBlocageDeMessagerie(db, channel.id, { jusqua: null });
    await confirmChannelConnected(db, channel.id, new Date());
    const config = await configDe(channel.id);
    expect(config.status).toBe("connected");
    expect(blocageDe(config.connectionData)).toBeNull();
    // Lever ce qui n'est pas noté ne fait rien.
    expect(await leverBlocageDeMessagerie(db, channel.id)).toEqual({
      leve: false,
    });
  });
});
