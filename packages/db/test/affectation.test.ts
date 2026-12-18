import { describe, expect, it } from "vitest";
import {
  ChannelType,
  EVENT_TYPES,
  type OutboundEmail,
  annulerDeliaison,
  appliquerLecture,
  attacherMessages,
  closeSubject,
  createFolder,
  createSubject,
  createTask,
  delierConversation,
  ecrireActualite,
  getConversationFiche,
  getLectureConversation,
  numeroLisible,
  prisma,
  recevoirEmailEntrant,
  sendEmailReply,
  tenantDb,
  validateSubject,
} from "../src/index";

// M30.5 — DÉLIER ET ATTACHER DÉPLACENT DES MESSAGES. Ce que ce fichier tient :
//   · délier sort d'un sujet les messages d'une conversation, pièces et tâches
//     avec eux, et ne crée un sujet que si ce qui sort est vivant ;
//   · une conversation déliée d'un sujet n'y revient plus d'elle-même ;
//   · le geste s'annule ;
//   · attacher fait entrer des messages CHOISIS dans un sujet, existant ou
//     neuf, les sort de celui qu'ils portaient, et ramène la conversation.

const ilYA = (minutes: number) => new Date(Date.now() - minutes * 60_000);
const KARIM = "karim@sogood.fr";

