import { describe, expect, it } from "vitest";
import {
  appliquerLecture,
  avancerLecture,
  compteEstBascule,
  createSubject,
  createTask,
  getLectureEvenement,
  ingestInboundWhatsApp,
  openSubjectOnConversation,
  prisma,
  recevoirEmailEntrant,
  tenantDb,
} from "../src/index";
import { ChannelType } from "../src/generated/prisma/enums";

// L'ÉVÉNEMENT À LIRE (M31.10) — ce que la lecture d'un compte BASCULÉ lit de
// la base : l'e-mail qui arrive, ou la salve de messagerie depuis la dernière
// lecture. Et ce que la bascule change à la réception : plus d'écoute.

const MIN = 60_000;
const ilYA = (minutes: number) => new Date(Date.now() - minutes * MIN);
const FENETRE = 2 * 60 * MIN;
const KARIM = "karim@sogood.fr";
const LEA = "lea@transports-dumas.fr";

let n = 0;
async function compte(opts: { bascule: boolean; fournisseur?: string }) {
  n += 1;
  const email = `evenement-${n}-${Date.now()}@relvo.test`;
  const account = await prisma.account.create({
    data: {
      email,
      firstName: "Sabrina",
      lastName: "Haddad",
      // La bascule se pose ici à la main : ce compte naît vide, il n'a rien
      // à reprendre (`basculerLeCompte`, M30.7).
      basculeAt: opts.bascule ? new Date() : null,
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
      provider: opts.fournisseur ?? "gmail",
      externalAccountId: `acc-${boite.id}`,
      status: "connected",
    },
  });
  const whatsapp = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "WhatsApp",
      type: ChannelType.whatsapp,
      identifier: "33600000000",
    },
  });
  return { account, boite, whatsapp, moi: email, db: tenantDb(account.id) };
}
type Compte = Awaited<ReturnType<typeof compte>>;

let seq = 0;
async function wa(
  c: Compte,
  content: string,
  minutes: number,
  o: { groupe?: boolean; fil?: string } = {},
) {
  seq += 1;
  const { message } = await ingestInboundWhatsApp(c.db, {
    channelId: c.whatsapp.id,
    externalId: `w-${seq}`,
    externalThreadId: o.fil ?? "chat-karim",
    senderRaw: "33611111111@s.whatsapp.net",
    senderName: "Karim",
    isGroup: o.groupe ?? false,
    content,
    receivedAt: ilYA(minutes),
  });
  return message;
}
async function mail(
  c: Compte,
  m: {
    de?: string;
    a?: string[];
    objet: string;
    fil?: string;
    minutes: number;
  },
) {
  seq += 1;
  const r = await recevoirEmailEntrant(c.db, {
    channelId: c.boite.id,
    externalId: `e-${seq}`,
    externalThreadId: m.fil ?? null,
    senderRaw: m.de ?? KARIM,
    senderName: null,
    recipients: m.a ?? [c.moi],
    subjectLine: m.objet,
    content: "Bonjour, ci-joint.",
    receivedAt: ilYA(m.minutes),
  });
  if (r.ecartee) throw new Error(`le message devait entrer (${r.motif})`);
  return r.message;
}
const lire = (c: Compte, m: { id: string; conversationId: string }) =>
  getLectureEvenement(c.db, {
    conversationId: m.conversationId,
    messageId: m.id,
    fenetreSalveMs: FENETRE,
  });

describe("la bascule à la réception : plus d'écoute", () => {
  it("un compte basculé ne range plus un message par l'écoute de sa conversation ; un autre, si", async () => {
    for (const bascule of [false, true]) {
      const c = await compte({ bascule });
      expect(await compteEstBascule(c.db, c.account.id)).toBe(bascule);
      const m1 = await wa(c, "Une palette est bloquée.", 30);
      const sujet = await openSubjectOnConversation(c.db, {
        conversationId: m1.conversationId,
        anchorMessageId: m1.id,
        title: "Palette",
      });
      const m2 = await wa(c, "Autre chose : le RIB.", 5);
      expect(m2.subjectId).toBe(bascule ? null : sujet.id);
    }
  });

  it("un groupe de messagerie garde son écoute, même sur un compte basculé", async () => {
    const c = await compte({ bascule: true });
    const o = { groupe: true, fil: "chat-equipe" };
    const m1 = await wa(c, "Qui récupère la palette ?", 30, o);
    const sujet = await openSubjectOnConversation(c.db, {
      conversationId: m1.conversationId,
      anchorMessageId: m1.id,
      title: "Palette",
    });
    const m2 = await wa(c, "Moi, à 14 h.", 5, o);
    expect(m2.subjectId).toBe(sujet.id);
    expect((await lire(c, m2)).conversation.groupe).toBe(true);
  });
});

