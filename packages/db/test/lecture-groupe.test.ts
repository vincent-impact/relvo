import { describe, expect, it } from "vitest";
import {
  ChannelType,
  appliquerLecture,
  compterSujetsNesDesGroupes,
  createSubject,
  getLectureGroupe,
  ignoreConversation,
  ingestInboundWhatsApp,
  ingestOutboundWhatsApp,
  listGroupesDus,
  noterIdentites,
  noterReponseAuDirigeant,
  openSubjectOnConversation,
  prisma,
  recordTriageVerdict,
  rendreLecture,
  reserverLecture,
  tenantDb,
  upsertChannelConfig,
  type AppliquerLectureInput,
} from "../src/index";

// LA LECTURE D'UN GROUPE (M34.4) — ce que le domaine en donne à lire et ce
// qu'il en écrit : tout ce qui s'est dit depuis la dernière lecture, mentions
// lisibles ; quels groupes sont dus au matin et à la mi-journée ; le repère
// qui se réserve ; et, à l'écriture, les messages désignés qui entrent seuls
// dans le sujet, chaque tâche sur son message.

const pause = (ms = 15) => new Promise((r) => setTimeout(r, ms));

let n = 0;
async function compte() {
  n += 1;
  const account = await prisma.account.create({
    data: {
      email: `lecture-groupe-${n}-${Date.now()}@relvo.test`,
      firstName: "Sabrina",
      lastName: "Haddad",
    },
  });
  const db = tenantDb(account.id);
  const canal = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "WhatsApp",
      type: ChannelType.whatsapp,
      identifier: "33600000000",
    },
  });
  await upsertChannelConfig(db, canal.id, {
    provider: "unipile",
    status: "connected",
    lastSyncAt: new Date("2026-10-20T10:00:00Z"),
  });
  let i = 0;
  /** Un message reçu dans un groupe. */
  const dire = async (
    content: string,
    o: { chat?: string; de?: string; nom?: string; mention?: boolean } = {},
  ) => {
    i += 1;
    await pause();
    const { message } = await ingestInboundWhatsApp(db, {
      channelId: canal.id,
      externalId: `g-${n}-${i}`,
      externalThreadId: o.chat ?? "chat-equipe",
      isGroup: true,
      senderRaw: o.de ?? "33611111111@s.whatsapp.net",
      senderName: o.nom ?? "Karim",
      content,
      mentionsSelf: o.mention ?? false,
    });
    return message;
  };
  /** Un message que le dirigeant envoie depuis son téléphone. */
  const envoyer = async (content: string, chat = "chat-equipe") => {
    i += 1;
    await pause();
    const { message } = await ingestOutboundWhatsApp(db, {
      channelId: canal.id,
      externalId: `s-${n}-${i}`,
      externalThreadId: chat,
      content,
    });
    return message!;
  };
  return { account, db, canal, dire, envoyer };
}

/** Une lecture qui ne fait rien : chaque test n'y change que ce qu'il éprouve. */
function lecture(
  conversationId: string,
  messageIds: string[],
  plus: Partial<AppliquerLectureInput> = {},
): AppliquerLectureInput {
  return {
    conversationId,
    messageIds,
    nature: "professional",
    forte: false,
    lienActualite: null,
    rattachement: null,
    actualite: null,
    resumeSujet: null,
    tasks: [],
    completedTaskIds: [],
    obsoleteTaskIds: [],
    rienASur: false,
    proposal: null,
    ...plus,
  };
}
const tache = (title: string, messageId?: string | null) => ({
  title,
  kind: "other" as const,
  startDate: null,
  startTime: null,
  endDate: null,
  endTime: null,
  reason: "On le lui demande.",
  ...(messageId !== undefined ? { messageId } : {}),
});
const ouvrir = (title: string) =>
  ({
    vers: "nouveau",
    title,
    folderName: null,
    critere: "suivi",
    procheDeId: null,
    emporteActualite: false,
  }) as const;