let n = 0;
async function compte() {
  n += 1;
  const email = `affectation-${n}-${Date.now()}@relvo.test`;
  const account = await prisma.account.create({
    data: {
      email,
      firstName: "Mam's",
      lastName: "Crousty",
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
async function mail(c: Compte, objet: string, minutes: number) {
  seq += 1;
  const r = await recevoirEmailEntrant(c.db, {
    channelId: c.boite.id,
    externalId: `af-${seq}`,
    senderRaw: KARIM,
    recipients: [c.moi],
    subjectLine: objet,
    content: "Bonjour.",
    receivedAt: ilYA(minutes),
  });
  if (r.ecartee) throw new Error(`le message devait entrer (${r.motif})`);
  return r.message;
}
const sujetDe = async (c: Compte, id: string) =>
  (await c.db.message.findFirstOrThrow({ where: { id } })).subjectId;
const tacheDe = async (c: Compte, id: string) =>
  (await c.db.task.findFirstOrThrow({ where: { id } })).subjectId;

/** Le sujet prend tout ce que la conversation a de libre. */
async function toutAttacher(
  c: Compte,
  subjectId: string,
  conversationId: string,
) {
  const libres = await c.db.message.findMany({
    where: { conversationId, subjectId: null },
    select: { id: true },
  });
  await attacherMessages(c.db, {
    conversationId,
    messageIds: libres.map((m) => m.id),
    subjectId,
  });
}

describe("délier", () => {
  it("sort du sujet les messages de la conversation, pièces et tâches avec eux — sans rien créer quand rien n'est vivant", async () => {
    const c = await compte();
    const m1 = await mail(c, "Palette bloquée", 60);
    const m2 = await mail(c, "Re: Palette bloquée", 50);
    const sujet = await createSubject(c.db, {
      title: "Palette bloquée à Narbonne",
      createdByActor: "user",
    });
    await toutAttacher(c, sujet.id, m1.conversationId);
    const faite = await createTask(c.db, {
      title: "Appeler le dépôt",
      messageId: m1.id,
      subjectId: sujet.id,
    });
    await c.db.task.updateMany({
      where: { id: faite.id },
      data: { status: "done" },
    });
    await prisma.attachment.create({
      data: {
        accountId: c.account.id,
        messageId: m2.id,
        subjectId: sujet.id,
        name: "bl.pdf",
        mimeType: "application/pdf",
      },
    });

    const r = await delierConversation(c.db, {
      subjectId: sujet.id,
      conversationId: m1.conversationId,
    });

    expect(r).toMatchObject({
      sujetCree: null,
      actualiteReprise: false,
      lien: true,
    });
    expect(r.messageIds.sort()).toEqual([m1.id, m2.id].sort());
    expect(await sujetDe(c, m1.id)).toBeNull();
    expect(await sujetDe(c, m2.id)).toBeNull();
    expect(await tacheDe(c, faite.id)).toBeNull();
    expect(
      (
        await prisma.attachment.findFirstOrThrow({
          where: { messageId: m2.id },
        })
      ).subjectId,
    ).toBeNull();
    expect(await c.db.subjectConversation.count()).toBe(0);
    expect(await c.db.subject.count()).toBe(1);
    const conv = await c.db.conversation.findFirstOrThrow({
      where: { id: m1.conversationId },
    });
    expect(conv.sujetsDelies).toEqual([sujet.id]);
    const journal = await c.db.eventLog.findFirstOrThrow({
      where: { eventType: EVENT_TYPES.conversationDetached },
    });
    expect(journal.metadata).toMatchObject({ messages: 2, taches: 1 });
  });

  it("crée un sujet quand une tâche est encore ouverte : dans le dossier de l'ancien, et la tâche le suit", async () => {
    const c = await compte();
    await c.db.folder.create({
      data: { name: "Général", slug: "general", isDefault: true } as never,
    });
    const dossier = await createFolder(c.db, { name: "Logistique" });
    const m1 = await mail(c, "Palette bloquée", 60);
    const sujet = await createSubject(c.db, {
      title: "Mauvais sujet",
      folderId: dossier.id,
      createdByActor: "user",
    });
    await toutAttacher(c, sujet.id, m1.conversationId);
    const tache = await createTask(c.db, {
      title: "Débloquer la palette",
      messageId: m1.id,
      subjectId: sujet.id,
      sourceActor: "ai",
    });

    const r = await delierConversation(c.db, {
      subjectId: sujet.id,
      conversationId: m1.conversationId,
    });

    expect(r.sujetCree).toMatchObject({ title: "Débloquer la palette" });
    const ne = await c.db.subject.findFirstOrThrow({
      where: { id: r.sujetCree!.id },
    });
    expect(ne).toMatchObject({ folderId: dossier.id, status: "open" });
    expect(await sujetDe(c, m1.id)).toBe(ne.id);
    expect(await tacheDe(c, tache.id)).toBe(ne.id);
    expect(
      await c.db.subjectConversation.findMany({
        select: { subjectId: true },
      }),
    ).toEqual([{ subjectId: ne.id }]);
  });

  it("crée un sujet quand l'actualité de la conversation portait le sujet quitté, et l'actualité le suit", async () => {
    const c = await compte();
    const m1 = await mail(c, "Palette bloquée", 60);
    const sujet = await createSubject(c.db, {
      title: "Mauvais sujet",
      createdByActor: "user",
    });
    await attacherMessages(c.db, {
      conversationId: m1.conversationId,
      messageIds: [m1.id],
      subjectId: sujet.id,
    });
    await ecrireActualite(c.db, {
      conversationId: m1.conversationId,
      title: "Palette bloquée à Narbonne",
      summary: "La palette de Karim est retenue au dépôt.",
      subjectId: sujet.id,
    });

    const r = await delierConversation(c.db, {
      subjectId: sujet.id,
      conversationId: m1.conversationId,
    });

    expect(r).toMatchObject({
      actualiteReprise: true,
      sujetCree: { title: "Palette bloquée à Narbonne" },
    });
    const conv = await c.db.conversation.findFirstOrThrow({
      where: { id: m1.conversationId },
    });
    expect(conv.actualiteSubjectId).toBe(r.sujetCree!.id);
    expect(
      (await c.db.subject.findFirstOrThrow({ where: { id: r.sujetCree!.id } }))
        .summary,
    ).toBe("La palette de Karim est retenue au dépôt.");
  });

  it("une conversation déliée d'un sujet n'y revient plus d'elle-même : la lecture ne le lui montre plus, et refuse d'y ranger", async () => {
    const c = await compte();
    const m1 = await mail(c, "Palette bloquée", 60);
    const sujet = await createSubject(c.db, {
      title: "Livraison de décembre",
      createdByActor: "user",
    });
    await attacherMessages(c.db, {
      conversationId: m1.conversationId,
      messageIds: [m1.id],
      subjectId: sujet.id,
    });
    await delierConversation(c.db, {
      subjectId: sujet.id,
      conversationId: m1.conversationId,
    });

    const lue = await getLectureConversation(c.db, m1.conversationId);
    expect(lue.sujetsDelies).toEqual([sujet.id]);
    expect(lue.precedents).toEqual([]);

    // Le modèle le choisirait quand même : le domaine écarte le rattachement.
    const m2 = await mail(c, "Suite", 5);
    const ecrit = await appliquerLecture(c.db, {
      conversationId: m2.conversationId,
      messageIds: [m2.id],
      nature: "professional",
      forte: false,
      lienActualite: null,
      rattachement: {
        vers: "sujet",
        subjectId: sujet.id,
        chemin: "liaison",
        preuve: "la même livraison",
        emporteActualite: false,
        rouvre: false,
        regle: false,
      },
      actualite: null,
      resumeSujet: null,
      tasks: [],
      completedTaskIds: [],
      obsoleteTaskIds: [],
      rienASur: false,
      proposal: {},
    });
    expect(ecrit.rattachementEcarte).toBe(true);
    expect(await sujetDe(c, m2.id)).toBeNull();

    // Le dirigeant, lui, l'y ramène — et la conversation n'est plus déliée.
    await attacherMessages(c.db, {
      conversationId: m2.conversationId,
      messageIds: [m2.id],
      subjectId: sujet.id,
    });
    expect(
      (await getLectureConversation(c.db, m1.conversationId)).sujetsDelies,
    ).toEqual([]);
  });

  it("s'annule : tout revient, et le sujet né du geste disparaît", async () => {
    const c = await compte();
    const m1 = await mail(c, "Palette bloquée", 60);
    const sujet = await createSubject(c.db, {
      title: "Palette bloquée à Narbonne",
      createdByActor: "user",
    });
    await toutAttacher(c, sujet.id, m1.conversationId);
    const tache = await createTask(c.db, {
      title: "Débloquer la palette",
      messageId: m1.id,
      subjectId: sujet.id,
    });
    const r = await delierConversation(c.db, {
      subjectId: sujet.id,
      conversationId: m1.conversationId,
    });
    expect(r.sujetCree).not.toBeNull();

    const annule = await annulerDeliaison(c.db, {
      subjectId: r.subjectId,
      conversationId: r.conversationId,
      messageIds: r.messageIds,
      taskIds: r.taskIds,
      sujetCreeId: r.sujetCree!.id,
      actualiteReprise: r.actualiteReprise,
      lien: r.lien,
    });

    expect(annule.messages).toBe(1);
    expect(await sujetDe(c, m1.id)).toBe(sujet.id);
    expect(await tacheDe(c, tache.id)).toBe(sujet.id);
    expect(await c.db.subject.count()).toBe(1);
    expect(
      await c.db.subjectConversation.findMany({
        select: { subjectId: true },
      }),
    ).toEqual([{ subjectId: sujet.id }]);
    expect(
      (
        await c.db.conversation.findFirstOrThrow({
          where: { id: m1.conversationId },
        })
      ).sujetsDelies,
    ).toEqual([]);
  });
});

describe("attacher", () => {
  it("fait entrer les messages choisis, et eux seuls, dans un sujet neuf — leurs tâches avec eux", async () => {
    const c = await compte();
    const m1 = await mail(c, "RIB à jour", 60);
    const m2 = await mail(c, "Palette bloquée", 50);
    expect(m1.conversationId).toBe(m2.conversationId);
    const tache = await createTask(c.db, {
      title: "Débloquer la palette",
      messageId: m2.id,
    });

    const r = await attacherMessages(c.db, {
      conversationId: m2.conversationId,
      messageIds: [m2.id],
      nouveau: { title: "Palette bloquée à Narbonne" },
    });

    expect(r).toMatchObject({ cree: true, messages: 1, taches: 1 });
    expect(await sujetDe(c, m2.id)).toBe(r.subjectId);
    expect(await sujetDe(c, m1.id)).toBeNull();
    expect(await tacheDe(c, tache.id)).toBe(r.subjectId);
    expect(
      await c.db.subjectConversation.findMany({
        select: { subjectId: true },
      }),
    ).toEqual([{ subjectId: r.subjectId }]);
  });

  it("sort un message du sujet qu'il portait, et délie ce sujet de la conversation s'il n'y porte plus rien", async () => {
    const c = await compte();
    const m1 = await mail(c, "RIB à jour", 60);
    const a = await attacherMessages(c.db, {
      conversationId: m1.conversationId,
      messageIds: [m1.id],
      nouveau: { title: "Mauvais sujet" },
    });
    const bon = await createSubject(c.db, {
      title: "RIB de Karim",
      createdByActor: "user",
    });

    const r = await attacherMessages(c.db, {
      conversationId: m1.conversationId,
      messageIds: [m1.id],
      subjectId: bon.id,
    });

    expect(r).toMatchObject({ cree: false, messages: 1 });
    expect(await sujetDe(c, m1.id)).toBe(bon.id);
    expect(
      await c.db.subjectConversation.findMany({
        select: { subjectId: true },
      }),
    ).toEqual([{ subjectId: bon.id }]);
    const journal = await c.db.eventLog.findFirstOrThrow({
      where: {
        eventType: EVENT_TYPES.conversationAttached,
        subjectId: bon.id,
      },
    });
    expect(journal.metadata).toMatchObject({
      messages: 1,
      depuis: [a.subjectId],
    });
  });

  it("l'actualité sans sujet prend le sujet quand le dernier message y entre", async () => {
    const c = await compte();
    const m1 = await mail(c, "Palette bloquée", 60);
    await ecrireActualite(c.db, {
      conversationId: m1.conversationId,
      title: "Palette bloquée à Narbonne",
      summary: "La palette est retenue.",
    });

    const r = await attacherMessages(c.db, {
      conversationId: m1.conversationId,
      messageIds: [m1.id],
      nouveau: { title: "Palette bloquée à Narbonne" },
    });

    expect(
      (
        await c.db.conversation.findFirstOrThrow({
          where: { id: m1.conversationId },
        })
      ).actualiteSubjectId,
    ).toBe(r.subjectId);
  });

  it("un sujet fermé ne reçoit rien ; un sujet validé se rouvre quand une tâche ouverte y entre", async () => {
    const c = await compte();
    const m1 = await mail(c, "Palette bloquée", 60);
    await createTask(c.db, { title: "Débloquer la palette", messageId: m1.id });
    const ferme = await createSubject(c.db, {
      title: "Ancien",
      createdByActor: "user",
    });
    await closeSubject(c.db, ferme.id);
    await expect(
      attacherMessages(c.db, {
        conversationId: m1.conversationId,
        messageIds: [m1.id],
        subjectId: ferme.id,
      }),
    ).rejects.toThrow(/corbeille/);

    const valide = await createSubject(c.db, {
      title: "Palette",
      createdByActor: "user",
    });
    await validateSubject(c.db, valide.id);
    await attacherMessages(c.db, {
      conversationId: m1.conversationId,
      messageIds: [m1.id],
      subjectId: valide.id,
    });
    expect(
      (await c.db.subject.findFirstOrThrow({ where: { id: valide.id } }))
        .status,
    ).toBe("open");
  });
});

describe("la fiche d'une conversation (M30.3, M32)", () => {
  it("déduit le rang des tâches ouvertes, et compte ce que chaque sujet porte ici — et ce qui n'a pas de sujet", async () => {
    const c = await compte();
    const m1 = await mail(c, "RIB à jour", 60);
    const m2 = await mail(c, "Palette bloquée", 50);
    const m3 = await mail(c, "Re: Palette bloquée", 40);
    let fiche = await getConversationFiche(c.db, m1.conversationId);
    expect(fiche).toMatchObject({
      rang: "a_classer",
      genre: "personne",
      canal: "email",
      // sa boîte, en court — ce que l'en-tête de sa page dit (« Reçu sur … »)
      boite: `${c.moi.split("@")[0]}@`,
      identifiant: KARIM,
      actualite: null,
      sujets: [],
      sansSujet: { messages: 3, taches: 0 },
    });

    const r = await attacherMessages(c.db, {
      conversationId: m2.conversationId,
      messageIds: [m2.id, m3.id],
      nouveau: { title: "Palette bloquée à Narbonne" },
    });
    await createTask(c.db, {
      title: "Débloquer la palette",
      messageId: m3.id,
      subjectId: r.subjectId,
    });
    await createTask(c.db, { title: "Renvoyer le RIB", messageId: m1.id });
    await ecrireActualite(c.db, {
      conversationId: m1.conversationId,
      title: "Palette bloquée à Narbonne",
      summary: "La palette est retenue au dépôt.",
      subjectId: r.subjectId,
    });

    fiche = await getConversationFiche(c.db, m1.conversationId);
    expect(fiche).toMatchObject({
      rang: "a_traiter",
      actualite: {
        title: "Palette bloquée à Narbonne",
        summary: "La palette est retenue au dépôt.",
      },
      sujets: [
        {
          id: r.subjectId,
          status: "open",
          messages: 2,
          taches: 1,
        },
      ],
      sansSujet: { messages: 1, taches: 1 },
    });
    expect(fiche.taches).toHaveLength(2);
  });
});

describe("l'identifiant d'une conversation de messagerie", () => {
  it("un numéro se lit ; sans chiffre, ce n'en est pas un et rien ne se dit", () => {
    expect(numeroLisible("33612345678@s.whatsapp.net")).toBe(
      "+33 6 12 34 56 78",
    );
    expect(numeroLisible("+44 20 7946 0958")).toBe("+442079460958");
    expect(numeroLisible("karim@sogood-distribution.fr")).toBeNull();
    expect(numeroLisible("")).toBeNull();
  });
});

describe("répondre par e-mail à une personne (M32.11)", () => {
  it("les objets en cours, le dernier reçu en tête ; la réponse part dans l'objet choisi, un nouvel objet ne répond à rien", async () => {
    const c = await compte();
    const devis = await mail(c, "Devis sauces 2027", 600);
    await mail(c, "Facture de novembre", 60);
    const fiche = await getConversationFiche(c.db, devis.conversationId);
    expect(fiche.objets).toEqual([
      { cle: "facture de novembre", libelle: "Facture de novembre" },
      { cle: "devis sauces 2027", libelle: "Devis sauces 2027" },
    ]);

    const envois: OutboundEmail[] = [];
    const port = {
      sendEmail: async (courrier: OutboundEmail) => {
        envois.push(courrier);
        return { emailId: `out-${envois.length}` };
      },
    };
    // Sans sujet : la conversation n'en porte aucun.
    const reponse = await sendEmailReply(c.db, port, {
      channelId: c.boite.id,
      conversationId: devis.conversationId,
      to: [{ identifier: KARIM }],
      objet: "devis sauces 2027",
      body: "D'accord pour le devis.",
    });
    expect(envois[0]).toMatchObject({
      subject: "Re: Devis sauces 2027",
      enReponseA: { externalId: devis.externalId },
    });
    expect(reponse).toMatchObject({
      conversationId: devis.conversationId,
      subjectId: null,
    });

    const neuf = await sendEmailReply(c.db, port, {
      channelId: c.boite.id,
      conversationId: devis.conversationId,
      to: [{ identifier: KARIM }],
      nouvelObjet: "Commande de janvier",
      body: "Bonjour Karim, voici ma commande.",
    });
    expect(envois[1]).toMatchObject({
      subject: "Commande de janvier",
      enReponseA: null,
    });
    // Un nouvel e-mail à la même personne reste dans sa conversation.
    expect(neuf.conversationId).toBe(devis.conversationId);
  });
});
