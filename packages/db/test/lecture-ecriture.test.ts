import { describe, expect, it } from "vitest";
import {
  EVENT_TYPES,
  actualiteApresLecture,
  appliquerLecture,
  createFolder,
  createSubject,
  createTask,
  deleteSubject,
  ecrireActualite,
  etapeDesTaches,
  getLectureConversation,
  ingestInboundWhatsApp,
  listSubjectConversations,
  prisma,
  tenantDb,
  updateSubjectStatus,
  type ActualiteTenue,
  type AppliquerLectureInput,
} from "../src/index";

// L'ÉCRITURE DE LA LECTURE (M31.9) — le code décide, et garde la preuve : un
// message entre dans un sujet sur preuve, il se range seul, et la mémoire
// n'est récrite que si elle change.

const MIN = 60_000;
const il_y_a = (minutes: number) => new Date(Date.now() - minutes * MIN);

async function compte(email: string) {
  const account = await prisma.account.create({
    // Un compte BASCULÉ : la lecture n'écrit que pour lui, et sa réception ne
    // range plus rien par l'écoute. La bascule se pose ici à la main — ce
    // compte naît vide, il n'a rien à reprendre (`basculerLeCompte`, M30.7).
    data: {
      email,
      firstName: "Sabrina",
      lastName: "Haddad",
      basculeAt: new Date(),
    },
  });
  await prisma.folder.create({
    data: {
      accountId: account.id,
      name: "Général",
      slug: "general",
      isDefault: true,
    },
  });
  const whatsapp = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "WhatsApp",
      type: "whatsapp",
      identifier: "33600000000",
    },
  });
  return { account, whatsapp, db: tenantDb(account.id) };
}

