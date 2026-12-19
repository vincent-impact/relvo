import { describe, expect, it } from "vitest";
import {
  appliquerLecture,
  closeSubject,
  completeTask,
  createActivity,
  createDraftReply,
  createSubject,
  createTask,
  dateNue,
  deleteSubject,
  deleteTask,
  dimanchesFinis,
  ingestInboundWhatsApp,
  instantDebutJourParis,
  jourParis,
  jourPlus,
  jugerLesSemaines,
  lireLeReleve,
  lundiDe,
  noterAuReleve,
  prisma,
  reopenSubject,
  reopenTask,
  restoreTask,
  retardALaFinDe,
  retireTaskByAi,
  tenantDb,
  totalDuReleve,
  validateSubject,
  type AppliquerLectureInput,
} from "../src/index";

// LE RELEVÉ QUOTIDIEN (M47.1, 04 §15) — ce que le Bilan compte, par jour. Les
// tâches et les sujets y sont tenus par la base, à chaque écriture ; ce que
// Relvo fait, par son geste. Le nettoyage n'y touche pas.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Mam's", lastName: "Diallo" },
  });
  const db = tenantDb(account.id);
  const activite = await createActivity(db, {
    name: "Le Comptoir",
    color: "teal",
  });
  return { account, db, activite };
}

const aujourdhui = () => jourParis(new Date());
const jour = async (db: ReturnType<typeof tenantDb>, j = aujourdhui()) =>
  (await lireLeReleve(db, j, j))[0]!;

/** Une tâche née un autre jour : la base la compte ce jour-là. */
const neeLe = (
  c: Awaited<ReturnType<typeof decor>>,
  quand: Date,
  plus: { startDate?: Date; title?: string } = {},
) =>
  prisma.task.create({
    data: {
      accountId: c.account.id,
      activityId: c.activite.id,
      title: plus.title ?? "Rappeler le traiteur",
      sourceActor: "user",
      createdAt: quand,
      startDate: plus.startDate ?? null,
    },
  });

describe("les tâches, tenues par la base", () => {
  it("une tâche arrive le jour où elle naît, et se fait le jour où on la coche", async () => {
    const c = await decor("releve-t1@relvo.test");
    const avantHier = jourPlus(aujourdhui(), -2);
    const ancienne = await neeLe(
      c,
      new Date(instantDebutJourParis(avantHier).getTime() + 3_600_000),
    );
    await createTask(c.db, { title: "Envoyer le devis" });
    await completeTask(c.db, ancienne.id);

    expect(await jour(c.db, avantHier)).toMatchObject({
      tachesArrivees: 1,
      tachesFaites: 0,
    });
    expect(await jour(c.db)).toMatchObject({
      tachesArrivees: 1,
      tachesFaites: 1,
    });
  });

  it("rouverte, elle n'est plus faite ; recochée, elle l'est de nouveau", async () => {
    const c = await decor("releve-t2@relvo.test");
    const t = await createTask(c.db, { title: "Commander les fûts" });
    await completeTask(c.db, t.id);
    expect((await jour(c.db)).tachesFaites).toBe(1);
    await reopenTask(c.db, t.id);
    expect((await jour(c.db)).tachesFaites).toBe(0);
    await completeTask(c.db, t.id);
    expect(await jour(c.db)).toMatchObject({
      tachesArrivees: 1,
      tachesFaites: 1,
    });
  });

  it("une tâche ouverte qu'on écarte n'est pas arrivée — supprimée, retirée par Relvo —, et revient si on la rétablit", async () => {
    const c = await decor("releve-t3@relvo.test");
    const main = await createTask(c.db, { title: "Rappeler le comptable" });
    const relvo = await createTask(c.db, {
      title: "Répondre au traiteur",
      sourceActor: "ai",
    });
    await createTask(c.db, { title: "Celle qui reste" });
    expect((await jour(c.db)).tachesArrivees).toBe(3);

    await deleteTask(c.db, main.id);
    expect((await jour(c.db)).tachesArrivees).toBe(2);
    await restoreTask(c.db, main.id);
    expect((await jour(c.db)).tachesArrivees).toBe(3);

    await retireTaskByAi(c.db, relvo.id, { reason: "Livraison annulée." });
    expect((await jour(c.db)).tachesArrivees).toBe(2);
  });

  it("une tâche faite qu'on supprime reste faite, et arrivée", async () => {
    const c = await decor("releve-t4@relvo.test");
    const t = await createTask(c.db, { title: "Signer le bail" });
    await completeTask(c.db, t.id);
    await deleteTask(c.db, t.id);
    expect(await jour(c.db)).toMatchObject({
      tachesArrivees: 1,
      tachesFaites: 1,
    });
  });
});

