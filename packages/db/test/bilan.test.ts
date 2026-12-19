import { describe, expect, it } from "vitest";
import {
  completeTask,
  createActivity,
  createTask,
  dateNue,
  efficacite,
  efficaciteDeLaSemaine,
  instantDebutJourParis,
  jourParis,
  jourPlus,
  lundiDe,
  prisma,
  tenantDb,
} from "../src/index";

// LE BILAN (M47, 04 §15) — chaque mesure fabrique sa matière et relit son
// chiffre. Un écran n'affiche pas un chiffre qui n'est pas ici.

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
type Decor = Awaited<ReturnType<typeof decor>>;

const aujourdhui = () => jourParis(new Date());
/** Midi, heure de Paris, un jour donné. */
const midi = (jour: string) =>
  new Date(instantDebutJourParis(jour).getTime() + 12 * 3_600_000);

/** Une tâche née un jour donné — faite un autre, si on le dit. */
async function tache(
  c: Decor,
  plus: { neeLe?: string; faiteLe?: string; pourLe?: string | null } = {},
) {
  const t = await prisma.task.create({
    data: {
      accountId: c.account.id,
      activityId: c.activite.id,
      title: "Rappeler le traiteur",
      sourceActor: "user",
      createdAt: midi(plus.neeLe ?? aujourdhui()),
      startDate: plus.pourLe ? dateNue(plus.pourLe) : null,
    },
  });
  if (plus.faiteLe) {
    await prisma.task.update({
      where: { id: t.id },
      data: { status: "done", completedAt: midi(plus.faiteLe) },
    });
  }
  return t;
}

describe("l'efficacité — le travail achevé (M47.2)", () => {
  it("la règle : les faites sur ce qui était à faire jusqu'à maintenant", () => {
    // Les planches : 9 faites sur 14, 12 sur 12, 6 sur 16.
    expect(
      efficacite({ faites: 9, restantes: 5, plusTard: 3, demain: 1 }),
    ).toEqual({
      faites: 9,
      total: 14,
      part: 64,
      plusTard: 3,
      plusTardDemain: false,
    });
    expect(
      efficacite({ faites: 12, restantes: 0, plusTard: 4, demain: 4 }),
    ).toMatchObject({ total: 12, part: 100, plusTardDemain: true });
    expect(
      efficacite({ faites: 6, restantes: 10, plusTard: 2, demain: 0 }).part,
    ).toBe(38);
  });

  it("rien à faire, rien de fait : aucun chiffre", () => {
    expect(
      efficacite({ faites: 0, restantes: 0, plusTard: 2, demain: 2 }),
    ).toMatchObject({ total: 0, part: null });
  });

  it("à jour avec des tâches demain : cent pour cent", async () => {
    const c = await decor("bilan-e1@relvo.test");
    const a = await createTask(c.db, { title: "Envoyer le devis" });
    const b = await createTask(c.db, {
      title: "Signer le bail",
      startDate: dateNue(aujourdhui()),
    });
    await completeTask(c.db, a.id);
    await completeTask(c.db, b.id);
    const demain = jourPlus(aujourdhui(), 1);
    for (let i = 0; i < 3; i++) await tache(c, { pourLe: demain });

    expect(await efficaciteDeLaSemaine(c.db)).toEqual({
      faites: 2,
      total: 2,
      part: 100,
      plusTard: 3,
      plusTardDemain: true,
    });
  });

  it("ce qui reste : en retard, du jour, et sans date — pas ce qui est daté plus tard", async () => {
    const c = await decor("bilan-e2@relvo.test");
    const faite = await createTask(c.db, { title: "Faite ce matin" });
    await completeTask(c.db, faite.id);
    await tache(c, { pourLe: jourPlus(aujourdhui(), -3) }); // en retard
    await tache(c, { pourLe: aujourdhui() }); // du jour
    await tache(c); // sans date
    await tache(c, { pourLe: jourPlus(aujourdhui(), 1) }); // demain
    await tache(c, { pourLe: jourPlus(aujourdhui(), 9) }); // plus tard

    expect(await efficaciteDeLaSemaine(c.db)).toEqual({
      faites: 1,
      total: 4,
      part: 25,
      plusTard: 2,
      plusTardDemain: false,
    });
  });

  it("ne compte que la semaine en cours : ce qui a été fait avant lundi n'y est pas", async () => {
    const c = await decor("bilan-e3@relvo.test");
    const jeudiDernier = jourPlus(lundiDe(aujourdhui()), -4);
    await tache(c, { neeLe: jeudiDernier, faiteLe: jeudiDernier });
    await tache(c);

    expect(await efficaciteDeLaSemaine(c.db)).toMatchObject({
      faites: 0,
      total: 1,
      part: 0,
    });
  });

  it("une tâche rouverte ou retirée ne pèse plus comme faite", async () => {
    const c = await decor("bilan-e4@relvo.test");
    const t = await createTask(c.db, { title: "Commander les fûts" });
    await completeTask(c.db, t.id);
    expect((await efficaciteDeLaSemaine(c.db)).part).toBe(100);

    await prisma.task.update({
      where: { id: t.id },
      data: { status: "open", completedAt: null },
    });
    expect(await efficaciteDeLaSemaine(c.db)).toMatchObject({
      faites: 0,
      total: 1,
      part: 0,
    });
  });

  it("un compte sans tâche n'a pas de chiffre", async () => {
    const c = await decor("bilan-e5@relvo.test");
    expect(await efficaciteDeLaSemaine(c.db)).toEqual({
      faites: 0,
      total: 0,
      part: null,
      plusTard: 0,
      plusTardDemain: false,
    });
  });
});
