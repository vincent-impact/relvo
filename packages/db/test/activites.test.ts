import { describe, expect, it } from "vitest";
import {
  COULEURS_ACTIVITE,
  createActivity,
  getActivity,
  listActivities,
  prisma,
  reorderActivities,
  tenantDb,
  updateActivity,
} from "../src/index";

// LES ACTIVITÉS (M36.1) : le rang au-dessus des dossiers. Un nom par compte,
// une couleur de la palette, un rang sans trou ; créer, renommer, recolorer,
// réordonner — chaque écriture au journal, chaque compte chez soi.

async function makeAccount(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  return { account, db: tenantDb(account.id) };
}

const journal = (accountId: string) =>
  prisma.eventLog.findMany({
    where: { accountId, eventType: { startsWith: "activit" } },
    orderBy: { createdAt: "asc" },
    select: { eventType: true, title: true, entityId: true, metadata: true },
  });

describe("créer une activité", () => {
  it("la pose à la fin, avec sa couleur et son métier, et l'écrit au journal", async () => {
    const { account, db } = await makeAccount("creer@relvo.test");

    const comptoir = await createActivity(db, {
      name: "  Le Comptoir des Arènes ",
      color: "teal",
      metier: "Restauration",
    });
    const perso = await createActivity(db, {
      name: "Personnel",
      color: "pink",
    });

    expect(comptoir).toMatchObject({
      name: "Le Comptoir des Arènes",
      slug: "le-comptoir-des-arenes",
      color: "teal",
      metier: "Restauration",
      position: 0,
      accountId: account.id,
    });
    // « ce n'est pas un métier » : rien, pas un texte vide
    expect(perso).toMatchObject({ metier: null, position: 1 });
    expect((await listActivities(db)).map((a) => a.name)).toEqual([
      "Le Comptoir des Arènes",
      "Personnel",
    ]);

    const lignes = await journal(account.id);
    expect(lignes.map((l) => [l.eventType, l.title])).toEqual([
      ["activity_created", "Activité « Le Comptoir des Arènes » créée"],
      ["activity_created", "Activité « Personnel » créée"],
    ]);
    expect(lignes[0]!.entityId).toBe(comptoir.id);
  });

  it("refuse un nom déjà porté, à la casse et aux accents près", async () => {
    const { db } = await makeAccount("doublon@relvo.test");
    await createActivity(db, { name: "Atelier Lumen", color: "blue" });

    await expect(
      createActivity(db, { name: "atelier lumén", color: "ochre" }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "Une activité « Atelier Lumen » existe déjà.",
    });
    expect(await listActivities(db)).toHaveLength(1);
  });

  it("refuse un nom vide, un nom sans lettre, une couleur hors palette", async () => {
    const { db } = await makeAccount("refus@relvo.test");

    await expect(
      createActivity(db, { name: "   ", color: "teal" }),
    ).rejects.toThrow();
    await expect(
      createActivity(db, { name: "!!!", color: "teal" }),
    ).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(
      // @ts-expect-error — le violet est à Relvo, pas à une activité
      createActivity(db, { name: "Violette", color: "purple" }),
    ).rejects.toThrow(/palette des activités/);
    expect(await listActivities(db)).toHaveLength(0);
  });

  it("propose seize couleurs, toutes différentes, et aucune n'est le violet de Relvo", () => {
    expect(COULEURS_ACTIVITE).toHaveLength(16);
    expect(new Set(COULEURS_ACTIVITE).size).toBe(16);
    // Les huit premières n'ont pas bougé : ce sont celles que les comptes portent.
    expect(COULEURS_ACTIVITE.slice(0, 8)).toEqual([
      "teal",
      "blue",
      "ochre",
      "pink",
      "slate",
      "brown",
      "cyan",
      "olive",
    ]);
    expect(COULEURS_ACTIVITE).not.toContain("purple");
    expect(COULEURS_ACTIVITE).not.toContain("violet");
  });

  it("laisse deux comptes porter le même nom, chacun chez soi", async () => {
    const a = await makeAccount("a@relvo.test");
    const b = await makeAccount("b@relvo.test");
    const chezA = await createActivity(a.db, {
      name: "Personnel",
      color: "pink",
    });
    await createActivity(b.db, { name: "Personnel", color: "slate" });

    expect(await listActivities(a.db)).toHaveLength(1);
    expect(await listActivities(b.db)).toHaveLength(1);
    // l'activité d'un compte n'existe pas pour l'autre
    await expect(getActivity(b.db, chezA.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      updateActivity(b.db, chezA.id, { name: "Volée" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("renommer, recolorer", () => {
  it("renomme : le journal garde l'ancien nom et le nouveau", async () => {
    const { account, db } = await makeAccount("renommer@relvo.test");
    const a = await createActivity(db, { name: "Magasin", color: "cyan" });

    const apres = await updateActivity(db, a.id, { name: "Magasin de Nîmes" });

    expect(apres).toMatchObject({
      name: "Magasin de Nîmes",
      slug: "magasin-de-nimes",
      color: "cyan",
      position: 0,
    });
    const ligne = (await journal(account.id)).at(-1)!;
    expect(ligne.title).toBe(
      "Activité « Magasin » renommée « Magasin de Nîmes »",
    );
    expect(ligne.metadata).toMatchObject({
      avant: { name: "Magasin" },
      apres: { name: "Magasin de Nîmes" },
    });
  });

  it("recolore sans toucher au nom, et retire un métier", async () => {
    const { db } = await makeAccount("recolorer@relvo.test");
    const a = await createActivity(db, {
      name: "Coaching",
      color: "olive",
      metier: "Coaching",
    });

    const recoloree = await updateActivity(db, a.id, { color: "brown" });
    expect(recoloree).toMatchObject({
      name: "Coaching",
      color: "brown",
      metier: "Coaching",
    });

    const sansMetier = await updateActivity(db, a.id, { metier: null });
    expect(sansMetier.metier).toBeNull();
    // ne rien donner ne change rien
    expect(await updateActivity(db, a.id, {})).toMatchObject({
      name: "Coaching",
      color: "brown",
      metier: null,
    });
  });

  it("refuse le nom d'une autre activité, accepte de corriger la casse du sien", async () => {
    const { db } = await makeAccount("conflit@relvo.test");
    const a = await createActivity(db, {
      name: "atelier lumen",
      color: "blue",
    });
    await createActivity(db, { name: "Personnel", color: "pink" });

    await expect(
      updateActivity(db, a.id, { name: "PERSONNEL" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(
      (await updateActivity(db, a.id, { name: "Atelier Lumen" })).name,
    ).toBe("Atelier Lumen");
    await expect(
      // @ts-expect-error — hors palette
      updateActivity(db, a.id, { color: "red" }),
    ).rejects.toThrow(/palette des activités/);
  });
});

describe("l'ordre des activités", () => {
  async function trois(email: string) {
    const c = await makeAccount(email);
    const a = await createActivity(c.db, { name: "Une", color: "teal" });
    const b = await createActivity(c.db, { name: "Deux", color: "blue" });
    const d = await createActivity(c.db, { name: "Trois", color: "ochre" });
    return { ...c, a, b, d };
  }

  it("se donne en entier : les rangs se suivent de 0, sans trou", async () => {
    const { account, db, a, b, d } = await trois("ordre@relvo.test");

    const apres = await reorderActivities(db, [d.id, a.id, b.id]);

    expect(apres.map((x) => [x.name, x.position])).toEqual([
      ["Trois", 0],
      ["Une", 1],
      ["Deux", 2],
    ]);
    expect((await listActivities(db)).map((x) => x.name)).toEqual([
      "Trois",
      "Une",
      "Deux",
    ]);
    expect((await journal(account.id)).at(-1)).toMatchObject({
      eventType: "activities_reordered",
      metadata: { ordre: [d.id, a.id, b.id] },
    });
  });

  it("ne s'écrit pas au journal quand rien ne bouge", async () => {
    const { account, db, a, b, d } = await trois("immobile@relvo.test");
    await reorderActivities(db, [a.id, b.id, d.id]);
    expect(
      (await journal(account.id)).filter(
        (l) => l.eventType === "activities_reordered",
      ),
    ).toHaveLength(0);
  });

  it("refuse un ordre qui oublie une activité, en répète une ou en invente une", async () => {
    const { db, a, b, d } = await trois("incomplet@relvo.test");
    const autre = await makeAccount("voisin@relvo.test");
    const chezLeVoisin = await createActivity(autre.db, {
      name: "Ailleurs",
      color: "slate",
    });

    for (const ordre of [
      [a.id, b.id],
      [a.id, a.id, b.id],
      [a.id, b.id, chezLeVoisin.id],
      [a.id, b.id, d.id, chezLeVoisin.id],
    ]) {
      await expect(reorderActivities(db, ordre)).rejects.toMatchObject({
        code: "VALIDATION",
      });
    }
    expect((await listActivities(db)).map((x) => x.name)).toEqual([
      "Une",
      "Deux",
      "Trois",
    ]);
  });
});
