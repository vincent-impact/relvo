import { describe, expect, it } from "vitest";
import {
  ChannelType,
  ConversationStatus,
  EVENT_TYPES,
  attachEmailConversationToSubject,
  basculerLeCompte,
  chargerReprise,
  cleDePersonne,
  cleDuFil,
  createSubject,
  createTask,
  defaireLaBascule,
  etatDeLaReprise,
  executerReprise,
  genreDeLaCle,
  ignoreConversation,
  ingestInboundWhatsApp,
  planifierReprise,
  prisma,
  recevoirEmailEntrant,
  tenantDb,
} from "../src/index";

// M30.7 — LE PASSAGE DE LA REPRISE, et ce qui le défait. Ce que ce fichier
// tient :
//   · les conversations e-mail d'une même personne n'en font plus qu'une, ses
//     messages y passent, leurs tâches les suivent, les liens aux sujets sont
//     posés, les conversations d'avant disparaissent ;
//   · la conversation regroupée n'est ignorée que si toutes l'étaient, et
//     reçoit pour actualité le sujet ouvert le plus récent ;
//   · RIEN N'EST PERDU : un e-mail arrivé pendant le passage garde sa
//     conversation, que le passage suivant reprend ;
//   · le compte bascule, et ce qui arrive ensuite se range dans le nouveau
//     modèle ; relancer la bascule ne refait rien ;
//   · défaire ramène chaque conversation d'avant TELLE QU'ELLE ÉTAIT, et
//     range par la règle d'avant ce qui est arrivé depuis.

// Des dates relatives à maintenant : la réception refuse un message de plus de
// trente jours (PITFALLS #81).
const ilYA = (minutes: number) => new Date(Date.now() - minutes * 60_000);

const KARIM = "karim@sogood.fr";
const LEA = "lea@transports-dumas.fr";

