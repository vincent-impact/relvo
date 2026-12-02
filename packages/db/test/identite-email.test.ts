import { describe, expect, it } from "vitest";
import {
  ChannelType,
  ConversationStatus,
  type OutboundEmail,
  cleDePersonne,
  cleDuFil,
  createSubject,
  deleteChannel,
  emailConversationKey,
  genreDeLaCle,
  ignoreConversation,
  prisma,
  rangerEmail,
  recevoirEmailEntrant,
  sendEmailReply,
  tenantDb,
} from "../src/index";

// M30.1 et M30.2 — UNE CONVERSATION PAR PERSONNE. Ce que ce fichier tient :
//   · un compte NON basculé range ses e-mails comme avant — par objet et par
//     ensemble exact de destinataires ;
//   · un compte basculé a UNE conversation avec une personne, tous objets
//     confondus, à travers toutes ses boîtes ;
//   · à plusieurs, c'est le FIL, et le fil décide : une réponse à un seul y
//     reste, un échange à deux devient un fil quand un destinataire s'ajoute ;
//   · ignorer une personne, c'est ne plus importer aucun de ses e-mails ;
//   · supprimer une boîte n'emporte que ses messages.

// Des dates relatives à maintenant : la réception refuse un message de plus de
// trente jours (PITFALLS #81).
const ilYA = (minutes: number) => new Date(Date.now() - minutes * 60_000);

const KARIM = "karim@sogood.fr";
const LEA = "lea@transports-dumas.fr";

let n = 0;
async function compte(opts: {
  bascule: boolean;
  boites?: number;
  /** Le fournisseur des boîtes — le relais Gmail donne un fil, l'agrégateur non. */
  fournisseur?: "gmail" | "unipile";
}) {
  n += 1;
  const email = `identite-${n}-${Date.now()}@relvo.test`;
  const account = await prisma.account.create({
    data: {
      email,
      firstName: "Mam's",
      lastName: "Crousty",
      // La bascule se pose ici à la main : la méthode qui bascule un compte
      // arrive avec la reprise (M30.7), elle n'existe pas encore.
      basculeAt: opts.bascule ? new Date() : null,
    },
  });
  const boites: { id: string; adresse: string }[] = [];
  for (let i = 0; i < (opts.boites ?? 1); i += 1) {
    const adresse = i === 0 ? email : `magasin-${i}-${email}`;
    const channel = await prisma.channel.create({
      data: {
        accountId: account.id,
        name: `Boîte ${i + 1}`,
        type: ChannelType.email,
        identifier: adresse,
      },
    });
    await prisma.channelConfig.create({
      data: {
        accountId: account.id,
        channelId: channel.id,
        provider: opts.fournisseur ?? "gmail",
        externalAccountId: `acc-${channel.id}`,
        status: "connected",
      },
    });
    boites.push({ id: channel.id, adresse });
  }
  return { account, db: tenantDb(account.id), boites, moi: email };
}

let seq = 0;
async function recu(
  db: ReturnType<typeof tenantDb>,
  channelId: string,
  m: {
    de?: string;
    nom?: string;
    a?: string[];
    objet: string;
    fil?: string;
    minutes?: number;
  },
) {
  seq += 1;
  const r = await recevoirEmailEntrant(db, {
    channelId,
    externalId: `e-${seq}`,
    externalThreadId: m.fil ?? null,
    senderRaw: m.de ?? KARIM,
    senderName: m.nom ?? null,
    recipients: m.a ?? null,
    subjectLine: m.objet,
    content: "…",
    receivedAt: ilYA(m.minutes ?? 100 - seq),
  });
  if (r.ecartee) throw new Error(`le message devait entrer (${r.motif})`);
  return r.message;
}

const FIL = { ref: "f1", thread: "t-1", participants: [KARIM, LEA] };
const FIL_PAR_OBJET = { ref: "f2", thread: null, participants: [KARIM, LEA] };
const faits = (
  f: Partial<Parameters<typeof rangerEmail>[0]>,
): Parameters<typeof rangerEmail>[0] => ({
  channelId: "boite",
  autres: [KARIM],
  interlocuteur: KARIM,
  thread: null,
  objet: "devis cuisine",
  ...f,
});