describe("les sujets, tenus par la base", () => {
  it("ouvert, terminé, remis en cours, mis à la corbeille, repris : le relevé suit", async () => {
    const c = await decor("releve-s1@relvo.test");
    const a = await createSubject(c.db, {
      title: "Mariage Lefèvre",
      activityId: c.activite.id,
    });
    await createSubject(c.db, {
      title: "Devis terrasse",
      activityId: c.activite.id,
    });
    expect(await jour(c.db)).toMatchObject({
      sujetsOuverts: 2,
      sujetsTermines: 0,
    });

    await validateSubject(c.db, a.id);
    expect((await jour(c.db)).sujetsTermines).toBe(1);
    await reopenSubject(c.db, a.id);
    expect((await jour(c.db)).sujetsTermines).toBe(0);

    // À la corbeille : ce qui est écarté n'est pas arrivé.
    await closeSubject(c.db, a.id);
    expect((await jour(c.db)).sujetsOuverts).toBe(1);
    await reopenSubject(c.db, a.id);
    expect(await jour(c.db)).toMatchObject({
      sujetsOuverts: 2,
      sujetsTermines: 0,
    });
  });

  it("terminé puis effacé, un sujet reste terminé — et ses tâches faites restent faites", async () => {
    const c = await decor("releve-s2@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Contrôle sanitaire",
      activityId: c.activite.id,
    });
    const t = await createTask(c.db, {
      subjectId: sujet.id,
      title: "Préparer le classeur",
    });
    await completeTask(c.db, t.id);
    await validateSubject(c.db, sujet.id);
    const avant = await jour(c.db);
    expect(avant).toMatchObject({
      tachesArrivees: 1,
      tachesFaites: 1,
      sujetsOuverts: 1,
      sujetsTermines: 1,
    });

    // Ce que le nettoyage fait trente jours après : la ligne part, ses tâches avec.
    await deleteSubject(c.db, sujet.id);
    expect(await c.db.task.count()).toBe(0);
    expect(await jour(c.db)).toEqual(avant);
  });

  it("un compte s'efface avec son relevé, sans que la base s'y oppose", async () => {
    const c = await decor("releve-s3@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Devis terrasse",
      activityId: c.activite.id,
    });
    await createTask(c.db, { subjectId: sujet.id, title: "Relancer" });
    await createTask(c.db, { title: "Sans sujet" });
    expect((await jour(c.db)).tachesArrivees).toBe(2);

    await prisma.account.delete({ where: { id: c.account.id } });
    expect(
      await prisma.dailyTally.count({ where: { accountId: c.account.id } }),
    ).toBe(0);
  });
});