let n = 0;
/** Un message WhatsApp de Karim, dans son fil. */
async function recu(
  c: Awaited<ReturnType<typeof compte>>,
  content: string,
  minutes: number,
  fil = "chat-karim",
  numero = "33611111111",
) {
  n++;
  const { message } = await ingestInboundWhatsApp(c.db, {
    channelId: c.whatsapp.id,
    externalId: `w-${n}`,
    externalThreadId: fil,
    senderRaw: `${numero}@s.whatsapp.net`,
    content,
    receivedAt: il_y_a(minutes),
  });
  return message;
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

const tache = (title: string) => ({
  title,
  kind: "reply" as const,
  startDate: null,
  startTime: null,
  endDate: null,
  endTime: null,
  reason: "Il le demande.",
});

describe("actualiteApresLecture", () => {
  const debut = new Date("2026-12-01T09:00:00Z");
  const at = new Date("2026-12-01T09:05:00Z");
  const courante: ActualiteTenue = {
    title: "Palette de frites",
    summary: "Une palette est bloquée à Narbonne.",
    subjectId: null,
    since: new Date("2026-11-30T08:00:00Z"),
    at: new Date("2026-11-30T08:10:00Z"),
  };
  const ecrite = { title: "RIB à jour", summary: "Il demande le RIB." };
  const sujet = { id: "s-1", title: "Contrat 2027", summary: "Signé." };

  it("un message creux et sans sujet ne récrit rien : la même actualité revient", () => {
    expect(
      actualiteApresLecture({
        courante,
        ecrite: null,
        sujet: null,
        forte: false,
        debut,
        at,
      }),
    ).toBe(courante);
    expect(
      actualiteApresLecture({
        courante: null,
        ecrite: null,
        sujet: null,
        forte: false,
        debut,
        at,
      }),
    ).toBeNull();
  });

  it("une actualité écrite sans continuité commence aux messages lus, sans sujet", () => {
    expect(
      actualiteApresLecture({
        courante: { ...courante, subjectId: "s-0" },
        ecrite,
        sujet: null,
        forte: false,
        debut,
        at,
      }),
    ).toEqual({ ...ecrite, subjectId: null, since: debut, at });
  });

  it("une actualité continuée garde son début et son sujet", () => {
    expect(
      actualiteApresLecture({
        courante: { ...courante, subjectId: "s-0" },
        ecrite,
        sujet: null,
        forte: true,
        debut,
        at,
      }),
    ).toEqual({ ...ecrite, subjectId: "s-0", since: courante.since, at });
  });

  it("le sujet rejoint ou ouvert devient celui de l'actualité", () => {
    expect(
      actualiteApresLecture({
        courante,
        ecrite,
        sujet,
        forte: true,
        debut,
        at,
      }),
    ).toEqual({ ...ecrite, subjectId: "s-1", since: courante.since, at });
  });

  it("sans actualité écrite, entrer dans un autre sujet donne son titre et son résumé à l'actualité", () => {
    expect(
      actualiteApresLecture({
        courante,
        ecrite: null,
        sujet,
        forte: false,
        debut,
        at,
      }),
    ).toEqual({
      title: "Contrat 2027",
      summary: "Signé.",
      subjectId: "s-1",
      since: debut,
      at,
    });
  });

  it("entrer dans le sujet de l'actualité n'avance que sa date", () => {
    const tenue = { ...courante, subjectId: "s-1" };
    expect(
      actualiteApresLecture({
        courante: tenue,
        ecrite: null,
        sujet,
        forte: true,
        debut,
        at,
      }),
    ).toEqual({ ...tenue, at });
  });

  it("tient le titre et le résumé dans leurs bornes", () => {
    const a = actualiteApresLecture({
      courante: null,
      ecrite: { title: "t ".repeat(80), summary: "r ".repeat(300) },
      sujet: null,
      forte: false,
      debut,
      at,
    })!;
    expect(a.title.length).toBeLessThanOrEqual(60);
    expect(a.summary.length).toBeLessThanOrEqual(200);
  });
});

describe("appliquerLecture", () => {
  it("ouvre un sujet : les messages lus y entrent seuls, la tâche suit, l'actualité s'y rattache", async () => {
    const c = await compte("lecture-ouvre@relvo.test");
    const clients = await createFolder(c.db, { name: "Clients" });
    const voisin = await createSubject(c.db, { title: "Livraisons Narbonne" });
    const avant = await recu(c, "Bonjour, vous allez bien ?", 60);
    const m1 = await recu(c, "Une palette de frites est bloquée.", 5);
    const m2 = await recu(c, "Vous pouvez m'envoyer le BL signé ?", 4);

    const r = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id, m2.id], {
        rattachement: {
          vers: "nouveau",
          title: "Palette bloquée à Narbonne",
          folderName: "clients",
          critere: "urgence",
          procheDeId: voisin.id,
          emporteActualite: false,
        },
        actualite: {
          title: "Palette bloquée",
          summary: "Une palette de frites est bloquée, il demande le BL signé.",
        },
        tasks: [tache("Envoyer le BL signé")],
        proposal: { continuite: "nulle" },
      }),
    );

    expect(r.subject?.opened).toBe(true);
    expect(r.attachedMessageIds.sort()).toEqual([m1.id, m2.id].sort());
    expect(r.carriedMessageIds).toEqual([]);
    const sujet = await prisma.subject.findUniqueOrThrow({
      where: { id: r.subject!.id },
    });
    expect(sujet).toMatchObject({
      title: "Palette bloquée à Narbonne",
      folderId: clients.id,
      procheDeId: voisin.id,
      createdByActor: "ai",
      summary: "Une palette de frites est bloquée, il demande le BL signé.",
    });
    const messages = await prisma.message.findMany({
      where: { conversationId: m1.conversationId },
      orderBy: { createdAt: "asc" },
    });
    // Le message d'avant reste sans sujet : jamais la conversation entière.
    expect(
      messages.map((m) => [m.id, m.subjectId, m.rattachementChemin]),
    ).toEqual([
      [avant.id, null, null],
      [m1.id, sujet.id, "ouverture"],
      [m2.id, sujet.id, "ouverture"],
    ]);
    expect(messages[1]!.status).toBe("linked");
    // La tâche suit son message : dans son sujet, et dans sa conversation.
    const taches = await prisma.task.findMany({
      where: { id: { in: r.taskIds } },
    });
    expect(taches).toHaveLength(1);
    expect(taches[0]).toMatchObject({
      title: "Envoyer le BL signé",
      subjectId: sujet.id,
      messageId: m2.id,
      conversationId: m1.conversationId,
      sourceActor: "ai",
    });
    // La fiche du sujet liste la conversation.
    const liens = await listSubjectConversations(c.db, sujet.id);
    expect(liens.map((l) => l.conversationId)).toEqual([m1.conversationId]);
    expect(liens[0]!.anchorMessageId).toBe(m1.id);
    // L'actualité se rattache au sujet, et commence aux messages lus.
    const conv = await prisma.conversation.findUniqueOrThrow({
      where: { id: m1.conversationId },
    });
    expect(conv).toMatchObject({
      actualiteTitle: "Palette bloquée",
      actualiteSubjectId: sujet.id,
      nature: "professional",
    });
    expect(conv.actualiteSince?.getTime()).toBe(m1.createdAt.getTime());
    expect(r.actualiteEcrite).toBe(true);
    // Le journal garde le critère et les réponses du modèle.
    const journal = await prisma.eventLog.findFirstOrThrow({
      where: { eventType: EVENT_TYPES.lectureAppliquee },
    });
    expect(journal.subjectId).toBe(sujet.id);
    expect(journal.metadata).toMatchObject({
      chemin: "ouverture",
      critere: "urgence",
      procheDeId: voisin.id,
      proposal: { continuite: "nulle" },
    });
  });

  it("fait entrer dans un sujet existant sur preuve, et ne récrit son résumé que s'il change", async () => {
    const c = await compte("lecture-liaison@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Commande de sauces",
      summary: "Commande 4512 en cours.",
    });
    const m1 = await recu(c, "La commande 4512 part demain.", 5);

    const r = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id], {
        rattachement: {
          vers: "sujet",
          subjectId: sujet.id,
          chemin: "liaison",
          preuve: "la commande 4512",
          emporteActualite: false,
          rouvre: false,
          regle: false,
        },
        resumeSujet: "Commande 4512 en cours.",
      }),
    );
    expect(r.subject).toEqual({
      id: sujet.id,
      reference: sujet.reference,
      opened: false,
    });
    expect(r.resumeEcrit).toBe(false);
    const message = await prisma.message.findUniqueOrThrow({
      where: { id: m1.id },
    });
    expect(message).toMatchObject({
      subjectId: sujet.id,
      rattachementChemin: "liaison",
      rattachementPreuve: "la commande 4512",
    });
    // Sans actualité écrite, celle de la conversation devient ce sujet.
    const lue = await getLectureConversation(c.db, m1.conversationId);
    expect(lue.sujetActualite?.id).toBe(sujet.id);
    expect(lue.actualite?.title).toBe("Commande de sauces");

    // Un second message, par la continuité : le résumé change, il est récrit.
    const m2 = await recu(c, "Elle est partie ce matin.", 2);
    const r2 = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m2.id], {
        forte: true,
        lienActualite: "« elle » : la commande 4512",
        rattachement: {
          vers: "sujet",
          subjectId: sujet.id,
          chemin: "continuite",
          preuve: "« elle » : la commande 4512",
          emporteActualite: false,
          rouvre: false,
          regle: false,
        },
        resumeSujet: "Commande 4512 expédiée.",
      }),
    );
    expect(r2.resumeEcrit).toBe(true);
    expect(
      (await prisma.subject.findUniqueOrThrow({ where: { id: sujet.id } }))
        .summary,
    ).toBe("Commande 4512 expédiée.");
    // Un seul lien entre le sujet et la conversation.
    expect(await listSubjectConversations(c.db, sujet.id)).toHaveLength(1);
  });

  it("refuse un rattachement à un sujet existant sans preuve", async () => {
    const c = await compte("lecture-sans-preuve@relvo.test");
    const sujet = await createSubject(c.db, { title: "Commande" });
    const m1 = await recu(c, "Bonjour", 5);
    await expect(
      appliquerLecture(
        c.db,
        lecture(m1.conversationId, [m1.id], {
          rattachement: {
            vers: "sujet",
            subjectId: sujet.id,
            chemin: "liaison",
            preuve: "  ",
            emporteActualite: false,
            rouvre: false,
            regle: false,
          },
        }),
      ),
    ).rejects.toThrow();
    expect(
      (await prisma.message.findUniqueOrThrow({ where: { id: m1.id } }))
        .subjectId,
    ).toBeNull();
  });

  it("un sujet fermé ne se rouvre pas : le rattachement est écarté, la tâche vit dans la conversation", async () => {
    const c = await compte("lecture-ferme@relvo.test");
    const sujet = await createSubject(c.db, { title: "Ancien chantier" });
    await updateSubjectStatus(c.db, sujet.id, "closed");
    const m1 = await recu(c, "Vous me rappelez ?", 5);
    const r = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id], {
        rattachement: {
          vers: "sujet",
          subjectId: sujet.id,
          chemin: "precedent",
          preuve: "le chantier",
          emporteActualite: false,
          rouvre: false,
          regle: false,
        },
        tasks: [tache("Rappeler Karim")],
      }),
    );
    expect(r.subject).toBeNull();
    expect(r.rattachementEcarte).toBe(true);
    const t = await prisma.task.findUniqueOrThrow({
      where: { id: r.taskIds[0] },
    });
    expect(t).toMatchObject({
      subjectId: null,
      conversationId: m1.conversationId,
    });
  });

  it("le sujet qui reprend une actualité sans sujet emporte ses messages et leurs tâches", async () => {
    const c = await compte("lecture-emporte@relvo.test");
    const vieux = await recu(c, "Bonne année !", 600);
    const m1 = await recu(c, "Il me faudrait votre RIB à jour.", 30);
    // Première lecture : pas de sujet, une tâche seule, une actualité sans sujet.
    const r1 = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id], {
        actualite: { title: "RIB à jour", summary: "Il demande le RIB." },
        tasks: [tache("Envoyer le RIB")],
      }),
    );
    expect(r1.subject).toBeNull();
    const m2 = await recu(c, "C'est pour le contrat 2027, ci-joint.", 5);
    const piece = await prisma.attachment.create({
      data: {
        accountId: c.account.id,
        messageId: m1.id,
        name: "rib.pdf",
        mimeType: "application/pdf",
      },
    });
    // Seconde lecture : elle continue l'actualité, et ouvre un sujet.
    const r2 = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m2.id], {
        forte: true,
        lienActualite: "« c'est pour » : le RIB demandé",
        rattachement: {
          vers: "nouveau",
          title: "Contrat 2027",
          folderName: null,
          critere: "engagement",
          procheDeId: null,
          emporteActualite: true,
        },
        actualite: { title: "Contrat 2027", summary: "RIB pour le contrat." },
      }),
    );
    expect(r2.carriedMessageIds).toEqual([m1.id]);
    const sujetId = r2.subject!.id;
    const messages = await prisma.message.findMany({
      where: { conversationId: m1.conversationId },
      orderBy: { createdAt: "asc" },
    });
    expect(
      messages.map((m) => [m.id, m.subjectId, m.rattachementChemin]),
    ).toEqual([
      // D'avant le début de l'actualité : il reste où il est.
      [vieux.id, null, null],
      [m1.id, sujetId, "actualite"],
      [m2.id, sujetId, "ouverture"],
    ]);
    expect(messages[1]!.rattachementPreuve).toBe(
      "« c'est pour » : le RIB demandé",
    );
    // La tâche et la pièce suivent leur message.
    expect(
      (await prisma.task.findUniqueOrThrow({ where: { id: r1.taskIds[0] } }))
        .subjectId,
    ).toBe(sujetId);
    expect(
      (await prisma.attachment.findUniqueOrThrow({ where: { id: piece.id } }))
        .subjectId,
    ).toBe(sujetId);
    // L'actualité garde son début.
    const conv = await prisma.conversation.findUniqueOrThrow({
      where: { id: m1.conversationId },
    });
    expect(conv.actualiteSince?.getTime()).toBe(m1.createdAt.getTime());
    expect(conv.actualiteSubjectId).toBe(sujetId);
  });

  it("un message creux ne récrit ni l'actualité ni son début", async () => {
    const c = await compte("lecture-creux@relvo.test");
    const m1 = await recu(c, "Il me faudrait votre RIB.", 30);
    await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id], {
        actualite: { title: "RIB à jour", summary: "Il demande le RIB." },
      }),
    );
    const m2 = await recu(c, "Merci !", 5);
    // Lue APRÈS la réception : recevoir un message touche la conversation.
    const avant = await prisma.conversation.findUniqueOrThrow({
      where: { id: m1.conversationId },
    });
    const r = await appliquerLecture(c.db, lecture(m1.conversationId, [m2.id]));
    expect(r.actualiteEcrite).toBe(false);
    const apres = await prisma.conversation.findUniqueOrThrow({
      where: { id: m1.conversationId },
    });
    expect(apres.actualiteAt).toEqual(avant.actualiteAt);
    expect(apres.actualiteSince).toEqual(avant.actualiteSince);
    // Seul le repère de lecture avance.
    expect(apres.lectureUntil?.getTime()).toBe(m2.createdAt.getTime());
  });

  it("coche, retire, et propose de valider quand plus rien n'est ouvert ; jamais une tâche déjà ouverte", async () => {
    const c = await compte("lecture-resolution@relvo.test");
    const sujet = await createSubject(c.db, { title: "Devis toiture" });
    const m0 = await recu(c, "Vous m'envoyez le devis ?", 60);
    const m1 = await recu(
      c,
      "Bien reçu le devis, merci, plus besoin du plan.",
      5,
    );
    const duDirigeant = await createTask(c.db, {
      title: "Appeler le couvreur",
      messageId: m0.id,
    });
    const aCocher = await createTask(c.db, {
      title: "Envoyer le devis",
      subjectId: sujet.id,
      messageId: m0.id,
      sourceActor: "ai",
    });
    const sansObjet = await createTask(c.db, {
      title: "Envoyer le plan",
      subjectId: sujet.id,
      messageId: m0.id,
      sourceActor: "ai",
    });
    const entre = {
      vers: "sujet" as const,
      subjectId: sujet.id,
      chemin: "precedent" as const,
      preuve: "le devis",
      emporteActualite: false,
      rouvre: false,
      regle: true,
    };

    // Une tâche du dirigeant reste ouverte dans la conversation, mais hors du
    // sujet : elle ne se retire pas, et n'empêche pas la proposition.
    const r = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id], {
        rattachement: entre,
        completedTaskIds: [aCocher.id],
        obsoleteTaskIds: [sansObjet.id, duDirigeant.id, aCocher.id],
        tasks: [tache("appeler le couvreur !")],
      }),
    );
    expect(r.completedTaskIds).toEqual([aCocher.id]);
    expect(r.retiredTaskIds).toEqual([sansObjet.id]);
    expect(r.taskIds).toEqual([]);
    expect(r.resolutionSuggested).toBe(true);
    const etats = await prisma.task.findMany({
      where: { id: { in: [aCocher.id, sansObjet.id, duDirigeant.id] } },
    });
    expect(Object.fromEntries(etats.map((t) => [t.title, t.status]))).toEqual({
      "Envoyer le devis": "done",
      "Envoyer le plan": "deleted",
      "Appeler le couvreur": "open",
    });
    expect(
      (await prisma.subject.findUniqueOrThrow({ where: { id: sujet.id } }))
        .resolutionSuggestedAt,
    ).not.toBeNull();
  });

  it("un sujet validé se rouvre quand une tâche y naît", async () => {
    const c = await compte("lecture-rouvre@relvo.test");
    const sujet = await createSubject(c.db, { title: "Devis toiture" });
    await updateSubjectStatus(c.db, sujet.id, "validated");
    const m1 = await recu(c, "Finalement il faut refaire le devis.", 5);
    const r = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id], {
        rattachement: {
          vers: "sujet",
          subjectId: sujet.id,
          chemin: "precedent",
          preuve: "le devis",
          emporteActualite: false,
          rouvre: true,
          regle: true,
        },
        tasks: [tache("Refaire le devis")],
      }),
    );
    expect(r.reopened).toBe(true);
    // Une tâche vient d'y naître : rien n'est proposé.
    expect(r.resolutionSuggested).toBe(false);
    expect(
      (await prisma.subject.findUniqueOrThrow({ where: { id: sujet.id } }))
        .status,
    ).toBe("open");
  });

  it("tient la série de « rien à faire », et la nature tenue", async () => {
    const c = await compte("lecture-serie@relvo.test");
    const m1 = await recu(c, "Promo -20 % ce week-end", 30);
    const r1 = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id], {
        nature: "advertising",
        rienASur: true,
      }),
    );
    const m2 = await recu(c, "Dernier jour !", 20);
    const r2 = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m2.id], { nature: null, rienASur: true }),
    );
    expect([r1.noiseStreak, r2.noiseStreak]).toEqual([1, 2]);
    const conv = await prisma.conversation.findUniqueOrThrow({
      where: { id: m1.conversationId },
    });
    // Une lecture sans nature n'efface pas celle que la conversation tient.
    expect(conv).toMatchObject({ noiseStreak: 2, nature: "advertising" });
    const m3 = await recu(c, "Votre commande est prête.", 5);
    const r3 = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m3.id]),
    );
    expect(r3.noiseStreak).toBe(0);
  });

  it("à la naissance du sujet : étiquettes du registre, dossier proposé, priorité, attente, et la fiche du contact", async () => {
    const c = await compte("lecture-naissance@relvo.test");
    await prisma.label.createMany({
      data: [
        {
          accountId: c.account.id,
          key: "livraison",
          label: "Livraison",
          origin: "relvo",
        },
      ],
    });
    const m1 = await recu(c, "Une palette est bloquée, je vous rappelle.", 5);
    const r = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id], {
        rattachement: {
          vers: "nouveau",
          title: "Palette bloquée",
          folderName: "Inconnu",
          critere: "urgence",
          procheDeId: null,
          emporteActualite: false,
          labels: ["livraison", "hors-registre"],
          proposedFolder: "Transporteurs",
        },
        resumeSujet: "Une palette est bloquée ; Karim rappelle.",
        priority: "urgent",
        attente: { enAttente: true, de: "Karim doit rappeler" },
        contact: {
          firstName: "Karim",
          lastName: "Benali",
          company: "So Good",
          role: "supplier",
          phone: null,
          email: null,
        },
      }),
    );
    expect(r.labels).toEqual(["livraison"]);
    expect(r.priorityChanged).toBe(true);
    expect(r.attente).toBe("posee");
    const sujet = await prisma.subject.findUniqueOrThrow({
      where: { id: r.subject!.id },
    });
    expect(sujet).toMatchObject({
      labels: ["livraison"],
      folderId: null,
      proposedFolder: "Transporteurs",
      priority: "urgent",
      waitingForReply: true,
      situationWaitingFor: "Karim doit rappeler",
      // Le résumé tient lieu de « où on en est ».
      summary: "Une palette est bloquée ; Karim rappelle.",
      situationWhere: "Une palette est bloquée ; Karim rappelle.",
      // La prochaine étape et l'échéance ne s'écrivent plus.
      situationNextStep: null,
      situationDeadline: null,
    });
    // La fiche naît avec le sujet, et Relvo la complète.
    expect(r.contact).toMatchObject({ created: true });
    const fiche = await prisma.contact.findUniqueOrThrow({
      where: { id: r.contact!.id },
    });
    expect(fiche).toMatchObject({
      firstName: "Karim",
      lastName: "Benali",
      company: "So Good",
      role: "supplier",
      status: "auto",
    });
    expect(sujet.contactIds).toEqual([fiche.id]);
    expect(
      (
        await prisma.conversation.findUniqueOrThrow({
          where: { id: m1.conversationId },
        })
      ).contactId,
    ).toBe(fiche.id);

    // Le message suivant : le sujet n'attend plus personne, et n'est plus urgent.
    const m2 = await recu(c, "C'est débloqué, livraison demain.", 2);
    const r2 = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m2.id], {
        forte: true,
        lienActualite: "la palette",
        rattachement: {
          vers: "sujet",
          subjectId: sujet.id,
          chemin: "continuite",
          preuve: "la palette",
          emporteActualite: false,
          rouvre: false,
          regle: false,
        },
        priority: "normal",
        attente: { enAttente: false, de: null },
      }),
    );
    expect([r2.priorityChanged, r2.attente]).toEqual([true, "levee"]);
    expect(r2.contact).toBeNull();
    expect(
      await prisma.subject.findUniqueOrThrow({ where: { id: sujet.id } }),
    ).toMatchObject({
      priority: "normal",
      waitingForReply: false,
      situationWaitingFor: null,
    });
  });

  it("sans sujet, aucune fiche ne naît ; une fiche vérifiée par le dirigeant n'est pas récrite", async () => {
    const c = await compte("lecture-fiche@relvo.test");
    const m1 = await recu(c, "Il me faudrait votre RIB.", 5);
    const extrait = {
      firstName: "Karim",
      lastName: "Benali",
      company: "So Good",
      role: "supplier" as const,
      phone: null,
      email: null,
    };
    const r = await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id], { contact: extrait }),
    );
    expect(r.contact).toBeNull();
    expect(await prisma.contact.count()).toBe(0);

    const fiche = await prisma.contact.create({
      data: {
        accountId: c.account.id,
        firstName: "K.",
        lastName: "Ben Ali",
        status: "complete",
        sourceActor: "user",
      },
    });
    await prisma.conversation.update({
      where: { id: m1.conversationId },
      data: { contactId: fiche.id },
    });
    const m2 = await recu(c, "Merci pour le RIB.", 2);
    await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m2.id], { contact: extrait }),
    );
    expect(
      await prisma.contact.findUniqueOrThrow({ where: { id: fiche.id } }),
    ).toMatchObject({ firstName: "K.", lastName: "Ben Ali", company: null });
  });

  it("ne lit que les messages de la conversation, et d'un seul compte", async () => {
    const c = await compte("lecture-garde@relvo.test");
    const autre = await compte("lecture-garde-2@relvo.test");
    const m1 = await recu(c, "Bonjour", 5);
    const ailleurs = await recu(c, "Bonjour", 5, "chat-autre", "33622222222");
    const etranger = await recu(autre, "Bonjour", 5);
    await expect(
      appliquerLecture(c.db, lecture(m1.conversationId, [m1.id, ailleurs.id])),
    ).rejects.toThrow(/introuvable/);
    await expect(
      appliquerLecture(c.db, lecture(m1.conversationId, [etranger.id])),
    ).rejects.toThrow(/introuvable/);
    await expect(
      appliquerLecture(autre.db, lecture(m1.conversationId, [m1.id])),
    ).rejects.toThrow(/introuvable/);
  });
});