describe("ranger un e-mail — la règle pure", () => {
  it("avec une personne : son adresse, quel que soit l'objet", () => {
    const r = rangerEmail(faits({}), { filDuThread: null, filsDeLObjet: [] });
    expect(r).toEqual({
      genre: "personne",
      key: cleDePersonne(KARIM),
      adresse: KARIM,
    });
  });

  it("le fil décide : un message seul qui porte l'identifiant d'un fil connu y reste", () => {
    const r = rangerEmail(faits({ thread: "t-1" }), {
      filDuThread: FIL,
      filsDeLObjet: [FIL],
    });
    expect(r).toEqual({ genre: "fil", rejoint: FIL });
  });

  it("un message seul dont l'identifiant de fil n'est celui d'aucun fil va chez la personne, même objet", () => {
    const r = rangerEmail(faits({ thread: "t-9" }), {
      filDuThread: null,
      filsDeLObjet: [FIL_PAR_OBJET],
    });
    expect(r.genre).toBe("personne");
  });

  it("sans identifiant de fil, l'objet en tient lieu — si l'un des participants est du message", () => {
    const candidats = { filDuThread: null, filsDeLObjet: [FIL_PAR_OBJET] };
    expect(rangerEmail(faits({}), candidats)).toEqual({
      genre: "fil",
      rejoint: FIL_PAR_OBJET,
    });
    expect(
      rangerEmail(faits({ autres: ["autre@ailleurs.fr"] }), candidats).genre,
    ).toBe("personne");
  });

  it("à plusieurs, il ouvre un fil : par son identifiant, sinon par son objet et ses participants", () => {
    const vide = { filDuThread: null, filsDeLObjet: [] };
    const parFil = rangerEmail(
      faits({ autres: [KARIM, LEA], thread: "t-2" }),
      vide,
    );
    expect(parFil).toMatchObject({
      genre: "fil",
      rejoint: null,
      key: cleDuFil("boite", "t-2"),
      thread: "t-2",
    });
    const parObjet = rangerEmail(faits({ autres: [KARIM, LEA] }), vide);
    const autresGens = rangerEmail(
      faits({ autres: ["a@x.fr", "b@x.fr"] }),
      vide,
    );
    expect(parObjet).toMatchObject({
      genre: "fil",
      rejoint: null,
      thread: null,
    });
    // Deux « Devis cuisine » de gens différents ne sont pas le même fil.
    expect("key" in parObjet && "key" in autresGens).toBe(true);
    if ("key" in parObjet && "key" in autresGens) {
      expect(parObjet.key).not.toBe(autresGens.key);
    }
  });

  it("à plusieurs, un message qui porte un identifiant ne rejoint par l'objet qu'un fil qui n'en a pas", () => {
    const plusieurs = faits({ autres: [KARIM, LEA], thread: "t-2" });
    expect(
      rangerEmail(plusieurs, { filDuThread: null, filsDeLObjet: [FIL] }),
    ).toMatchObject({ rejoint: null });
    expect(
      rangerEmail(plusieurs, {
        filDuThread: null,
        filsDeLObjet: [FIL_PAR_OBJET],
      }),
    ).toEqual({ genre: "fil", rejoint: FIL_PAR_OBJET });
  });

  it("sans objet, rien ne tient lieu d'identifiant", () => {
    const r = rangerEmail(faits({ objet: "" }), {
      filDuThread: null,
      filsDeLObjet: [{ ...FIL_PAR_OBJET }],
    });
    expect(r.genre).toBe("personne");
  });

  it("un e-mail entre ses propres boîtes a sa conversation, et ne lève jamais", () => {
    const r = rangerEmail(faits({ autres: [], interlocuteur: null }), {
      filDuThread: null,
      filsDeLObjet: [],
    });
    expect(r).toMatchObject({ genre: "personne", adresse: "soi" });
  });
});