describe("getLectureGroupe — ce qu'une lecture a devant elle", () => {
  it("tout ce qui s'est dit depuis la dernière lecture, reçu ou envoyé, dans l'ordre", async () => {
    const c = await compte();
    const m1 = await c.dire("La dalle est coulée.");
    const m2 = await c.envoyer("Parfait, merci.");
    const m3 = await c.dire("Le camion repasse demain.", { nom: "Léa" });

    const ev = (await getLectureGroupe(c.db, {
      conversationId: m1.conversationId,
    }))!;
    expect(ev.conversation).toMatchObject({
      canal: "whatsapp",
      groupe: true,
      genre: "whatsapp-groupe",
      titre: "Groupe WhatsApp",
      adresses: [],
      contacts: [],
      lectureUntil: null,
    });
    expect(ev.messages.map((m) => [m.id, m.sens, m.nom])).toEqual([
      [m1.id, "incoming", "Karim"],
      [m2.id, "outgoing", null],
      [m3.id, "incoming", "Léa"],
    ]);
    expect(ev.dernierId).toBe(m3.id);
    expect(ev.declencheur.id).toBe(m3.id);

    // Une lecture passe : seul ce qui suit reste à lire.
    await appliquerLecture(
      c.db,
      lecture(
        m1.conversationId,
        ev.messages.map((m) => m.id),
      ),
    );
    expect(
      await getLectureGroupe(c.db, { conversationId: m1.conversationId }),
    ).toBeNull();
    const m4 = await c.dire("Et le ferraillage ?");
    const suite = (await getLectureGroupe(c.db, {
      conversationId: m1.conversationId,
    }))!;
    expect(suite.messages.map((m) => m.id)).toEqual([m4.id]);
    expect(suite.conversation.lectureUntil).not.toBeNull();
  });

  it("se lit comme Relvo le lit : « @vous », les noms, et la réponse au dirigeant rappelée", async () => {
    const c = await compte();
    await noterIdentites(c.db, c.canal.id, [
      { internalId: "26530000001@lid", name: "Sabrina Haddad", isSelf: true },
      { internalId: "26530000002@lid", name: "Dahmani Eya" },
    ]);
    const m1 = await c.dire("@26530000001 tu valides ? @26530000002 suit.", {
      mention: true,
    });
    const m2 = await c.dire("Oui pour jeudi.");
    await noterReponseAuDirigeant(c.db, m2.id, "On livre jeudi ?");

    const ev = (await getLectureGroupe(c.db, {
      conversationId: m1.conversationId,
    }))!;
    expect(ev.messages[0]).toMatchObject({
      texte: "@vous tu valides ? @Dahmani Eya suit.",
      mention: true,
    });
    expect(ev.messages[1]!.texte).toBe(
      "↪ En réponse à @vous (« On livre jeudi ? »)\nOui pour jeudi.",
    );
    // Répondre à l'un de ses messages vaut mention.
    expect(ev.messages[1]!.mention).toBe(true);
  });

  it("la première lecture part de ce que le chemin d'avant avait vu, et laisse ce qu'un sujet porte", async () => {
    const c = await compte();
    const vieux = await c.dire("Bonjour à tous.");
    await pause();
    await recordTriageVerdict(c.db, {
      conversationId: vieux.conversationId,
      messageId: vieux.id,
      verdict: "uncertain",
      nature: "professional",
      confidence: "high",
      reason: "Groupe de l'équipe.",
      source: "model",
    });
    const range = await c.dire("Il manque dix mètres de carrelage.");
    await openSubjectOnConversation(c.db, {
      conversationId: range.conversationId,
      anchorMessageId: range.id,
      title: "Carrelage manquant",
    });
    const neuf = await c.dire("Autre chose : la benne est pleine.");

    const ev = (await getLectureGroupe(c.db, {
      conversationId: vieux.conversationId,
    }))!;
    // Ni le message d'avant le jugement, ni celui que le sujet porte déjà.
    expect(ev.messages.map((m) => m.id)).toEqual([neuf.id]);
  });

  it("rien à lire : un groupe ignoré, une conversation avec une personne", async () => {
    const c = await compte();
    const m = await c.dire("Match jeudi ?", { chat: "chat-foot" });
    await ignoreConversation(c.db, m.conversationId, {
      reason: "personal",
      actor: "ai",
    });
    expect(
      await getLectureGroupe(c.db, { conversationId: m.conversationId }),
    ).toBeNull();

    const { message: direct } = await ingestInboundWhatsApp(c.db, {
      channelId: c.canal.id,
      externalId: `d-${Date.now()}`,
      externalThreadId: "chat-karim",
      senderRaw: "33611111111@s.whatsapp.net",
      content: "Bonjour",
    });
    expect(
      await getLectureGroupe(c.db, { conversationId: direct.conversationId }),
    ).toBeNull();
  });
});