describe("getLectureEvenement — la messagerie", () => {
  it("la salve : les messages entrés depuis la dernière lecture, dans la fenêtre, avec les tâches ouvertes", async () => {
    const c = await compte({ bascule: true });
    const vieux = await wa(c, "Bonne année !", 600);
    const m1 = await wa(c, "Une palette est bloquée.", 10);
    const m2 = await wa(c, "Vous pouvez m'envoyer le BL ?", 9);
    await createTask(c.db, { title: "Rappeler Karim", messageId: vieux.id });

    const ev = await lire(c, m2);
    expect(ev.conversation).toMatchObject({
      canal: "whatsapp",
      genre: "whatsapp",
      groupe: false,
      ignoree: false,
      serie: 0,
      lectureUntil: null,
    });
    // Hors de la fenêtre : le message d'il y a dix heures n'est pas relu.
    expect(ev.messages.map((m) => m.id)).toEqual([m1.id, m2.id]);
    expect(ev.messages[0]).toMatchObject({
      sens: "incoming",
      nom: "Karim",
      texte: "Une palette est bloquée.",
      pieces: [],
    });
    expect(ev.dernierId).toBe(m2.id);
    expect(ev.declencheur.dejaLu).toBe(false);
    expect(ev.taches.map((t) => [t.titre, t.sujetRef])).toEqual([
      ["Rappeler Karim", null],
    ]);
    expect(ev.nouveauFil).toBe(false);
    expect(ev.sujetDuFilId).toBeNull();

    // Une lecture appliquée avance le repère : la salve suivante part de là.
    await appliquerLecture(c.db, {
      conversationId: m1.conversationId,
      messageIds: [m1.id, m2.id],
      nature: "professional",
      forte: false,
      lienActualite: null,
      rattachement: null,
      actualite: { title: "Palette", summary: "Une palette est bloquée." },
      resumeSujet: null,
      tasks: [],
      completedTaskIds: [],
      obsoleteTaskIds: [],
      rienASur: false,
      proposal: null,
    });
    expect((await lire(c, m2)).declencheur.dejaLu).toBe(true);
    const m3 = await wa(c, "Merci !", 1);
    const suite = await lire(c, m3);
    expect(suite.messages.map((m) => m.id)).toEqual([m3.id]);
    expect(suite.declencheur.dejaLu).toBe(false);
    // Le déclencheur n'est plus le dernier : sa salve continue.
    expect((await lire(c, m1)).dernierId).toBe(m3.id);
  });

  it("le repère avance sans jamais reculer", async () => {
    const c = await compte({ bascule: true });
    const m1 = await wa(c, "Promo", 10);
    const m2 = await wa(c, "Promo encore", 5);
    await avancerLecture(c.db, {
      conversationId: m1.conversationId,
      jusqua: m2.createdAt,
    });
    await avancerLecture(c.db, {
      conversationId: m1.conversationId,
      jusqua: m1.createdAt,
    });
    const conv = await prisma.conversation.findUniqueOrThrow({
      where: { id: m1.conversationId },
    });
    expect(conv.lectureUntil?.getTime()).toBe(m2.createdAt.getTime());
  });
});

