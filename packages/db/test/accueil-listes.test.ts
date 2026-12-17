import { describe, expect, it } from "vitest";
import {
  completeTask,
  createActivity,
  createSubject,
  createTask,
  deleteTask,
  getOverdueTasks,
  getUntriagedTasks,
  prisma,
  tenantDb,
} from "../src/index";

// « À FAIRE » ET « EN RETARD » (M38.7) — les deux listes de l'accueil, telles
// que le domaine les sert. La case de l'accueil compte ce que sa liste montre :
// aucune des deux ne s'arrête à une coupe, et une tâche sans date est toujours
// visible dans « À faire ».

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  const db = tenantDb(account.id);
  const activite = await createActivity(db, {
    name: "Le Comptoir",
    color: "teal",
  });
  return { account, db, activite };
}

/** Un jour, à `n` jours de maintenant. */
const dans = (n: number) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
};

describe("« À faire » : les tâches sans date", () => {
  it("les montre toutes — posées à la main ou par Relvo, avec ou sans sujet —, les plus récentes d'abord", async () => {
    const c = await decor("accueil-listes-a1@relvo.test");
    const sujet = await createSubject(c.db, {
      title: "Mariage Lefèvre",
      activityId: c.activite.id,
    });
    const main = await createTask(c.db, { title: "Rappeler le comptable" });
    const relvo = await createTask(c.db, {
      title: "Répondre au traiteur",
      sourceActor: "ai",
    });
    const dansUnSujet = await createTask(c.db, {
      subjectId: sujet.id,
      title: "Envoyer le devis",
    });
    // Une tâche datée n'y est pas : elle a sa place sur le calendrier.
    await createTask(c.db, { title: "Datée", startDate: dans(3) });

    const liste = await getUntriagedTasks(c.db);
    expect(liste.map((t) => t.id)).toEqual([dansUnSujet.id, relvo.id, main.id]);
  });

  it("une tâche faite ou supprimée en sort", async () => {
    const c = await decor("accueil-listes-a2@relvo.test");
    const reste = await createTask(c.db, { title: "Reste à faire" });
    const faite = await createTask(c.db, { title: "Faite" });
    const supprimee = await createTask(c.db, { title: "Supprimée" });
    await completeTask(c.db, faite.id);
    await deleteTask(c.db, supprimee.id);

    const liste = await getUntriagedTasks(c.db);
    expect(liste.map((t) => t.id)).toEqual([reste.id]);
  });
});

describe("« En retard » : les tâches dont la date est passée", () => {
  it("de la plus récente à la plus ancienne ; aujourd'hui n'est pas en retard, une tâche faite non plus", async () => {
    const c = await decor("accueil-listes-r1@relvo.test");
    const ancienne = await createTask(c.db, {
      title: "Il y a dix jours",
      startDate: dans(-10),
    });
    const hier = await createTask(c.db, {
      title: "Hier",
      startDate: dans(-1),
    });
    await createTask(c.db, { title: "Aujourd'hui", startDate: dans(0) });
    await createTask(c.db, { title: "Sans date" });
    const faite = await createTask(c.db, {
      title: "Faite en retard",
      startDate: dans(-4),
    });
    await completeTask(c.db, faite.id);

    const liste = await getOverdueTasks(c.db);
    expect(liste.map((t) => t.id)).toEqual([hier.id, ancienne.id]);
  });

  it("ne s'arrête pas à cinquante : la case compte toute la liste", async () => {
    const c = await decor("accueil-listes-r2@relvo.test");
    for (let i = 1; i <= 53; i++) {
      await createTask(c.db, { title: `Retard ${i}`, startDate: dans(-i) });
    }
    const liste = await getOverdueTasks(c.db);
    expect(liste).toHaveLength(53);
    expect(liste[0]!.title).toBe("Retard 1");
    expect(liste[52]!.title).toBe("Retard 53");
  });
});