describe("listGroupesDus — ce que le matin et la mi-journée lisent", () => {
  it("les groupes actifs où quelque chose s'est dit depuis leur dernière lecture, le plus récent d'abord", async () => {
    const c = await compte();
    const a = await c.dire("La dalle est coulée.", { chat: "chat-a" });
    const b = await c.dire("Devis reçu.", { chat: "chat-b" });
    const foot = await c.dire("Match jeudi ?", { chat: "chat-foot" });
    await ignoreConversation(c.db, foot.conversationId, {
      reason: "personal",
      actor: "ai",
    });
    expect(await listGroupesDus(c.account.id)).toEqual([
      b.conversationId,
      a.conversationId,
    ]);

    // Lu : il sort de la liste, jusqu'au message suivant — même envoyé par le dirigeant.
    await appliquerLecture(c.db, lecture(b.conversationId, [b.id]));
    expect(await listGroupesDus(c.account.id)).toEqual([a.conversationId]);
    await c.envoyer("Je regarde ce soir.", "chat-b");
    expect(await listGroupesDus(c.account.id)).toEqual([
      b.conversationId,
      a.conversationId,
    ]);
    expect(await listGroupesDus(c.account.id, 1)).toEqual([b.conversationId]);
  });

  it("un groupe jamais lu dont un sujet porte tous les messages n'est pas dû", async () => {
    const c = await compte();
    const m = await c.dire("Il manque dix mètres de carrelage.");
    await openSubjectOnConversation(c.db, {
      conversationId: m.conversationId,
      anchorMessageId: m.id,
      title: "Carrelage manquant",
    });
    expect(await listGroupesDus(c.account.id)).toEqual([]);
    await c.dire("Le fournisseur rappelle demain.");
    expect(await listGroupesDus(c.account.id)).toEqual([m.conversationId]);
  });
});

describe("le repère d'un groupe se réserve", () => {
  it("une seule fois, et se rend sur un échec", async () => {
    const c = await compte();
    const m = await c.dire("Salut");
    const reservation = {
      conversationId: m.conversationId,
      de: null,
      a: m.createdAt,
    };
    expect(await reserverLecture(c.db, reservation)).toBe(true);
    expect(await reserverLecture(c.db, reservation)).toBe(false);
    expect(
      await getLectureGroupe(c.db, { conversationId: m.conversationId }),
    ).toBeNull();

    await rendreLecture(c.db, reservation);
    expect(
      (await getLectureGroupe(c.db, { conversationId: m.conversationId }))
        ?.messages.length,
    ).toBe(1);
    expect(await reserverLecture(c.db, reservation)).toBe(true);
  });
});

