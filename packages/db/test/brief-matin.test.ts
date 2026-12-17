import { describe, expect, it } from "vitest";
import {
  Actor,
  ChannelType,
  askQuestion,
  compterLesTaches,
  createActivity,
  createSubject,
  createTask,
  enrichTasks,
  getBriefProjection,
  getMorningCounters,
  getOverdueTasks,
  getUntriagedTasks,
  ingestInboundEmail,
  prisma,
  searchTasks,
  tenantDb,
  updateSubjectPriority,
} from "../src/index";
import { sujetSurMessage } from "./gestes";

// LES COMPTEURS DU MATIN ET DE L'ÉCHANGE (M12.7, M38.12) : un calcul, et le
// même que l'écran. Les tâches se comptent par les filtres des trois listes de
// l'accueil ; ce qui attend le dirigeant, par l'ACTION de chaque tâche — le
// lien « Répondre › » ou « Décider › » de sa ligne. Une tâche posée à la main
// n'attend donc rien, quel que soit son type ; une tâche sans sujet compte.

// Le 19 octobre 2026 à 8 h, heure de Paris (6 h UTC).
const NOW = new Date("2026-10-19T06:00:00.000Z");
const jour = (j: string) => new Date(`${j}T00:00:00.000Z`);

async function makeAccount(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Mam's", lastName: "Crousty" },
  });
  const db = tenantDb(account.id);
  await db.folder.create({
    data: { name: "Général", slug: "general", isDefault: true },
  });
  const channel = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "Boîte email",
      type: ChannelType.email,
      identifier: email,
    },
  });
  return { account, db, channel };
}

let recus = 0;
function recu(
  db: ReturnType<typeof tenantDb>,
  channelId: string,
  de: string,
  objet: string,
) {
  return ingestInboundEmail(db, {
    channelId,
    externalId: `matin-${++recus}`,
    senderRaw: de,
    senderName: de.split("@")[0]!,
    subjectLine: objet,
    content: "Pouvez-vous me confirmer avant vendredi ?",
    receivedAt: new Date("2026-10-18T13:00:00Z"),
  });
}

const decision = (reponse: string | null) => ({
  raison: "Deux options sont proposées.",
  provenance: null,
  decisions: [
    {
      id: "d1",
      question: "Quel volume ?",
      precision: null,
      options: ["8 m³", "12 m³"],
      reponse,
      repondueLe: reponse ? "2026-10-18T15:00:00.000Z" : null,
    },
  ],
});

/** Un compte où chaque cas de l'action se rencontre, et chaque case de l'accueil. */
async function decor(email: string) {
  const { account, db, channel } = await makeAccount(email);

  // Un sujet né d'un message : une réponse attendue, un choix à faire, et un
  // choix déjà fait — qui est devenu une réponse.
  const { message } = await recu(db, channel.id, "laurent@froid.fr", "Devis");
  const { subjectId } = await sujetSurMessage(db, message.id, "Chambre froide");
  await updateSubjectPriority(db, subjectId, "urgent");
  const nee = { subjectId, messageId: message.id, sourceActor: Actor.ai };
  const repondre = await createTask(db, {
    ...nee,
    title: "Confirmer le rendez-vous",
    kind: "reply",
    startDate: jour("2026-10-19"),
  });
  const decider = await createTask(db, {
    ...nee,
    title: "Choisir le volume",
    kind: "decision",
    metadata: decision(null),
  });
  const decidee = await createTask(db, {
    ...nee,
    title: "Choisir la date de pose",
    kind: "decision",
    metadata: decision("12 m³"),
    startDate: jour("2026-10-18"),
  });

  // Une tâche SANS SUJET, née d'un message : elle se répond comme les autres.
  const seul = await recu(db, channel.id, "nadia@banque.fr", "Votre prêt");
  const sansSujet = await createTask(db, {
    messageId: seul.message.id,
    sourceActor: Actor.ai,
    title: "Répondre à la banque",
    kind: "reply",
  });

  // Posées à la main : aucune action, même de type « répondre » ou « décider ».
  const autre = await createSubject(db, { title: "Achat groupé huile" });
  await createTask(db, {
    subjectId: autre.id,
    title: "Répondre à Rachid",
    kind: "reply",
  });
  await createTask(db, {
    subjectId: autre.id,
    title: "Valider le prix",
    kind: "decision",
    startDate: jour("2026-10-19"),
    startTime: new Date("2026-10-19T08:00:00.000Z"),
  });
  await createTask(db, {
    title: "Plus tard",
    startDate: jour("2026-10-20"),
  });
  // Une réponse déjà donnée n'attend plus.
  const faite = await createTask(db, {
    ...nee,
    title: "Accuser réception",
    kind: "reply",
  });
  await db.task.updateMany({
    where: { id: faite.id },
    data: { status: "done" },
  });

  await askQuestion(db, {
    scope: "subject",
    subjectId,
    text: "Le devis, même sujet ?",
  });
  return { account, db, subjectId, repondre, decider, decidee, sansSujet };
}

