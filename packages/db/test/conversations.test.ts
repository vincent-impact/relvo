import { describe, expect, it } from "vitest";
import {
  BOITE_WHATSAPP,
  ChannelType,
  ConversationStatus,
  ConversationType,
  conversationIdentity,
  countUnsortedConversations,
  createActivity,
  createContact,
  createFolderInActivity,
  createSubject,
  createTask,
  countConversationItems,
  getConversationThread,
  ignoreConversation,
  ingestInboundEmail,
  ingestInboundWhatsApp,
  listBoitesDeConversations,
  listConversationItems,
  markConversationRead,
  matiereDeRecherche,
  nomsDesFiltres,
  prisma,
  reactivateConversation,
  resolveConversation,
  tenantDb,
} from "../src/index";
import { ouvrirSujetSurMessage } from "./gestes";

// Domaine Conversations (M6bis) — la couche de transport entre Message et
// Subject. Deux choses se testent ici, et elles sont de nature différente :
//
//   1. le TRI déterministe à la réception (clé canonique, find-or-create) ;
//   2. l'APPARTENANCE : quels messages d'une conversation sont dans un sujet
//      (`Message.subjectId`), et le lien qui dit que le sujet y tient.
//
// La 2e est ce qui a motivé le refactor : un fil WhatsApp direct porte plusieurs
// sujets à la fois, il fallait donc pouvoir les entrelacer sans que rattacher un
// message emporte tout le fil.