describe("appliquerLecture — dans un groupe, Relvo désigne", () => {
  it("seuls les messages désignés entrent dans le sujet ; chaque tâche suit son message", async () => {
    const c = await compte();
    const m1 = await c.dire("Le camion de béton est bloqué à l'entrée.");
    const m2 = await c.dire("Qui a les clés du local ?", { nom: "Léa" });
    const m3 = await c.dire("Sabrina, tu peux appeler la centrale ?");
    const m4 = await c.dire("Sabrina, pense aussi à signer le PV.", {
      nom: "Léa",
    });

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id, m2.id, m3.id, m4.id], {
        designatedMessageIds: [m1.id, m3.id],
        rattachement: ouvrir("Camion de béton bloqué"),
        tasks: [
          tache("Appeler la centrale à béton", m3.id),
          tache("Signer le PV", m4.id),
        ],
      }),
    );
    expect(ecrit.subject?.opened).toBe(true);
    expect(ecrit.attachedMessageIds).toEqual([m1.id, m3.id]);

    const messages = await c.db.message.findMany({
      where: { conversationId: m1.conversationId },
      orderBy: { createdAt: "asc" },
      select: { id: true, subjectId: true },
    });
    expect(messages.map((m) => m.subjectId)).toEqual([
      ecrit.subject!.id,
      null,
      ecrit.subject!.id,
      null,
    ]);

    const taches = await c.db.task.findMany({
      where: { id: { in: ecrit.taskIds } },
      orderBy: { createdAt: "asc" },
      select: {
        title: true,
        subjectId: true,
        messageId: true,
        conversationId: true,
      },
    });
    expect(taches).toEqual([
      {
        title: "Appeler la centrale à béton",
        subjectId: ecrit.subject!.id,
        messageId: m3.id,
        conversationId: m1.conversationId,
      },
      // Née d'un autre échange : portée par la conversation, sur son message.
      {
        title: "Signer le PV",
        subjectId: null,
        messageId: m4.id,
        conversationId: m1.conversationId,
      },
    ]);
    // Tout ce qui a été lu est lu : le repère est au dernier message.
    const conv = await c.db.conversation.findFirstOrThrow({
      where: { id: m1.conversationId },
      select: { lectureUntil: true },
    });
    expect(conv.lectureUntil).toEqual(m4.createdAt);
    // C'est ce sujet-là que le garde-fou compte : né d'un groupe, ouvert par Relvo.
    expect(
      await compterSujetsNesDesGroupes(c.db, new Date(Date.now() - 86_400_000)),
    ).toBe(1);
    expect(
      await compterSujetsNesDesGroupes(c.db, new Date(Date.now() + 1000)),
    ).toBe(0);
  });

  it("pas de message désigné, pas de rattachement : aucun sujet ne s'ouvre, les tâches vivent sans sujet", async () => {
    const c = await compte();
    const m1 = await c.dire("Sabrina, tu peux rappeler le notaire ?");
    const avant = await c.db.subject.count();

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id], {
        designatedMessageIds: [],
        rattachement: ouvrir("Notaire"),
        tasks: [tache("Rappeler le notaire", m1.id)],
      }),
    );
    expect(ecrit.subject).toBeNull();
    expect(await c.db.subject.count()).toBe(avant);
    const t = await c.db.task.findFirstOrThrow({
      where: { id: ecrit.taskIds[0]! },
    });
    expect(t).toMatchObject({ subjectId: null, messageId: m1.id });
  });

  it("un message désigné rejoint un sujet existant, les autres restent ; une tâche sans message désigné reste hors du sujet", async () => {
    const c = await compte();
    const sujet = await createSubject(c.db, { title: "Chantier Dupont" });
    const m1 = await c.dire("Pour Dupont : la livraison est décalée à lundi.");
    const m2 = await c.dire("Bon appétit à tous !");

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id, m2.id], {
        designatedMessageIds: [m1.id],
        rattachement: {
          vers: "sujet",
          subjectId: sujet.id,
          chemin: "liaison",
          preuve: "La livraison du chantier Dupont.",
          emporteActualite: false,
          rouvre: false,
          regle: false,
        },
        // Aucun message ne la porte : elle ne peut pas vivre dans le sujet.
        tasks: [tache("Prévenir l'équipe", null)],
      }),
    );
    expect(ecrit.subject).toMatchObject({ id: sujet.id, opened: false });
    expect(ecrit.attachedMessageIds).toEqual([m1.id]);
    const reste = await c.db.message.findFirstOrThrow({ where: { id: m2.id } });
    expect(reste.subjectId).toBeNull();
    const t = await c.db.task.findFirstOrThrow({
      where: { id: ecrit.taskIds[0]! },
    });
    // Sur le dernier message reçu, faute de mieux — et sans sujet.
    expect(t).toMatchObject({ subjectId: null, messageId: m2.id });
  });

  it("hors d'un groupe, rien ne change : tous les messages lus entrent, les tâches aussi", async () => {
    const c = await compte();
    const { message: m1 } = await ingestInboundWhatsApp(c.db, {
      channelId: c.canal.id,
      externalId: `p-${Date.now()}`,
      externalThreadId: "chat-karim",
      senderRaw: "33611111111@s.whatsapp.net",
      content: "Une palette est bloquée.",
    });
    const ecrit = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id], {
        rattachement: ouvrir("Palette bloquée"),
        tasks: [tache("Appeler le transporteur")],
      }),
    );
    expect(ecrit.attachedMessageIds).toEqual([m1.id]);
    const t = await c.db.task.findFirstOrThrow({
      where: { id: ecrit.taskIds[0]! },
    });
    expect(t).toMatchObject({
      subjectId: ecrit.subject!.id,
      messageId: m1.id,
    });
  });
});