describe("getMorningCounters", () => {
  it("compte ce que l'accueil montre : ses cases, et l'action de chaque ligne", async () => {
    const { db } = await decor("matin@test.fr");

    expect(await getMorningCounters(db, NOW)).toEqual({
      // La réponse du sujet, le choix déjà fait, et la tâche sans sujet.
      awaitingReplies: 3,
      awaitingDecisions: 1,
      urgentSubjects: 1,
      tasksToday: 2,
      overdueTasks: 1,
      openQuestions: 1,
    });
  });

  it("un compte vide compte zéro partout", async () => {
    const { db } = await makeAccount("matin-vide@test.fr");
    const c = await getMorningCounters(db, NOW);
    expect(Object.values(c).every((v) => v === 0)).toBe(true);
  });
});

describe("le compte des tâches est celui de l'écran", () => {
  it("chaque case égale la longueur de sa liste, chaque attente le nombre de lignes qui la proposent", async () => {
    const { db } = await decor("matin-ecran@test.fr");
    const compte = await compterLesTaches(db, NOW);

    // Les trois listes de l'accueil, telles que la page les charge.
    const ouvertes = await db.task.findMany({ where: { status: "open" } });
    const duJour = ouvertes.filter(
      (t) => t.startDate?.toISOString().slice(0, 10) === "2026-10-19",
    );
    expect(compte.aujourdhui).toBe(duJour.length);
    expect(compte.aFaire).toBe((await getUntriagedTasks(db)).length);
    expect(compte.enRetard).toBe(
      (await getOverdueTasks(db, { now: NOW })).length,
    );

    // Et l'action que chaque ligne montre.
    const lignes = await enrichTasks(db, ouvertes, NOW);
    const portant = (a: string) => lignes.filter((l) => l.action === a).length;
    expect(compte.aRepondre).toBe(portant("repondre"));
    expect(compte.aDecider).toBe(portant("decider"));
    expect(compte).toEqual({
      aujourdhui: 2,
      aFaire: 3,
      enRetard: 1,
      aRepondre: 3,
      aDecider: 1,
    });
  });

  it("l'échange reçoit les mêmes nombres que la notification", async () => {
    const { db } = await decor("matin-echange@test.fr");
    const [brief, matin] = await Promise.all([
      getBriefProjection(db, NOW),
      getMorningCounters(db, NOW),
    ]);

    expect(brief.tachesDuJour).toBe(matin.tasksToday);
    expect(brief.tachesEnRetard).toBe(matin.overdueTasks);
    expect(brief.reponsesAttendues).toBe(matin.awaitingReplies);
    expect(brief.decisionsAPrendre).toBe(matin.awaitingDecisions);
    expect(brief.tachesSansDate).toBe(3);
  });
});

describe("l'échange cherche une tâche par ce que l'écran en montre", () => {
  it("par son action : celles qui se répondent, celle qui se décide", async () => {
    const c = await decor("matin-action@test.fr");
    const ids = async (action: "repondre" | "decider" | "ouvrir-le-message") =>
      (await searchTasks(c.db, { action }, NOW)).map((t) => t.id).sort();

    expect(await ids("repondre")).toEqual(
      [c.repondre.id, c.decidee.id, c.sansSujet.id].sort(),
    );
    expect(await ids("decider")).toEqual([c.decider.id]);
    expect(await ids("ouvrir-le-message")).toEqual([]);
    // La coupe vient après le filtre : une seule demandée, une seule rendue.
    expect(
      await searchTasks(c.db, { action: "repondre", limite: 1 }, NOW),
    ).toHaveLength(1);
  });

  it("par son activité : les tâches de ses sujets, et les siennes sans sujet", async () => {
    const account = await prisma.account.create({
      data: {
        email: "matin-activite@test.fr",
        firstName: "Vincent",
        lastName: "Morin",
      },
    });
    const db = tenantDb(account.id);
    const comptoir = await createActivity(db, {
      name: "Le Comptoir",
      color: "teal",
    });
    const coaching = await createActivity(db, {
      name: "VM Coaching",
      color: "pink",
    });
    const mariage = await createSubject(db, {
      title: "Mariage Lefèvre",
      activityId: comptoir.id,
    });
    const devis = await createTask(db, {
      subjectId: mariage.id,
      title: "Envoyer le devis",
    });
    const pain = await createTask(db, {
      activityId: comptoir.id,
      title: "Commander le pain",
    });
    const seance = await createTask(db, {
      activityId: coaching.id,
      title: "Préparer la séance",
    });

    const de = async (activityId: string) =>
      (await searchTasks(db, { activityId }, NOW)).map((t) => t.id).sort();
    expect(await de(comptoir.id)).toEqual([devis.id, pain.id].sort());
    expect(await de(coaching.id)).toEqual([seance.id]);
  });
});