describe("la preuve suit le sujet du message", () => {
  async function range() {
    const c = await compte(`lecture-preuve-${++n}@relvo.test`);
    const sujet = await createSubject(c.db, { title: "Commande" });
    const m1 = await recu(c, "La commande 4512 part demain.", 5);
    await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id], {
        rattachement: {
          vers: "sujet",
          subjectId: sujet.id,
          chemin: "liaison",
          preuve: "la commande 4512",
          emporteActualite: false,
          rouvre: false,
          regle: false,
        },
      }),
    );
    return { c, sujet, m1 };
  }
  const preuveDe = async (id: string) => {
    const m = await prisma.message.findUniqueOrThrow({ where: { id } });
    return [m.subjectId, m.rattachementChemin, m.rattachementPreuve];
  };

  it("un message rangé ailleurs à la main perd la preuve de l'ancien rattachement", async () => {
    const { c, sujet, m1 } = await range();
    expect(await preuveDe(m1.id)).toEqual([
      sujet.id,
      "liaison",
      "la commande 4512",
    ]);
    const autre = await createSubject(c.db, { title: "Autre" });
    await c.db.message.updateMany({
      where: { id: m1.id },
      data: { subjectId: autre.id },
    });
    expect(await preuveDe(m1.id)).toEqual([autre.id, null, null]);
  });

  it("un sujet effacé laisse ses messages sans sujet et sans preuve", async () => {
    const { c, sujet, m1 } = await range();
    await ecrireActualite(c.db, {
      conversationId: m1.conversationId,
      title: "Commande",
      summary: "Elle part demain.",
    });
    await deleteSubject(c.db, sujet.id);
    expect(await preuveDe(m1.id)).toEqual([null, null, null]);
  });

  it("une écriture qui ne touche pas le sujet la garde", async () => {
    const { c, sujet, m1 } = await range();
    await c.db.message.updateMany({
      where: { id: m1.id },
      data: { readAt: new Date() },
    });
    expect(await preuveDe(m1.id)).toEqual([
      sujet.id,
      "liaison",
      "la commande 4512",
    ]);
  });
});