describe("un compte non basculé", () => {
  it("range comme avant : un objet, une conversation — et garde à qui le message est parti", async () => {
    const { db, boites, moi } = await compte({ bascule: false });
    const a = await recu(db, boites[0]!.id, { objet: "RIB à jour", a: [moi] });
    const b = await recu(db, boites[0]!.id, { objet: "Palette bloquée" });
    expect(a.conversationId).not.toBe(b.conversationId);
    const conv = await db.conversation.findFirst({
      where: { id: a.conversationId },
    });
    expect(genreDeLaCle(conv!.key)).toBe("ancien");
    expect(a.recipientsRaw).toEqual([moi]);
  });
});

describe("un compte basculé — avec une personne", () => {
  it("une seule conversation, tous objets confondus, titrée par son nom", async () => {
    const { db, boites, moi } = await compte({ bascule: true });
    const a = await recu(db, boites[0]!.id, { objet: "RIB à jour", a: [moi] });
    const b = await recu(db, boites[0]!.id, {
      objet: "Palette bloquée",
      nom: "Karim Benali",
      fil: "t-autre",
    });
    expect(b.conversationId).toBe(a.conversationId);
    const conv = await db.conversation.findFirst({
      where: { id: a.conversationId },
    });
    expect(conv).toMatchObject({
      key: cleDePersonne(KARIM),
      title: "Karim Benali",
      interlocutorRaw: KARIM,
      participantsRaw: [KARIM],
      normalizedSubject: null,
      externalThreadId: null,
    });
    expect(await db.conversation.count()).toBe(1);
  });

  it("toutes les boîtes du compte sont « vous » : la conversation les traverse, et porte la boîte du dernier reçu", async () => {
    const { db, boites, moi } = await compte({ bascule: true, boites: 2 });
    const [a, b] = boites as [(typeof boites)[0], (typeof boites)[0]];
    // Karim écrit aux deux boîtes à la fois : l'autre boîte n'est pas un tiers.
    const premier = await recu(db, a.id, {
      objet: "Livraison de mardi",
      a: [moi, b.adresse],
    });
    const second = await recu(db, b.id, {
      objet: "Autre chose",
      a: [b.adresse],
    });
    expect(second.conversationId).toBe(premier.conversationId);
    const conv = await db.conversation.findFirst({
      where: { id: premier.conversationId },
    });
    expect(conv!.key).toBe(cleDePersonne(KARIM));
    expect(conv!.channelId).toBe(b.id);
  });
});

