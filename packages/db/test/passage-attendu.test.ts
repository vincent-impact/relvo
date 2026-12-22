import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  createActivity,
  createFolder,
  createSubject,
  createTask,
  fonderLActivite,
  migrerLeCompte,
  passageAttendu,
  prisma,
  tenantDb,
} from "../src/index";

// LE COMPTE QUI ATTEND SON PASSAGE (M37) — entre l'arrivée des activités et son
// passage, un compte ne crée pas d'activité lui-même : sa carte ne pourrait
// plus être jouée. La marque se pose par la migration, le passage la lève.

async function compte(email: string, plus: { attend?: boolean } = {}) {
  const account = await prisma.account.create({
    data: {
      email,
      firstName: "Galo",
      lastName: "Diallo",
      passagePending: plus.attend ?? false,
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
  return { account, db: tenantDb(account.id) };
}

const marque = async (id: string) =>
  (await prisma.account.findUniqueOrThrow({ where: { id } })).passagePending;

describe("un compte qui attend son passage", () => {
  it("ne crée pas d'activité, ni d'un geste ni par le parcours", async () => {
    const c = await compte("attend@relvo.test", { attend: true });
    await createSubject(c.db, { title: "Bail du nouveau local" });

    expect(await passageAttendu(c.db)).toBe(true);
    await expect(
      createActivity(c.db, { name: "Mon restaurant", color: "blue" }),
    ).rejects.toThrow(/elles arrivent ici/);
    await expect(
      fonderLActivite(c.db, {
        name: "Mon restaurant",
        color: "blue",
        dossiers: [{ name: "Fournisseurs" }],
      }),
    ).rejects.toThrow(/elles arrivent ici/);
    expect(await prisma.activity.count()).toBe(0);
    expect(await prisma.folder.count()).toBe(1);
  });

  it("continue de travailler comme avant", async () => {
    const c = await compte("travaille@relvo.test", { attend: true });
    const ancien = await createFolder(c.db, { name: "Clients" });

    const sujet = await createSubject(c.db, {
      title: "Devis de la terrasse",
      folderId: ancien.id,
    });
    await createTask(c.db, { title: "Rappeler le notaire" });

    expect(sujet.activityId).toBeNull();
  });

  it("n'attend plus une fois passé : il crée alors les siennes", async () => {
    const c = await compte("passe@relvo.test", { attend: true });
    await createFolder(c.db, { name: "Épinay" });
    await createSubject(c.db, { title: "Bail d'Épinay" });

    await migrerLeCompte(c.db);

    expect(await marque(c.account.id)).toBe(false);
    expect(await passageAttendu(c.db)).toBe(false);
    const autre = await createActivity(c.db, {
      name: "Coaching",
      color: "pink",
    });
    expect(autre.name).toBe("Coaching");
  });

  it("passe aussi quand il est vide : sans exception", async () => {
    const c = await compte("vide-attend@relvo.test", { attend: true });

    await migrerLeCompte(c.db);

    expect(await marque(c.account.id)).toBe(false);
    const activites = await prisma.activity.findMany({
      where: { accountId: c.account.id },
    });
    // Sans carte, la règle lui donne une activité par défaut ; sa carte la nomme.
    expect(activites.map((a) => a.name)).toEqual(["Mon activité"]);
    expect(
      await prisma.folder.count({
        where: { accountId: c.account.id, activityId: null },
      }),
    ).toBe(0);
  });

  it("le passage d'un autre compte ne lève pas son attente", async () => {
    const c = await compte("reste@relvo.test", { attend: true });
    await createSubject(c.db, { title: "Bail du nouveau local" });
    const autre = await compte("autre@relvo.test", { attend: true });
    await createSubject(autre.db, { title: "Planning de mars" });

    await migrerLeCompte(autre.db);

    expect(await marque(c.account.id)).toBe(true);
    expect(await marque(autre.account.id)).toBe(false);
  });
});

describe("un compte né avec les activités", () => {
  it("crée sa première activité quand il veut, même avec un sujet déjà là", async () => {
    const c = await compte("neuf@relvo.test");
    await createSubject(c.db, { title: "Premier message" });

    expect(await passageAttendu(c.db)).toBe(false);
    const activite = await createActivity(c.db, {
      name: "Mon restaurant",
      color: "blue",
    });
    expect(activite.name).toBe("Mon restaurant");
  });
});

describe("la marque, telle que la migration la pose", () => {
  // La requête de la migration elle-même, rejouée : c'est elle qui décidera en
  // production de qui attend.
  const sql = readFileSync(
    resolve(
      import.meta.dirname,
      "../prisma/migrations/20261222090000_m37_passage_attendu/migration.sql",
    ),
    "utf8",
  );
  const poser = sql.slice(sql.indexOf('UPDATE "accounts"'));

  it("marque tous les comptes d'avant, sans exception — un compte vide aussi", async () => {
    const sujets = await compte("sujets@relvo.test");
    await createSubject(sujets.db, { title: "Bail du nouveau local" });
    const taches = await compte("taches@relvo.test");
    await createTask(taches.db, { title: "Rappeler le notaire" });
    const dossiers = await compte("dossiers@relvo.test");
    await createFolder(dossiers.db, { name: "Clients" });
    const vide = await compte("vide@relvo.test");
    const passe = await compte("deja@relvo.test");
    await createSubject(passe.db, { title: "Séance de janvier" });
    await migrerLeCompte(passe.db);
    const sansArbre = await prisma.account.create({
      data: { email: "nu@relvo.test", firstName: "Nu", lastName: "Nu" },
    });

    expect(poser).toMatch(/^UPDATE "accounts"/);
    await prisma.$executeRawUnsafe(poser);

    expect(await marque(sujets.account.id)).toBe(true);
    expect(await marque(taches.account.id)).toBe(true);
    expect(await marque(dossiers.account.id)).toBe(true);
    expect(await marque(vide.account.id)).toBe(true);
    expect(await marque(passe.account.id)).toBe(false);
    expect(await marque(sansArbre.id)).toBe(false);
  });
});