describe("etapeDesTaches — la prochaine étape et l'échéance, sans modèle", () => {
  const t = (
    title: string,
    status: string,
    date: string | null,
    cree: string,
  ) => ({
    title,
    status,
    startDate: date ? new Date(`${date}T00:00:00Z`) : null,
    createdAt: new Date(cree),
  });
  it("la tâche datée la plus proche ; sinon la plus ancienne ; rien quand aucune n'est ouverte", () => {
    expect(
      etapeDesTaches([
        t("Appeler le couvreur", "open", null, "2026-12-01"),
        t("Envoyer le devis", "open", "2026-12-10", "2026-12-02"),
        t("Signer le bon", "open", "2026-12-05", "2026-12-03"),
        t("Déjà faite", "done", "2026-12-01", "2026-11-30"),
      ]),
    ).toEqual({ nextStep: "Signer le bon", deadline: "2026-12-05" });
    expect(
      etapeDesTaches([
        t("Rappeler", "open", null, "2026-12-02"),
        t("Écrire", "open", null, "2026-12-01"),
      ]),
    ).toEqual({ nextStep: "Écrire", deadline: null });
    expect(etapeDesTaches([t("Faite", "done", null, "2026-12-01")])).toEqual({
      nextStep: null,
      deadline: null,
    });
  });
});