describe("un compte basculé — à plusieurs", () => {
  it("le fil du fournisseur fait la conversation, et une réponse à un seul y reste", async () => {
    const { db, boites, moi } = await compte({ bascule: true });
    const boite = boites[0]!.id;
    const ouvre = await recu(db, boite, {
      objet: "Devis cuisine",
      a: [moi, LEA],
      fil: "t-devis",
    });
    // Léa ne répond qu'au dirigeant, dans le même fil.
    const seule = await recu(db, boite, {
      de: LEA,
      objet: "Re: Devis cuisine",
      a: [moi],
      fil: "t-devis",
    });
    expect(seule.conversationId).toBe(ouvre.conversationId);
    expect(seule.recipientsRaw).toEqual([moi]);
    const fil = await db.conversation.findFirst({
      where: { id: ouvre.conversationId },
    });
    expect(fil).toMatchObject({
      key: cleDuFil(boite, "t-devis"),
      title: "Devis cuisine",
      externalThreadId: "t-devis",
      participantsRaw: [KARIM, LEA].sort(),
    });
    // Ailleurs que dans ce fil, Léa a sa conversation à elle.
    const direct = await recu(db, boite, {
      de: LEA,
      objet: "Facture de novembre",
      fil: "t-facture",
    });
    expect(direct.conversationId).not.toBe(ouvre.conversationId);
  });

  it("un échange à deux devient un fil quand un destinataire s'ajoute — les messages d'avant restent chez la personne", async () => {
    const { db, boites, moi } = await compte({ bascule: true });
    const boite = boites[0]!.id;
    const avant = await recu(db, boite, {
      objet: "Travaux de la réserve",
      a: [moi],
      fil: "t-travaux",
    });
    const elargi = await recu(db, boite, {
      objet: "Re: Travaux de la réserve",
      a: [moi, LEA],
      fil: "t-travaux",
    });
    const ensuite = await recu(db, boite, {
      objet: "Re: Travaux de la réserve",
      a: [moi],
      fil: "t-travaux",
    });
    expect(elargi.conversationId).not.toBe(avant.conversationId);
    expect(ensuite.conversationId).toBe(elargi.conversationId);
    const personne = await db.conversation.findFirst({
      where: { id: avant.conversationId },
    });
    expect(personne!.key).toBe(cleDePersonne(KARIM));
    expect(
      await db.message.count({ where: { conversationId: personne!.id } }),
    ).toBe(1);
  });

  it("sans identifiant de fil, l'objet en tient lieu, et les participants du fil peuvent changer", async () => {
    const { db, boites, moi } = await compte({ bascule: true });
    const boite = boites[0]!.id;
    const ouvre = await recu(db, boite, {
      objet: "Inventaire de fin d'année",
      a: [moi, LEA],
    });
    const seule = await recu(db, boite, {
      de: LEA,
      objet: "RE: Inventaire de fin d'année",
      a: [moi],
    });
    const elargi = await recu(db, boite, {
      de: LEA,
      objet: "Re: Inventaire de fin d'année",
      a: [moi, KARIM, "compta@sogood.fr"],
    });
    expect(seule.conversationId).toBe(ouvre.conversationId);
    expect(elargi.conversationId).toBe(ouvre.conversationId);
    const fil = await db.conversation.findFirst({
      where: { id: ouvre.conversationId },
    });
    expect(genreDeLaCle(fil!.key)).toBe("fil");
    expect(fil!.externalThreadId).toBeNull();
    expect(fil!.participantsRaw).toEqual(
      ["compta@sogood.fr", KARIM, LEA].sort(),
    );
    // Un autre objet de la même personne, seule : sa conversation à elle.
    const autre = await recu(db, boite, { de: LEA, objet: "Bonne année" });
    expect(autre.conversationId).not.toBe(ouvre.conversationId);
  });

  it("une réponse du dirigeant à une seule personne reste dans le fil", async () => {
    const { db, boites, moi } = await compte({ bascule: true });
    const boite = boites[0]!.id;
    const ouvre = await recu(db, boite, {
      objet: "Devis cuisine",
      a: [moi, LEA],
      fil: "t-devis",
    });
    const sujet = await createSubject(db, {
      title: "Devis de la cuisine",
      createdByActor: "user",
    });
    let envoi: OutboundEmail | null = null;
    const reponse = await sendEmailReply(
      db,
      {
        sendEmail: async (courrier: OutboundEmail) => {
          envoi = courrier;
          return { emailId: "out-fil-1" };
        },
      },
      {
        subjectId: sujet.id,
        channelId: boite,
        conversationId: ouvre.conversationId,
        to: [{ identifier: KARIM }],
        body: "Bien reçu, je regarde.",
      },
    );
    expect(envoi!.enReponseA?.externalThreadId).toBe("t-devis");
    expect(reponse.conversationId).toBe(ouvre.conversationId);
    expect(reponse.recipientsRaw).toEqual([KARIM]);
  });
});

describe("un compte basculé — une boîte dont le fournisseur ne donne pas de fil", () => {
  it("l'agrégateur envoie l'identifiant du message auquel on répond : il ne range pas, l'objet en tient lieu", async () => {
    const { db, boites, moi } = await compte({
      bascule: true,
      fournisseur: "unipile",
    });
    const boite = boites[0]!.id;
    // Trois messages d'un même fil : le premier sans rien, les suivants avec
    // l'identifiant de leur parent — différent à chaque fois.
    const ouvre = await recu(db, boite, {
      objet: "Planning des livraisons",
      a: [moi, LEA],
    });
    const reponse = await recu(db, boite, {
      de: LEA,
      objet: "Re: Planning des livraisons",
      a: [moi, KARIM],
      fil: "parent-1",
    });
    const seule = await recu(db, boite, {
      objet: "Re: Planning des livraisons",
      a: [moi],
      fil: "parent-2",
    });
    expect(reponse.conversationId).toBe(ouvre.conversationId);
    expect(seule.conversationId).toBe(ouvre.conversationId);
    // Le message garde ce que le fournisseur a envoyé ; la conversation, non.
    expect(seule.externalThreadId).toBe("parent-2");
    const fil = await db.conversation.findFirst({
      where: { id: ouvre.conversationId },
    });
    expect(genreDeLaCle(fil!.key)).toBe("fil");
    expect(fil!.externalThreadId).toBeNull();
    // Et un message seul, d'un autre objet, va chez la personne malgré son
    // « identifiant ».
    const direct = await recu(db, boite, {
      objet: "Re: Facture de novembre",
      fil: "parent-3",
    });
    const personne = await db.conversation.findFirst({
      where: { id: direct.conversationId },
    });
    expect(personne!.key).toBe(cleDePersonne(KARIM));
  });
});