async function makeAccountWithChannels(email: string) {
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

// ─────────────────────────────────────────────────────────────
// 1. Clé canonique — fonction PURE, aucun accès base
// ─────────────────────────────────────────────────────────────

describe("conversationIdentity (clé canonique)", () => {
  const CHANNEL_ID = "00000000-0000-4000-8000-000000000001";

  it("groupe WhatsApp : la clé porte le chat_id, pas l'expéditeur", () => {
    const identity = conversationIdentity({
      channelId: CHANNEL_ID,
      channelType: ChannelType.whatsapp,
      interlocutorRaw: "33600000020@s.whatsapp.net",
      externalThreadId: "group-xyz@g.us",
      isGroup: true,
      groupTitle: "Équipe Narbonne",
    });

    expect(identity.type).toBe(ConversationType.whatsapp_group);
    expect(identity.key).toBe("wa-group:group-xyz@g.us");
    expect(identity.title).toBe("Équipe Narbonne");
    // Un groupe n'a pas d'interlocuteur : il EST l'interlocuteur. Retenir
    // l'expéditeur du 1er message le ferait passer pour un fil direct avec lui.
    expect(identity.interlocutorRaw).toBeNull();
  });

  it("WhatsApp direct : la clé porte le numéro, pas le fil", () => {
    const identity = conversationIdentity({
      channelId: CHANNEL_ID,
      channelType: ChannelType.whatsapp,
      interlocutorRaw: "33612345678@s.whatsapp.net",
      externalThreadId: "chat-abc",
      isGroup: false,
    });

    expect(identity.type).toBe(ConversationType.whatsapp_direct);
    // Une SEULE conversation directe par contact, pour toujours — le chat_id
    // peut changer, le numéro non.
    expect(identity.key).toBe("wa-direct:33612345678@s.whatsapp.net");
  });
});

// ─────────────────────────────────────────────────────────────
// 2. Find-or-create
// ─────────────────────────────────────────────────────────────

describe("resolveConversation", () => {
  it("est idempotent : deux appels de même clé → une seule conversation", async () => {
    const { emailChannel, db } =
      await makeAccountWithChannels("conv-idem@test.fr");
    const input = {
      channelId: emailChannel.id,
      channelType: ChannelType.email,
      interlocutorRaw: "karim@sogood.fr",
      subjectLine: "Livraison sauce blanche",
    };

    const first = await resolveConversation(db, input);
    const second = await resolveConversation(db, {
      ...input,
      // Une réponse : autre libellé d'objet, MÊME conversation.
      subjectLine: "Re: Livraison sauce blanche",
    });

    expect(second.id).toBe(first.id);
    expect(await db.conversation.count()).toBe(1);
  });

  it("un groupe WhatsApp n'a JAMAIS de contactId, même si on en propose un", async () => {
    const { waChannel, db } = await makeAccountWithChannels("conv-grp@test.fr");
    const contact = await db.contact.create({
      data: { firstName: "Karim", lastName: "Benali", sourceActor: "user" },
    });

    const created = await resolveConversation(db, {
      channelId: waChannel.id,
      channelType: ChannelType.whatsapp,
      interlocutorRaw: "33600000020@s.whatsapp.net",
      contactId: contact.id,
      externalThreadId: "group-xyz@g.us",
      isGroup: true,
    });
    expect(created.type).toBe(ConversationType.whatsapp_group);
    expect(created.contactId).toBeNull();

    // Ni à la création, ni plus tard par enrichissement.
    const again = await resolveConversation(db, {
      channelId: waChannel.id,
      channelType: ChannelType.whatsapp,
      interlocutorRaw: "33600000021@s.whatsapp.net",
      contactId: contact.id,
      externalThreadId: "group-xyz@g.us",
      isGroup: true,
    });
    expect(again.id).toBe(created.id);
    expect(again.contactId).toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────
// 2bis. Nom et type d'un fil WhatsApp (M6bis.7)
// ─────────────────────────────────────────────────────────────

describe("nom de groupe WhatsApp (port d'annuaire)", () => {
  /** Faux annuaire : compte ses appels — c'est le vrai sujet du test. */
  function fakeDirectory(identity: { name: string | null; isGroup: boolean }) {
    const calls: string[] = [];
    return {
      calls,
      port: {
        async getChatIdentity(chatId: string) {
          calls.push(chatId);
          return identity;
        },
      },
    };
  }

  it("le nom récupéré remplace le placeholder, et un 2e message ne le rappelle pas", async () => {
    const { waChannel, db } = await makeAccountWithChannels("wa-grp@test.fr");
    const directory = fakeDirectory({ name: "Équipe Narbonne", isGroup: true });

    const first = await ingestInboundWhatsApp(
      db,
      {
        channelId: waChannel.id,
        externalId: "wa-grp-1",
        externalThreadId: "group-narbonne@g.us",
        senderRaw: "33600000020@s.whatsapp.net",
        // Le webhook ne dit RIEN de fiable : c'est `Chat.type` qui tranche.
        isGroup: false,
        content: "Le congélateur refait des siennes",
      },
      directory.port,
    );

    const created = await db.conversation.findFirstOrThrow({
      where: { id: first.message.conversationId },
    });
    expect(created.type).toBe(ConversationType.whatsapp_group);
    expect(created.title).toBe("Équipe Narbonne");
    expect(directory.calls).toEqual(["group-narbonne@g.us"]);

    // 2e message du MÊME fil : le nom est déjà connu → aucun appel réseau. C'est
    // la contrainte de conception, pas un détail de performance.
    await ingestInboundWhatsApp(
      db,
      {
        channelId: waChannel.id,
        externalId: "wa-grp-2",
        externalThreadId: "group-narbonne@g.us",
        senderRaw: "33600000021@s.whatsapp.net",
        isGroup: true,
        content: "J'appelle le technicien",
      },
      directory.port,
    );
    expect(directory.calls).toHaveLength(1);
  });

  it("un nom déjà obtenu n'est jamais écrasé par un nom plus récent", async () => {
    const { waChannel, db } = await makeAccountWithChannels("wa-grp2@test.fr");

    await resolveConversation(db, {
      channelId: waChannel.id,
      channelType: ChannelType.whatsapp,
      externalThreadId: "group-xyz@g.us",
      isGroup: true,
      groupTitle: "Équipe Narbonne",
    });

    const again = await resolveConversation(db, {
      channelId: waChannel.id,
      channelType: ChannelType.whatsapp,
      externalThreadId: "group-xyz@g.us",
      isGroup: true,
      groupTitle: "Autre nom",
    });
    // L'utilisateur a pu voir ce nom s'afficher : on ne le lui change pas sous
    // les yeux au gré d'un aller-retour réseau.
    expect(again.title).toBe("Équipe Narbonne");
  });

  it("annuaire en panne : le message est ingéré quand même", async () => {
    const { waChannel, db } = await makeAccountWithChannels("wa-grp3@test.fr");
    const port = {
      async getChatIdentity(): Promise<null> {
        throw new Error("Unipile indisponible");
      },
    };

    const { message, created } = await ingestInboundWhatsApp(
      db,
      {
        channelId: waChannel.id,
        externalId: "wa-grp-ko",
        externalThreadId: "group-ko@g.us",
        senderRaw: "33600000022@s.whatsapp.net",
        isGroup: true,
        content: "Livraison décalée",
      },
      port,
    );

    expect(created).toBe(true);
    const conversation = await db.conversation.findFirstOrThrow({
      where: { id: message.conversationId },
    });
    // Perdre le nom du groupe est un désagrément ; perdre le message serait une
    // faute. On retombe sur l'indice du webhook et le titre placeholder.
    expect(conversation.type).toBe(ConversationType.whatsapp_group);
    expect(conversation.title).toBe("Groupe WhatsApp");
  });
});

// ─────────────────────────────────────────────────────────────
// 3. L'appartenance — ouverture, entrelacement
// ─────────────────────────────────────────────────────────────

describe("fenêtre de sujet sur une conversation (SubjectConversation)", () => {
  /** Ingère un message WhatsApp du même interlocuteur → même conversation. */
  function sendWa(
    db: ReturnType<typeof tenantDb>,
    channelId: string,
    externalId: string,
    content: string,
  ) {
    return ingestInboundWhatsApp(db, {
      channelId,
      externalId,
      externalThreadId: "chat-karim",
      senderRaw: "33600000010@s.whatsapp.net",
      content,
    });
  }

  it("ouvrir un sujet depuis le 2e message laisse le 1er hors du sujet", async () => {
    const { waChannel, db } = await makeAccountWithChannels("win-open@test.fr");
    const m1 = await sendWa(db, waChannel.id, "wa-1", "Bonjour");
    const m2 = await sendWa(db, waChannel.id, "wa-2", "Où en est la sauce ?");
    const m3 = await sendWa(db, waChannel.id, "wa-3", "Il m'en faut 40 bidons");
    expect(m1.message.conversationId).toBe(m3.message.conversationId);

    const subject = await ouvrirSujetSurMessage(db, m2.message.id);

    const after = async (id: string) =>
      (await db.message.findFirst({ where: { id } }))?.subjectId ?? null;
    // Le sujet prend ce message et la suite : ce qui précède n'en fait pas
    // partie — le fil existait avant que le sujet n'existe.
    expect(await after(m1.message.id)).toBeNull();
    expect(await after(m2.message.id)).toBe(subject.id);
    expect(await after(m3.message.id)).toBe(subject.id);
  });
});

// ─────────────────────────────────────────────────────────────
// 4. KPI « Sans sujet » + ignorance
// ─────────────────────────────────────────────────────────────

describe("countUnsortedConversations (KPI « Sans sujet »)", () => {
  it("ne compte QUE les conversations dont le DERNIER message est sans sujet", async () => {
    const { emailChannel, db } =
      await makeAccountWithChannels("kpi-last@test.fr");
    const first = await ingestInboundEmail(db, {
      channelId: emailChannel.id,
      externalId: "kpi-1",
      senderRaw: "karim@sogood.fr",
      subjectLine: "Livraison sauce blanche",
      content: "Bonjour",
    });
    const second = await ingestInboundEmail(db, {
      channelId: emailChannel.id,
      externalId: "kpi-2",
      senderRaw: "karim@sogood.fr",
      subjectLine: "Re: Livraison sauce blanche",
      content: "Je relance",
    });
    expect(await countUnsortedConversations(db)).toBe(1);

    // ⚠️ EMAIL (M6ter) — le sujet EST le fil : ouvrir un sujet depuis N'IMPORTE
    // quel message d'un fil email balaie le fil ENTIER, amont compris. Le 1er
    // message rejoint donc le sujet lui aussi (fini le balayage partiel qui n'en
    // rattachait qu'un). Et la conversation sort du KPI « Sans sujet ».
    const subject = await ouvrirSujetSurMessage(db, second.message.id);
    expect(
      (await db.message.findFirst({ where: { id: first.message.id } }))
        ?.subjectId,
    ).toBe(subject.id);
    expect(await countUnsortedConversations(db)).toBe(0);
  });

  it("ignorer une conversation la sort du KPI, la réactiver l'y remet", async () => {
    const { waChannel, db } = await makeAccountWithChannels("kpi-ign@test.fr");
    const { message } = await ingestInboundWhatsApp(db, {
      channelId: waChannel.id,
      externalId: "wa-bavard",
      externalThreadId: "group-bavard@g.us",
      senderRaw: "33600000030@s.whatsapp.net",
      isGroup: true,
      content: "🎉🎉🎉",
    });
    expect(await countUnsortedConversations(db)).toBe(1);

    // Remède au « groupe WhatsApp bavard » : Relvo cesse de le trier, mais les
    // messages continuent d'arriver et d'être stockés.
    const ignored = await ignoreConversation(db, message.conversationId);
    expect(ignored.status).toBe(ConversationStatus.ignored);
    expect(await countUnsortedConversations(db)).toBe(0);

    await reactivateConversation(db, message.conversationId);
    expect(await countUnsortedConversations(db)).toBe(1);
  });
});

// ─────────────────────────────────────────────────────────────
// 4. Surface de tri /conversations — projection de liste et fil du cordon
// ─────────────────────────────────────────────────────────────

describe("liste et fil de la page /conversations", () => {
  it("liste : aperçu du dernier message, ordre PUREMENT temporel (le non-lu ne double plus)", async () => {
    const { emailChannel, waChannel, db } =
      await makeAccountWithChannels("ui-list@test.fr");

    // Conversation LA PLUS RÉCENTE, entièrement lue.
    const lue = await ingestInboundEmail(db, {
      channelId: emailChannel.id,
      externalId: "ui-lu-1",
      senderRaw: "sophie@tastycrousty.fr",
      subjectLine: "Congé maternité",
      content: "Bonjour, je vous confirme les dates.",
    });

    // Conversation plus ANCIENNE et non lue. Depuis le 2026-07-23, le non-lu ne
    // la fait PLUS remonter : l'ordre est purement temporel, elle reste derrière.
    const nonLue = await ingestInboundWhatsApp(db, {
      channelId: waChannel.id,
      externalId: "ui-nonlu-1",
      externalThreadId: "chat-karim",
      senderRaw: "33600000010@s.whatsapp.net",
      content: "Où en est la   sauce ?",
    });
    await markConversationRead(db, lue.message.conversationId);
    // On force l'antériorité du fil non lu APRÈS coup : l'ingestion horodate
    // toutes les lignes à la même seconde dans un test.
    await prisma.conversation.update({
      where: { id: nonLue.message.conversationId },
      data: { lastMessageAt: new Date(Date.now() - 3_600_000) },
    });

    const page = await listConversationItems(db, { filter: "all" });
    expect(page.items.map((c) => c.id)).toEqual([
      lue.message.conversationId,
      nonLue.message.conversationId,
    ]);
    const [premier, second] = page.items;
    // Le plus récent d'abord (lu), le non-lu ancien ensuite — position dictée par
    // le temps, pas par l'état de lecture. Le non-lu reste signalé par le compteur.
    expect(premier!.unreadCount).toBe(0);
    expect(premier!.channelType).toBe(ChannelType.email);
    expect(second!.unreadCount).toBe(1);
    // L'aperçu aplatit les blancs — une ligne de liste ne doit jamais hériter
    // de la mise en forme du corps du message.
    expect(second!.preview).toBe("Où en est la sauce ?");
    expect(second!.channelType).toBe(ChannelType.whatsapp);
    expect(second!.lastMessageSorted).toBe(false);

    // Filtre canal : le fil e-mail sort de la liste WhatsApp.
    const wa = await listConversationItems(db, {
      filter: "all",
      channelType: ChannelType.whatsapp,
    });
    expect(wa.items).toHaveLength(1);
  });

  it("fil : ordre chronologique et sujet par message (matière du cordon)", async () => {
    const { waChannel, db } = await makeAccountWithChannels("ui-fil@test.fr");
    const m1 = await ingestInboundWhatsApp(db, {
      channelId: waChannel.id,
      externalId: "fil-1",
      externalThreadId: "chat-karim",
      senderRaw: "33600000010@s.whatsapp.net",
      content: "Bonjour",
    });
    const m2 = await ingestInboundWhatsApp(db, {
      channelId: waChannel.id,
      externalId: "fil-2",
      externalThreadId: "chat-karim",
      senderRaw: "33600000010@s.whatsapp.net",
      content: "Où en est la sauce ?",
    });

    await ouvrirSujetSurMessage(db, m2.message.id);

    const thread = await getConversationThread(db, m2.message.conversationId);
    // Chronologique (l'inverse de la pile /messages) : le plus ANCIEN d'abord.
    expect(thread.messages.map((m) => m.id)).toEqual([
      m1.message.id,
      m2.message.id,
    ]);
    // Le cordon se BRISE ici : un point creux (sans sujet) puis un point coloré.
    expect(thread.messages[0]!.subject).toBeNull();
    expect(thread.messages[1]!.subject?.id).toBeTruthy();
    expect(thread.channelType).toBe(ChannelType.whatsapp);
  });

  it("un message visé plus ancien que la fenêtre est chargé, avec ce qui le précède et le suit", async () => {
    const { db, waChannel } =
      await makeAccountWithChannels("conv-long@test.fr");
    const ids: string[] = [];
    for (let i = 0; i < 230; i++) {
      const r = await ingestInboundWhatsApp(db, {
        channelId: waChannel.id,
        externalId: `long-${i}`,
        externalThreadId: "chat-long",
        senderRaw: "33600000011@s.whatsapp.net",
        content: `Message ${i}`,
      });
      ids.push(r.message.id);
    }
    // L'ordre du fil est celui des dates : on les espace d'une minute.
    const debut = Date.now() - 230 * 60_000;
    for (const [i, id] of ids.entries()) {
      await db.message.update({
        where: { id },
        data: { createdAt: new Date(debut + i * 60_000) },
      });
    }
    const conversationId = (
      await db.message.findFirstOrThrow({
        where: { id: ids[0]! },
      })
    ).conversationId;

    // Sans visée : les récents, le cinquième message n'y est pas.
    const recents = await getConversationThread(db, conversationId);
    expect(recents.messages).toHaveLength(200);
    expect(recents.messages.some((m) => m.id === ids[5])).toBe(false);

    // Visé : il y est, précédé de ses voisins, suivi de la suite, dans l'ordre.
    const vise = await getConversationThread(db, conversationId, {
      autourDe: ids[5],
    });
    const rendus = vise.messages.map((m) => m.id);
    expect(rendus.slice(0, 7)).toEqual(ids.slice(0, 7));
    expect(rendus).toHaveLength(5 + 180);

    // Un message déjà dans la fenêtre, ou d'un autre fil, ne change rien.
    const dedans = await getConversationThread(db, conversationId, {
      autourDe: ids[229],
    });
    expect(dedans.messages.map((m) => m.id)).toEqual(
      recents.messages.map((m) => m.id),
    );
  });
});

describe("le filtre par boîte (M41.5)", () => {
  it("une conversation se retrouve par chaque adresse où elle est arrivée, et WhatsApp à part", async () => {
    const { account, emailChannel, waChannel, db } =
      await makeAccountWithChannels("contact@boites.test");
    const seconde = await prisma.channel.create({
      data: {
        accountId: account.id,
        name: "Direction",
        type: ChannelType.email,
        identifier: "direction@boites.test",
      },
    });
    const mail = async (
      channelId: string,
      externalId: string,
      senderRaw: string,
      a: string,
    ) =>
      (
        await ingestInboundEmail(db, {
          channelId,
          externalId,
          senderRaw,
          recipients: [a],
          subjectLine: "Bail",
          content: "Bonjour.",
          receivedAt: new Date(),
        })
      ).message;
    // Me Roche écrit aux deux boîtes : une seule conversation, la sienne.
    const roche1 = await mail(
      emailChannel.id,
      "b-1",
      "roche@cabinet.test",
      "contact@boites.test",
    );
    const roche2 = await mail(
      seconde.id,
      "b-2",
      "roche@cabinet.test",
      "direction@boites.test",
    );
    expect(roche2.conversationId).toBe(roche1.conversationId);
    // Le plombier n'écrit qu'à la première.
    const plombier = await mail(
      emailChannel.id,
      "b-3",
      "roux@plomberie.test",
      "contact@boites.test",
    );
    const { message: wa } = await ingestInboundWhatsApp(db, {
      channelId: waChannel.id,
      externalId: "b-wa",
      externalThreadId: "chat-b",
      senderRaw: "+33611111111",
      content: "Tu viens dimanche ?",
      receivedAt: new Date(),
    });

    const par = async (boite: string) =>
      (await listConversationItems(db, { filter: "a_classer", boite })).items
        .map((c) => c.id)
        .sort();
    expect(await par(emailChannel.id)).toEqual(
      [roche1.conversationId, plombier.conversationId].sort(),
    );
    // Elle porte la boîte de son dernier message, et répond aux deux.
    expect(await par(seconde.id)).toEqual([roche1.conversationId]);
    expect(await par(BOITE_WHATSAPP)).toEqual([wa.conversationId]);
    // Un identifiant qui n'en est pas un ne trouve rien.
    expect(await par("ailleurs")).toEqual([]);

    // Ce par quoi l'on filtre : les boîtes e-mail par leur adresse, puis WhatsApp.
    expect(await listBoitesDeConversations(db)).toEqual([
      { id: emailChannel.id, mot: "contact@boites.test" },
      { id: seconde.id, mot: "direction@boites.test" },
      { id: BOITE_WHATSAPP, mot: "WhatsApp" },
    ]);
    // Deux boîtes au même début ne se confondent pas : chacune dit son adresse.
    const homonyme = await prisma.channel.create({
      data: {
        accountId: account.id,
        name: "Autre",
        type: ChannelType.email,
        identifier: "contact@autre.test",
      },
    });
    expect(
      (await listBoitesDeConversations(db))
        .filter((b) => [emailChannel.id, homonyme.id].includes(b.id))
        .map((b) => b.mot),
    ).toEqual(["contact@boites.test", "contact@autre.test"]);
  });
});

/** Combien de conversations dans chaque rang, comptées comme la liste les compte. */
async function rangs(
  db: Parameters<typeof countConversationItems>[0],
  opts: Parameters<typeof countConversationItems>[1] = {},
) {
  const [aTraiter, aClasser, ignorees] = await Promise.all(
    (["a_traiter", "a_classer", "ignored"] as const).map((filter) =>
      countConversationItems(db, { ...opts, filter }),
    ),
  );
  return { aTraiter, aClasser, ignorees };
}

describe("la recherche de la page (M41.3)", () => {
  it("par contact, par sujet ou par dossier, sans casse ni accent — et ce qu'elle reconnaît se choisit", async () => {
    const { emailChannel, db } = await makeAccountWithChannels(
      "contact@recherche.test",
    );
    const mail = async (externalId: string, senderRaw: string, objet: string) =>
      (
        await ingestInboundEmail(db, {
          channelId: emailChannel.id,
          externalId,
          senderRaw,
          recipients: ["contact@recherche.test"],
          subjectLine: objet,
          content: "Bonjour.",
          receivedAt: new Date(),
        })
      ).message;
    // Deux interlocuteurs ont leur fiche, la troisième n'en a pas.
    await createContact(db, {
      firstName: "Jérôme",
      lastName: "Léger",
      email: "jerome@nimes.test",
    });
    await createContact(db, {
      firstName: "Paul",
      lastName: "Roux",
      email: "roux@plomberie.test",
    });
    const jerome = await mail("r-1", "jerome@nimes.test", "Bail");
    const roux = await mail("r-2", "roux@plomberie.test", "Fuite");
    const seule = await mail("r-3", "anna@ailleurs.test", "Salut");
    const activite = await createActivity(db, {
      name: "Le Comptoir",
      color: "teal",
    });
    const dossier = await createFolderInActivity(db, {
      activityId: activite.id,
      name: "Clés et accès",
    });
    const sujet = await ouvrirSujetSurMessage(db, jerome.id, {
      title: "Loyer de Nîmes",
      folderId: dossier.id,
    });
    await ouvrirSujetSurMessage(db, roux.id, { title: "Fuite au sous-sol" });

    const trouve = async (
      criteres: Parameters<typeof listConversationItems>[1],
    ) =>
      (
        await listConversationItems(db, { filter: "a_classer", ...criteres })
      ).items
        .map((c) => c.id)
        .sort();

    // Ce qu'on tape : le nom du contact, l'intitulé du sujet, le nom du dossier.
    expect(await trouve({ q: "jerome" })).toEqual([jerome.conversationId]);
    expect(await trouve({ q: "NIMES" })).toEqual([jerome.conversationId]);
    expect(await trouve({ q: "cles" })).toEqual([jerome.conversationId]);
    expect(await trouve({ q: "fuite" })).toEqual([roux.conversationId]);
    expect(await trouve({ q: "introuvable" })).toEqual([]);
    // Les totaux suivent la recherche, comme la liste.
    expect((await rangs(db, { q: "jerome" })).aClasser).toBe(1);

    // Ce que la recherche reconnaît : les contacts à qui l'on parle, les
    // sujets en cours qu'une conversation nourrit, avec leur dossier.
    const matiere = await matiereDeRecherche(db);
    expect(matiere.contacts.map((c) => c.name).sort()).toEqual([
      "Jérôme Léger",
      "Paul Roux",
    ]);
    expect(matiere.sujets.map((s) => [s.title, s.folderName]).sort()).toEqual([
      ["Fuite au sous-sol", null],
      ["Loyer de Nîmes", "Clés et accès"],
    ]);

    // Un choix devient un filtre exact.
    const leJerome = matiere.contacts.find((c) => c.name === "Jérôme Léger")!;
    expect(await trouve({ contactId: leJerome.id })).toEqual([
      jerome.conversationId,
    ]);
    expect(await trouve({ subjectId: sujet.id })).toEqual([
      jerome.conversationId,
    ]);
    expect(await trouve({ folderId: dossier.id })).toEqual([
      jerome.conversationId,
    ]);
    // Un identifiant qui n'en est pas un ne trouve rien, il ne casse rien.
    expect(await trouve({ contactId: "ailleurs" })).toEqual([]);
    expect(await trouve({ folderId: "ailleurs" })).toEqual([]);
    // Sans rien, tout est là.
    expect(await trouve({})).toEqual(
      [jerome.conversationId, roux.conversationId, seule.conversationId].sort(),
    );

    // La page nomme ce qu'elle pose, et rien de ce que le compte n'a pas.
    expect(
      await nomsDesFiltres(db, {
        contact: leJerome.id,
        sujet: sujet.id,
        dossier: dossier.id,
      }),
    ).toEqual({
      contact: "Jérôme Léger",
      sujet: "Loyer de Nîmes",
      dossier: "Clés et accès",
    });
    expect(
      await nomsDesFiltres(db, {
        contact: "ailleurs",
        sujet: "8f6f2a3e-3a0b-4c58-9f1d-0d0c7b1a2e11",
      }),
    ).toEqual({ contact: null, sujet: null, dossier: null });
  });
});

describe("les trois rangs de la liste (M32.1, M32.2)", () => {
  it("à traiter dès qu'une tâche est ouverte, à classer sinon, ignorées à part — et les totaux ne dépendent pas de la lecture", async () => {
    const { emailChannel, waChannel, db } =
      await makeAccountWithChannels("rangs@test.fr");
    const wa = async (numero: string, texte: string) =>
      (
        await ingestInboundWhatsApp(db, {
          channelId: waChannel.id,
          externalId: `rg-${numero}`,
          externalThreadId: `chat-${numero}`,
          senderRaw: numero,
          content: texte,
          receivedAt: new Date(),
        })
      ).message;
    const karim = await wa("+33611111111", "Il me faudrait votre RIB.");
    const lucas = await wa("+33622222222", "Bonne journée !");
    const pub = await wa("+33633333333", "Promo du mois");
    await ignoreConversation(db, pub.conversationId, { reason: "advertising" });
    const { message: mail } = await ingestInboundEmail(db, {
      channelId: emailChannel.id,
      externalId: "rg-mail",
      senderRaw: "julie@douanes.fr",
      recipients: ["rangs@test.fr"],
      subjectLine: "Devis transport",
      content: "Voici le devis.",
      receivedAt: new Date(),
    });
    const tache = await createTask(db, {
      title: "Renvoyer le RIB",
      messageId: karim.id,
      sourceActor: "ai",
    });
    // Un sujet ouvert porte le message de Karim : son badge se lit sur la ligne.
    const sujet = await createSubject(db, { title: "RIB de Karim" });
    await db.message.updateMany({
      where: { id: karim.id },
      data: { subjectId: sujet.id, status: "linked" },
    });
    await prisma.subjectConversation.create({
      data: {
        accountId: karim.accountId,
        subjectId: sujet.id,
        conversationId: karim.conversationId,
      },
    });

    expect(await rangs(db)).toEqual({
      aTraiter: 1,
      aClasser: 2,
      ignorees: 1,
    });
    // LA LISTE (M41.1) : tout ce qui n'est pas ignoré, les deux rangs réunis —
    // et son compte est celui de ce qu'elle montre.
    const toutes = await listConversationItems(db, { filter: "toutes" });
    expect(toutes.items.map((c) => c.id).sort()).toEqual(
      [karim.conversationId, lucas.conversationId, mail.conversationId].sort(),
    );
    expect(await countConversationItems(db, { filter: "toutes" })).toBe(3);
    expect(
      await countConversationItems(db, {
        filter: "toutes",
        boite: BOITE_WHATSAPP,
      }),
    ).toBe(2);
    // Lire ne change rien aux totaux.
    await markConversationRead(db, karim.conversationId);
    expect((await rangs(db)).aTraiter).toBe(1);
    // Le sélecteur fin borne les totaux comme la liste.
    expect(await rangs(db, { channelType: ChannelType.email })).toEqual({
      aTraiter: 0,
      aClasser: 1,
      ignorees: 0,
    });

    const aTraiter = await listConversationItems(db, { filter: "a_traiter" });
    expect(aTraiter.items.map((c) => c.id)).toEqual([karim.conversationId]);
    expect(aTraiter.items[0]).toMatchObject({
      genre: "personne",
      sujets: [{ id: sujet.id, title: "RIB de Karim" }],
      // la tâche qui attend : sa ligne la nomme (M41.2)
      tache: { id: tache.id, title: "Renvoyer le RIB" },
    });
    // À plusieurs, c'est la plus tôt datée qui se nomme ; faite, elle cède
    // sa place à la suivante.
    const datee = await createTask(db, {
      title: "Appeler la banque",
      messageId: karim.id,
      sourceActor: "user",
      startDate: new Date("2031-01-05"),
    });
    const nommee = async () =>
      (await listConversationItems(db, { filter: "a_traiter" })).items[0]
        ?.tache;
    expect(await nommee()).toMatchObject({ id: datee.id });
    await db.task.updateMany({
      where: { id: datee.id },
      data: { status: "done" },
    });
    expect(await nommee()).toMatchObject({ id: tache.id });
    const aClasser = await listConversationItems(db, { filter: "a_classer" });
    expect(aClasser.items.map((c) => c.id).sort()).toEqual(
      [lucas.conversationId, mail.conversationId].sort(),
    );
    expect(aClasser.items.every((c) => c.tache === null)).toBe(true);

    // Le critère « sujet » : avec un sujet en cours, ou sans — il borne la
    // liste et les totaux, comme le canal et la nature.
    expect(await rangs(db, { sujet: "avec" })).toEqual({
      aTraiter: 1,
      aClasser: 0,
      ignorees: 0,
    });
    expect(await rangs(db, { sujet: "sans" })).toEqual({
      aTraiter: 0,
      aClasser: 2,
      ignorees: 1,
    });
    expect(
      (
        await listConversationItems(db, { filter: "a_traiter", sujet: "avec" })
      ).items.map((c) => c.id),
    ).toEqual([karim.conversationId]);
    expect(
      (await listConversationItems(db, { filter: "a_traiter", sujet: "sans" }))
        .items,
    ).toEqual([]);
    // Un sujet validé n'est plus en cours : la conversation est « sans sujet ».
    await prisma.subject.update({
      where: { id: sujet.id },
      data: { status: "validated" },
    });
    expect((await rangs(db, { sujet: "avec" })).aTraiter).toBe(0);
    expect((await rangs(db, { sujet: "sans" })).aTraiter).toBe(1);
    await prisma.subject.update({
      where: { id: sujet.id },
      data: { status: "open" },
    });

    // La tâche faite, la conversation redescend dans « à classer ».
    await prisma.task.update({
      where: { id: tache.id },
      data: { status: "done" },
    });
    expect(await rangs(db)).toMatchObject({
      aTraiter: 0,
      aClasser: 3,
    });
  });
});