describe("ce que Relvo fait, noté par son geste", () => {
  const lecture = (
    conversationId: string,
    messageIds: string[],
    plus: Partial<AppliquerLectureInput> = {},
  ): AppliquerLectureInput => ({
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
  });

  it("une lecture note les messages reçus qu'elle a lus, et ceux qui ne demandaient rien", async () => {
    const c = await decor("releve-r1@relvo.test");
    const whatsapp = await prisma.channel.create({
      data: {
        accountId: c.account.id,
        name: "WhatsApp",
        type: "whatsapp",
        identifier: "33600000000",
      },
    });
    let n = 0;
    const recu = async (content: string, minutes: number) => {
      n++;
      const { message } = await ingestInboundWhatsApp(c.db, {
        channelId: whatsapp.id,
        externalId: `releve-${n}`,
        externalThreadId: "chat-karim",
        senderRaw: "33611111111@s.whatsapp.net",
        content,
        receivedAt: new Date(Date.now() - minutes * 60_000),
      });
      return message;
    };
    const m1 = await recu("Bonjour, la palette est arrivée.", 6);
    const m2 = await recu("Vous pouvez m'envoyer le BL signé ?", 5);

    // Deux messages lus, une tâche née du second : un seul ne demandait rien.
    await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m1.id, m2.id], {
        tasks: [
          {
            title: "Envoyer le BL signé",
            kind: "reply",
            startDate: null,
            startTime: null,
            endDate: null,
            endTime: null,
            reason: "Il le demande.",
          },
        ],
      }),
    );
    expect(await jour(c.db)).toMatchObject({
      messagesLus: 2,
      messagesSansTache: 1,
      tachesArrivees: 1,
    });

    // Une lecture sans rien à faire : le message est lu, et ne demandait rien.
    const m3 = await recu("Merci, bonne journée !", 1);
    await appliquerLecture(
      c.db,
      lecture(m1.conversationId, [m3.id], { rienASur: true }),
    );
    expect(await jour(c.db)).toMatchObject({
      messagesLus: 3,
      messagesSansTache: 2,
    });
  });

  it("une réponse préparée se note", async () => {
    const c = await decor("releve-r2@relvo.test");
    await createDraftReply(c.db, {
      to: "laurent@froid.fr",
      channel: "email",
      content: "Bonjour Laurent, le créneau me convient.",
    });
    await createDraftReply(c.db, {
      to: "laurent@froid.fr",
      channel: "email",
      content: "Bonjour Laurent, je vous rappelle demain.",
    });
    expect((await jour(c.db)).reponsesPreparees).toBe(2);
  });

  it("noter ne compte jamais plus de messages sans tâche que de messages lus", async () => {
    const c = await decor("releve-r3@relvo.test");
    await noterAuReleve(c.db, { messagesLus: 2, messagesSansTache: 5 });
    await noterAuReleve(c.db, {});
    expect(await jour(c.db)).toMatchObject({
      messagesLus: 2,
      messagesSansTache: 2,
      reponsesPreparees: 0,
    });
  });
});

describe("lire le relevé", () => {
  it("rend un jour par jour, sans trou, et le total depuis le premier jour compté", async () => {
    const c = await decor("releve-l1@relvo.test");
    const ilYA5 = jourPlus(aujourdhui(), -5);
    await neeLe(
      c,
      new Date(instantDebutJourParis(ilYA5).getTime() + 3_600_000),
    );
    await createTask(c.db, { title: "Aujourd'hui" });

    const releve = await lireLeReleve(
      c.db,
      jourPlus(aujourdhui(), -6),
      aujourdhui(),
    );
    expect(releve.map((j) => j.jour)).toEqual(
      Array.from({ length: 7 }, (_, i) => jourPlus(aujourdhui(), i - 6)),
    );
    expect(releve.map((j) => j.tachesArrivees)).toEqual([0, 1, 0, 0, 0, 0, 1]);

    const total = await totalDuReleve(c.db);
    expect(total.depuis).toBe(ilYA5);
    expect(total.total.tachesArrivees).toBe(2);
  });

  it("un compte qui n'a rien compté n'a pas de premier jour", async () => {
    const c = await decor("releve-l2@relvo.test");
    expect(await totalDuReleve(c.db)).toMatchObject({
      depuis: null,
      total: { tachesArrivees: 0, messagesLus: 0 },
    });
  });
});