describe("un compte basculé — ignorer, c'est ne plus importer", () => {
  it("ignorer une personne écarte tous ses e-mails, quel que soit l'objet — pas ceux d'un fil", async () => {
    const { db, boites, moi } = await compte({ bascule: true });
    const boite = boites[0]!.id;
    const premier = await recu(db, boite, {
      objet: "Promotions de la semaine",
    });
    const fil = await recu(db, boite, {
      objet: "Devis cuisine",
      a: [moi, LEA],
      fil: "t-devis",
    });
    await ignoreConversation(db, premier.conversationId, {
      reason: "advertising",
    });

    const suite = await recevoirEmailEntrant(db, {
      channelId: boite,
      externalId: "ignore-1",
      senderRaw: KARIM,
      recipients: [moi],
      subjectLine: "Un tout autre objet",
      receivedAt: ilYA(5),
    });
    expect(suite).toMatchObject({
      ecartee: true,
      motif: "ignoree",
      conversationId: premier.conversationId,
    });
    expect(
      await emailConversationKey(db, {
        channelId: boite,
        interlocutorRaw: KARIM,
        recipients: [moi],
        subjectLine: "Re: Devis cuisine",
        externalThreadId: "t-devis",
      }),
    ).toBe(cleDuFil(boite, "t-devis"));
    // Dans le fil, qui n'est pas ignoré, Karim est toujours lu.
    const dansLeFil = await recevoirEmailEntrant(db, {
      channelId: boite,
      externalId: "ignore-2",
      externalThreadId: "t-devis",
      senderRaw: KARIM,
      recipients: [moi],
      subjectLine: "Re: Devis cuisine",
      receivedAt: ilYA(4),
    });
    expect(dansLeFil.ecartee).toBe(false);
    if (!dansLeFil.ecartee) {
      expect(dansLeFil.message?.conversationId).toBe(fil.conversationId);
    }
    const ignoree = await db.conversation.findFirst({
      where: { id: premier.conversationId },
    });
    expect(ignoree).toMatchObject({
      status: ConversationStatus.ignored,
      unimportedCount: 1,
    });
  });
});

describe("supprimer une boîte", () => {
  it("n'emporte que ses messages : la conversation qui traverse les boîtes reste, confiée à l'autre", async () => {
    const { db, boites } = await compte({ bascule: true, boites: 2 });
    const [a, b] = boites as [(typeof boites)[0], (typeof boites)[0]];
    const parB = await recu(db, b.id, {
      objet: "Commande de sauce",
      minutes: 50,
    });
    const parA = await recu(db, a.id, { objet: "Relance", minutes: 10 });
    expect(parA.conversationId).toBe(parB.conversationId);
    const seuleDansA = await recu(db, a.id, {
      de: LEA,
      objet: "Facture",
      minutes: 8,
    });

    await deleteChannel(db, a.id);

    const reste = await db.conversation.findFirst({
      where: { id: parB.conversationId },
    });
    expect(reste).toMatchObject({ channelId: b.id, lastMessageId: parB.id });
    expect(
      await db.message.findMany({
        where: { conversationId: parB.conversationId },
        select: { id: true },
      }),
    ).toEqual([{ id: parB.id }]);
    // Ce qui n'était que dans la boîte supprimée part avec elle.
    expect(
      await db.conversation.count({ where: { id: seuleDansA.conversationId } }),
    ).toBe(0);
  });
});