describe("getLectureEvenement — l'e-mail", () => {
  it("avec une personne : l'e-mail seul, les autres sans « vous », et le fil par son objet", async () => {
    const c = await compte({ bascule: true, fournisseur: "unipile" });
    const m1 = await mail(c, { objet: "Devis toiture", minutes: 60 });
    const premier = await lire(c, m1);
    expect(premier.conversation).toMatchObject({
      canal: "email",
      genre: "email-personne",
      adresses: [KARIM],
    });
    expect(premier.messages.map((m) => m.id)).toEqual([m1.id]);
    expect(premier.messages[0]).toMatchObject({
      expediteur: KARIM,
      objet: "Devis toiture",
    });
    // Premier e-mail de cet objet dans la conversation : un nouveau fil.
    expect(premier.nouveauFil).toBe(true);
    expect(premier.sujetDuFilId).toBeNull();

    // Il est rangé dans un sujet ; la réponse du même objet le sait.
    const sujet = await createSubject(c.db, { title: "Devis toiture" });
    await appliquerLecture(c.db, {
      conversationId: m1.conversationId,
      messageIds: [m1.id],
      nature: "professional",
      forte: false,
      lienActualite: null,
      rattachement: {
        vers: "sujet",
        subjectId: sujet.id,
        chemin: "liaison",
        preuve: "le devis de la toiture",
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
      proposal: null,
    });
    // Par e-mail, c'est le journal qui dit qu'un message a été lu.
    expect((await lire(c, m1)).declencheur.dejaLu).toBe(true);
    const m2 = await mail(c, { objet: "RE: Devis toiture", minutes: 30 });
    // Même personne, même conversation — et aucune écoute ne l'a rangé.
    expect(m2.conversationId).toBe(m1.conversationId);
    expect(m2.subjectId).toBeNull();
    const reponse = await lire(c, m2);
    expect(reponse.declencheur.dejaLu).toBe(false);
    expect(reponse.nouveauFil).toBe(false);
    expect(reponse.sujetDuFilId).toBe(sujet.id);
    // Un autre objet : un nouveau fil, dans la même conversation.
    const m3 = await mail(c, { objet: "Facture de novembre", minutes: 10 });
    const autre = await lire(c, m3);
    expect(autre.nouveauFil).toBe(true);
    expect(autre.sujetDuFilId).toBeNull();
  });

  it("à plusieurs : un fil, reconnu par l'identifiant du fournisseur", async () => {
    const c = await compte({ bascule: true });
    const m1 = await mail(c, {
      objet: "Livraison Narbonne",
      a: [c.moi, LEA],
      fil: "t-1",
      minutes: 60,
    });
    const sujet = await createSubject(c.db, { title: "Livraison Narbonne" });
    await c.db.message.updateMany({
      where: { id: m1.id },
      data: { subjectId: sujet.id },
    });
    const m2 = await mail(c, {
      de: LEA,
      objet: "Un tout autre objet",
      a: [c.moi, KARIM],
      fil: "t-1",
      minutes: 30,
    });
    const ev = await lire(c, m2);
    expect(ev.conversation.genre).toBe("email-fil");
    expect(ev.conversation.adresses).toEqual([KARIM, LEA].sort());
    expect(ev.nouveauFil).toBe(false);
    expect(ev.sujetDuFilId).toBe(sujet.id);
  });
});

describe("appliquerLecture — un message déjà rangé", () => {
  it("ne bouge pas : la tâche va dans le sujet qu'il porte, et aucun sujet ne s'ouvre", async () => {
    const c = await compte({ bascule: true });
    const sujet = await createSubject(c.db, { title: "Devis toiture" });
    const autre = await createSubject(c.db, { title: "Autre" });
    const m1 = await wa(c, "Je vous envoie le devis demain.", 5);
    await c.db.message.updateMany({
      where: { id: m1.id },
      data: { subjectId: sujet.id },
    });
    const avant = await prisma.subject.count();
    for (const rattachement of [
      {
        vers: "nouveau" as const,
        title: "Nouveau",
        folderName: null,
        critere: "suivi",
        procheDeId: null,
        emporteActualite: false,
      },
      {
        vers: "sujet" as const,
        subjectId: autre.id,
        chemin: "liaison" as const,
        preuve: "le devis",
        emporteActualite: false,
        rouvre: false,
        regle: false,
      },
    ]) {
      const r = await appliquerLecture(c.db, {
        conversationId: m1.conversationId,
        messageIds: [m1.id],
        nature: null,
        forte: false,
        lienActualite: null,
        rattachement,
        actualite: null,
        resumeSujet: "Un autre résumé.",
        tasks: [
          {
            title: `Envoyer le devis (${rattachement.vers})`,
            kind: "other",
            startDate: null,
            startTime: null,
            endDate: null,
            endTime: null,
            reason: "Il s'y engage.",
          },
        ],
        completedTaskIds: [],
        obsoleteTaskIds: [],
        rienASur: false,
        proposal: null,
      });
      expect(r.subject).toEqual({
        id: sujet.id,
        reference: sujet.reference,
        opened: false,
      });
      expect(r.attachedMessageIds).toEqual([]);
      expect(r.resumeEcrit).toBe(false);
      const t = await prisma.task.findUniqueOrThrow({
        where: { id: r.taskIds[0] },
      });
      expect(t.subjectId).toBe(sujet.id);
    }
    expect(await prisma.subject.count()).toBe(avant);
    expect(
      (await prisma.message.findUniqueOrThrow({ where: { id: m1.id } }))
        .subjectId,
    ).toBe(sujet.id);
  });
});