let n = 0;
async function compte() {
  n += 1;
  const email = `reprise-${n}-${Date.now()}@relvo.test`;
  const account = await prisma.account.create({
    data: { email, firstName: "Mam's", lastName: "Crousty" },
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
  return {
    account,
    boite,
    moi: email,
    db: tenantDb(account.id),
    qui: { id: account.id, email },
  };
}
type Compte = Awaited<ReturnType<typeof compte>>;

let seq = 0;
async function mail(
  c: Compte,
  m: {
    de?: string;
    nom?: string;
    a?: string[];
    objet: string;
    fil?: string;
    minutes: number;
  },
) {
  seq += 1;
  const r = await recevoirEmailEntrant(c.db, {
    channelId: c.boite.id,
    externalId: `rp-${seq}`,
    externalThreadId: m.fil ?? null,
    senderRaw: m.de ?? KARIM,
    senderName: m.nom ?? null,
    recipients: m.a ?? [c.moi],
    subjectLine: m.objet,
    content: "Bonjour.",
    receivedAt: ilYA(m.minutes),
  });
  if (r.ecartee) throw new Error(`le message devait entrer (${r.motif})`);
  return r.message;
}

/** Les conversations e-mail du compte, sans ce qui bouge de soi-même. */
async function lignes(c: Compte) {
  const toutes = await prisma.conversation.findMany({
    where: { accountId: c.account.id },
    orderBy: { id: "asc" },
  });
  return toutes.map(({ updatedAt: _u, ...ligne }) => ligne);
}
const ou = async (c: Compte) =>
  new Map(
    (
      await prisma.message.findMany({
        where: { accountId: c.account.id },
        select: { id: true, conversationId: true },
      })
    ).map((m) => [m.id, m.conversationId]),
  );

/** Karim écrit sous deux objets, Léa sous un : trois conversations d'avant. */
async function decor(c: Compte) {
  const m1 = await mail(c, { objet: "RIB à jour", minutes: 500 });
  const m2 = await mail(c, {
    objet: "Palette bloquée",
    nom: "Karim Benali",
    minutes: 400,
  });
  const m3 = await mail(c, { objet: "Re: Palette bloquée", minutes: 300 });
  const m4 = await mail(c, { de: LEA, objet: "Facture", minutes: 200 });
  const sujet = await createSubject(c.db, {
    title: "Palette bloquée à Narbonne",
    summary: "La palette de Karim est retenue au dépôt.",
    createdByActor: "user",
  });
  await attachEmailConversationToSubject(c.db, sujet.id, m2.conversationId);
  const tache = await createTask(c.db, {
    title: "Envoyer le RIB",
    messageId: m1.id,
  });
  await ignoreConversation(c.db, m4.conversationId, { reason: "advertising" });
  return { m1, m2, m3, m4, sujet, tache };
}

describe("le passage de la reprise", () => {
  it("regroupe les conversations d'une personne : messages, tâches, liens, actualité — et le compte bascule", async () => {
    const c = await compte();
    const { m1, m2, m3, m4, sujet, tache } = await decor(c);
    expect(m1.conversationId).not.toBe(m2.conversationId);
    expect(m3.conversationId).toBe(m2.conversationId);

    const bilan = await basculerLeCompte(c.db, c.qui);

    expect(bilan).toMatchObject({
      reprises: 2,
      creees: 2,
      rejointes: 0,
      messages: 4,
      taches: 1,
      effacees: 3,
      passes: 1,
      avant: { anciennes: 3, nouvelles: 0, messages: 4, messagesAvecSujet: 2 },
      apres: { anciennes: 0, nouvelles: 2, messages: 4, messagesAvecSujet: 2 },
    });
    const basculeAt = (
      await prisma.account.findUniqueOrThrow({ where: { id: c.account.id } })
    ).basculeAt;
    expect(basculeAt).toEqual(bilan.basculeAt);

    const karim = await c.db.conversation.findFirstOrThrow({
      where: { key: cleDePersonne(KARIM) },
    });
    // Le nom sous lequel il écrit fait le titre, faute de fiche.
    expect(karim).toMatchObject({
      title: "Karim Benali",
      status: ConversationStatus.active,
      participantsRaw: [KARIM],
      interlocutorRaw: KARIM,
      normalizedSubject: null,
      lastMessageId: m4.id === m3.id ? null : m3.id,
      actualiteTitle: "Palette bloquée à Narbonne",
      actualiteSubjectId: sujet.id,
    });
    const places = await ou(c);
    expect([m1, m2, m3].map((m) => places.get(m.id))).toEqual([
      karim.id,
      karim.id,
      karim.id,
    ]);
    // La tâche suit son message.
    expect(
      (await c.db.task.findFirstOrThrow({ where: { id: tache.id } }))
        .conversationId,
    ).toBe(karim.id);
    // Le lien au sujet : un seul, ancré au premier message que le sujet porte.
    const liens = await c.db.subjectConversation.findMany({
      where: { subjectId: sujet.id },
    });
    expect(liens).toHaveLength(1);
    expect(liens[0]).toMatchObject({
      conversationId: karim.id,
      anchorMessageId: m2.id,
      closingMessageId: null,
    });

    // Léa n'avait qu'une conversation, ignorée : la sienne le reste, avec sa raison.
    const lea = await c.db.conversation.findFirstOrThrow({
      where: { key: cleDePersonne(LEA) },
    });
    expect(lea).toMatchObject({
      status: ConversationStatus.ignored,
      ignoreReason: "advertising",
      actualiteTitle: null,
    });
    expect(places.get(m4.id)).toBe(lea.id);

    // Le journal garde une trace par conversation regroupée, et la bascule.
    const journal = await c.db.eventLog.findMany({
      where: {
        eventType: {
          in: [EVENT_TYPES.repriseConversation, EVENT_TYPES.compteBascule],
        },
      },
      select: { eventType: true },
    });
    expect(journal.map((e) => e.eventType).sort()).toEqual([
      EVENT_TYPES.compteBascule,
      EVENT_TYPES.repriseConversation,
      EVENT_TYPES.repriseConversation,
    ]);

    // Relancer ne refait rien.
    const encore = await basculerLeCompte(c.db, c.qui);
    expect(encore).toMatchObject({ reprises: 0, messages: 0, passes: 0 });
    expect(encore.basculeAt).toEqual(bilan.basculeAt);

    // Ce qui arrive ensuite rejoint la conversation de la personne.
    const suite = await mail(c, { objet: "Nouveau devis", minutes: 5 });
    expect(suite.conversationId).toBe(karim.id);
  });

  it("n'est ignorée que si toutes l'étaient, et ce qui n'a pas été importé reste compté", async () => {
    const c = await compte();
    const pub = await mail(c, { objet: "Promo de la semaine", minutes: 300 });
    await mail(c, { objet: "Votre commande", minutes: 200 });
    await ignoreConversation(c.db, pub.conversationId, {
      reason: "advertising",
    });
    // Un e-mail refusé depuis : il n'entre pas, il se compte.
    const refuse = await recevoirEmailEntrant(c.db, {
      channelId: c.boite.id,
      externalId: "rp-refuse",
      senderRaw: KARIM,
      recipients: [c.moi],
      subjectLine: "Promo de la semaine",
      content: "…",
      receivedAt: ilYA(100),
    });
    expect(refuse.ecartee).toBe(true);

    await basculerLeCompte(c.db, c.qui);

    const karim = await c.db.conversation.findFirstOrThrow({
      where: { key: cleDePersonne(KARIM) },
    });
    expect(karim).toMatchObject({
      status: ConversationStatus.active,
      ignoreReason: null,
      unimportedCount: 1,
    });
    expect(karim.unimportedLastAt).not.toBeNull();
  });

  it("un fil à plusieurs se retrouve en une conversation, tenue par le fil du fournisseur", async () => {
    const c = await compte();
    const a = await mail(c, {
      objet: "Chantier Dupont",
      a: [c.moi, LEA],
      fil: "t-9",
      minutes: 300,
    });
    // La réponse de Léa à tous : un autre ensemble exact, donc une autre
    // conversation d'avant — le même fil.
    const b = await mail(c, {
      de: LEA,
      objet: "Re: Chantier Dupont",
      a: [c.moi, KARIM, "metreur@dupont.fr"],
      fil: "t-9",
      minutes: 200,
    });
    expect(a.conversationId).not.toBe(b.conversationId);

    const bilan = await basculerLeCompte(c.db, c.qui);

    expect(bilan).toMatchObject({ reprises: 1, effacees: 2, messages: 2 });
    const fil = await c.db.conversation.findFirstOrThrow({
      where: { key: cleDuFil(c.boite.id, "t-9") },
    });
    expect(fil).toMatchObject({
      title: "Chantier Dupont",
      externalThreadId: "t-9",
      normalizedSubject: "chantier dupont",
      participantsRaw: [KARIM, LEA, "metreur@dupont.fr"].sort(),
    });
    const places = await ou(c);
    expect([places.get(a.id), places.get(b.id)]).toEqual([fil.id, fil.id]);
  });

  it("ne perd pas un e-mail arrivé pendant le passage : sa conversation reste, le passage suivant la reprend", async () => {
    const c = await compte();
    const m1 = await mail(c, { objet: "RIB à jour", minutes: 300 });
    await mail(c, { objet: "Palette bloquée", minutes: 200 });

    // Le plan est calculé…
    const { donnees } = await chargerReprise(c.db, { email: c.moi });
    const plan = planifierReprise(donnees);
    // … et un e-mail arrive avant qu'il soit écrit, dans une conversation d'avant.
    const tardif = await mail(c, { objet: "Re: RIB à jour", minutes: 1 });
    expect(tardif.conversationId).toBe(m1.conversationId);

    const premier = await executerReprise(c.db, donnees, plan);

    expect(premier).toMatchObject({ reprises: 1, messages: 2, effacees: 1 });
    const restee = await c.db.conversation.findFirstOrThrow({
      where: { id: m1.conversationId },
    });
    expect(genreDeLaCle(restee.key)).toBe("ancien");
    expect(restee.lastMessageId).toBe(tardif.id);
    expect((await ou(c)).get(tardif.id)).toBe(m1.conversationId);

    // La bascule finit le travail : elle rejoint la conversation déjà née.
    const bilan = await basculerLeCompte(c.db, c.qui);

    expect(bilan).toMatchObject({
      reprises: 1,
      creees: 0,
      rejointes: 1,
      messages: 1,
      effacees: 1,
    });
    expect(await etatDeLaReprise(c.db)).toMatchObject({
      anciennes: 0,
      nouvelles: 1,
      messages: 3,
    });
    const karim = await c.db.conversation.findFirstOrThrow({
      where: { key: cleDePersonne(KARIM) },
    });
    expect(karim.lastMessageId).toBe(tardif.id);
    expect(new Set((await ou(c)).values())).toEqual(new Set([karim.id]));
  });

  it("pose l'actualité de départ d'une conversation de messagerie qu'un sujet ouvert porte", async () => {
    const c = await compte();
    const whatsapp = await prisma.channel.create({
      data: {
        accountId: c.account.id,
        name: "WhatsApp",
        type: ChannelType.whatsapp,
        identifier: "33600000000",
      },
    });
    const { message } = await ingestInboundWhatsApp(c.db, {
      channelId: whatsapp.id,
      externalId: `rp-wa-${Date.now()}`,
      externalThreadId: "chat-karim",
      senderRaw: "33611111111@s.whatsapp.net",
      senderName: "Karim",
      isGroup: false,
      content: "La palette est toujours au dépôt.",
      receivedAt: ilYA(30),
    });
    const sujet = await createSubject(c.db, {
      title: "Palette bloquée à Narbonne",
      summary: "La palette de Karim est retenue au dépôt.",
      createdByActor: "user",
    });
    await c.db.message.updateMany({
      where: { id: message.id },
      data: { subjectId: sujet.id },
    });

    const bilan = await basculerLeCompte(c.db, c.qui);

    expect(bilan.actualitesDeMessagerie).toBe(1);
    expect(
      await c.db.conversation.findFirstOrThrow({
        where: { id: message.conversationId },
      }),
    ).toMatchObject({
      actualiteTitle: "Palette bloquée à Narbonne",
      actualiteSummary: "La palette de Karim est retenue au dépôt.",
      actualiteSubjectId: sujet.id,
    });
  });
});

describe("défaire la bascule", () => {
  it("ramène chaque conversation d'avant telle qu'elle était, avec ses messages, ses tâches et ses liens", async () => {
    const c = await compte();
    const { sujet, tache, m1, m2 } = await decor(c);
    const avant = { lignes: await lignes(c), places: await ou(c) };
    const liensAvant = await c.db.subjectConversation.findMany({
      select: { subjectId: true, conversationId: true, anchorMessageId: true },
    });

    await basculerLeCompte(c.db, c.qui);
    const bilan = await defaireLaBascule(c.db, c.qui);

    expect(bilan).toMatchObject({
      restaurees: 3,
      messages: 4,
      taches: 1,
      liens: 1,
      arrivesDepuis: 0,
      effacees: 2,
      apres: { anciennes: 3, nouvelles: 0, messages: 4, messagesAvecSujet: 2 },
    });
    expect(
      (await prisma.account.findUniqueOrThrow({ where: { id: c.account.id } }))
        .basculeAt,
    ).toBeNull();
    // Les mêmes lignes, colonne pour colonne — identifiants compris.
    expect(await lignes(c)).toEqual(avant.lignes);
    expect(await ou(c)).toEqual(avant.places);
    expect(
      (await c.db.task.findFirstOrThrow({ where: { id: tache.id } }))
        .conversationId,
    ).toBe(m1.conversationId);
    expect(
      await c.db.subjectConversation.findMany({
        select: {
          subjectId: true,
          conversationId: true,
          anchorMessageId: true,
        },
      }),
    ).toEqual(liensAvant);
    expect(liensAvant).toEqual([
      {
        subjectId: sujet.id,
        conversationId: m2.conversationId,
        anchorMessageId: null,
      },
    ]);

    // Le compte range de nouveau comme avant.
    const suite = await mail(c, { objet: "Re: RIB à jour", minutes: 2 });
    expect(suite.conversationId).toBe(m1.conversationId);
  });

  it("range par la règle d'avant ce qui est arrivé depuis la bascule", async () => {
    const c = await compte();
    const { m1, m2, sujet } = await decor(c);
    await basculerLeCompte(c.db, c.qui);

    // Deux e-mails arrivent dans la conversation de Karim : l'un sous un objet
    // d'avant, l'autre sous un objet neuf, que la lecture a rangé dans le sujet.
    const connu = await mail(c, { objet: "Re: RIB à jour", minutes: 3 });
    const neuf = await mail(c, { objet: "Nouveau devis", minutes: 2 });
    expect(connu.conversationId).toBe(neuf.conversationId);
    await c.db.message.updateMany({
      where: { id: neuf.id },
      data: { subjectId: sujet.id },
    });
    const tache = await createTask(c.db, {
      title: "Répondre au devis",
      messageId: neuf.id,
    });

    const bilan = await defaireLaBascule(c.db, c.qui);

    expect(bilan).toMatchObject({
      restaurees: 3,
      arrivesDepuis: 2,
      apres: { anciennes: 4, nouvelles: 0, messages: 6 },
    });
    const places = await ou(c);
    // L'objet d'avant retrouve sa conversation ; l'objet neuf en ouvre une.
    expect(places.get(connu.id)).toBe(m1.conversationId);
    const ouverte = await c.db.conversation.findFirstOrThrow({
      where: { id: places.get(neuf.id)! },
    });
    expect(ouverte).toMatchObject({
      key: `email:nouveau devis:${KARIM}`,
      title: "Nouveau devis",
      lastMessageId: neuf.id,
    });
    expect(
      (
        await c.db.conversation.findFirstOrThrow({
          where: { id: m1.conversationId },
        })
      ).lastMessageId,
    ).toBe(connu.id);
    // Sa tâche le suit, et son sujet écoute son fil, comme dans le modèle d'avant.
    expect(
      (await c.db.task.findFirstOrThrow({ where: { id: tache.id } }))
        .conversationId,
    ).toBe(ouverte.id);
    expect(
      await c.db.subjectConversation.findMany({
        where: { subjectId: sujet.id },
        select: { conversationId: true, anchorMessageId: true },
        orderBy: { createdAt: "asc" },
      }),
    ).toEqual([
      { conversationId: m2.conversationId, anchorMessageId: null },
      { conversationId: ouverte.id, anchorMessageId: null },
    ]);
  });

  it("se rejoue : basculer, défaire, basculer, défaire — seule la dernière bascule se défait", async () => {
    const c = await compte();
    await decor(c);
    const avant = { lignes: await lignes(c), places: await ou(c) };

    await basculerLeCompte(c.db, c.qui);
    await defaireLaBascule(c.db, c.qui);
    const seconde = await basculerLeCompte(c.db, c.qui);
    expect(seconde).toMatchObject({ reprises: 2, messages: 4, effacees: 3 });
    const bilan = await defaireLaBascule(c.db, c.qui);

    expect(bilan).toMatchObject({ restaurees: 3, messages: 4 });
    expect(await lignes(c)).toEqual(avant.lignes);
    expect(await ou(c)).toEqual(avant.places);
    // Défaire un compte déjà défait ne touche à rien.
    const rien = await defaireLaBascule(c.db, c.qui);
    expect(rien).toMatchObject({ restaurees: 0, messages: 0, effacees: 0 });
    expect(await lignes(c)).toEqual(avant.lignes);
  });
});