describe("l'étoile d'une semaine : jugée une fois, et gardée", () => {
  it("les dimanches des semaines finies, le plus récent d'abord", () => {
    // Le 19 décembre 2026 est un samedi : sa semaine commence le lundi 14.
    expect(lundiDe("2026-12-19")).toBe("2026-12-14");
    expect(dimanchesFinis("2026-12-19", 2)).toEqual([
      "2026-12-13",
      "2026-12-06",
    ]);
    // Un lundi : la semaine d'avant vient de finir.
    expect(dimanchesFinis("2026-12-14", 1)).toEqual(["2026-12-13"]);
  });

  /** La semaine dernière d'un compte : une tâche faite le jeudi, dans les temps. */
  async function semaineDerniere(email: string) {
    const c = await decor(email);
    const dimanche = dimanchesFinis(aujourdhui(), 1)[0]!;
    const midi = (j: string) =>
      new Date(instantDebutJourParis(j).getTime() + 12 * 3_600_000);
    const faite = await neeLe(c, midi(jourPlus(dimanche, -6)), {
      startDate: dateNue(jourPlus(dimanche, -4)),
    });
    await prisma.task.update({
      where: { id: faite.id },
      data: { status: "done", completedAt: midi(jourPlus(dimanche, -3)) },
    });
    return { ...c, dimanche, midi };
  }

  it("rien en retard le dimanche soir : la semaine se juge à zéro", async () => {
    const c = await semaineDerniere("releve-e1@relvo.test");
    // La base a compté la tâche le jeudi où elle a été faite.
    expect((await jour(c.db, jourPlus(c.dimanche, -3))).tachesFaites).toBe(1);

    expect(await jugerLesSemaines(c.db)).toBe(1);
    expect((await jour(c.db, c.dimanche)).retardEnFinDeSemaine).toBe(0);
    // Rejoué : rien ne se rejuge.
    expect(await jugerLesSemaines(c.db)).toBe(0);
  });

  it("une tâche encore ouverte, ou cochée après le dimanche, était en retard — et le jugement ne bouge plus", async () => {
    const c = await semaineDerniere("releve-e2@relvo.test");
    const ouverte = await neeLe(c, c.midi(jourPlus(c.dimanche, -5)), {
      startDate: dateNue(jourPlus(c.dimanche, -2)),
      title: "Encore ouverte",
    });
    const rattrapee = await neeLe(c, c.midi(jourPlus(c.dimanche, -5)), {
      startDate: dateNue(c.dimanche),
      title: "Cochée le lundi",
    });
    await prisma.task.update({
      where: { id: rattrapee.id },
      data: {
        status: "done",
        completedAt: new Date(
          instantDebutJourParis(jourPlus(c.dimanche, 1)).getTime() + 60_000,
        ),
      },
    });
    // Née après le dimanche avec une date passée : elle n'était pas en retard ce soir-là.
    await neeLe(c, c.midi(jourPlus(c.dimanche, 1)), {
      startDate: dateNue(jourPlus(c.dimanche, -1)),
      title: "Née après",
    });
    expect(await retardALaFinDe(c.db, c.dimanche)).toBe(2);

    await jugerLesSemaines(c.db);
    expect((await jour(c.db, c.dimanche)).retardEnFinDeSemaine).toBe(2);

    // Rattrapée depuis : le jugement de la semaine est gardé.
    await completeTask(c.db, ouverte.id);
    await jugerLesSemaines(c.db);
    expect((await jour(c.db, c.dimanche)).retardEnFinDeSemaine).toBe(2);
  });

  it("une semaine où rien n'a été fait ne se juge pas", async () => {
    const c = await decor("releve-e3@relvo.test");
    await createTask(c.db, { title: "Rien de fait la semaine dernière" });
    expect(await jugerLesSemaines(c.db)).toBe(0);
    const dimanche = dimanchesFinis(aujourdhui(), 1)[0]!;
    expect((await jour(c.db, dimanche)).retardEnFinDeSemaine).toBeNull();
  });
});
