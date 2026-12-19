import { describe, expect, it } from "vitest";
import {
  avancerLeParcours,
  etatDuParcours,
  etatsDesParcours,
  isDomainError,
  noterParcoursPropose,
  PARCOURS_BROUILLON_MAX,
  prisma,
  tenantDb,
  terminerLeParcours,
} from "../src/index";

// L'ÉTAT DES PARCOURS (M46.1) : proposé une fois, repris où on l'a quitté,
// fait — par compte, jamais dans le navigateur.

async function compte(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Nora", lastName: "Dupré" },
  });
  return { account, db: tenantDb(account.id) };
}

const t0 = new Date("2026-12-19T09:00:00Z");
const plus = (min: number) => new Date(t0.getTime() + min * 60_000);

describe("l'état des parcours", () => {
  it("un parcours jamais ouvert n'a pas d'état", async () => {
    const { db } = await compte("parcours-1@relvo.test");
    expect(await etatDuParcours(db, "decouvrir")).toBeNull();
    expect(await etatsDesParcours(db)).toEqual([]);
  });

  it("un parcours quitté reprend où il en était, avec ce qui a été saisi", async () => {
    const { db } = await compte("parcours-2@relvo.test");
    await avancerLeParcours(db, { cle: "activite", etape: 1 });
    await avancerLeParcours(db, {
      cle: "activite",
      etape: 3,
      brouillon: { nom: "Le Comptoir des Arènes", couleur: "teal" },
    });

    const e = await etatDuParcours(db, "activite");
    expect(e?.etape).toBe(3);
    expect(e?.brouillon).toEqual({
      nom: "Le Comptoir des Arènes",
      couleur: "teal",
    });
    expect(e?.faitLe).toBeNull();

    // Avancer sans rien dire de ce qui est saisi le garde ; `null` le retire.
    await avancerLeParcours(db, { cle: "activite", etape: 4 });
    expect((await etatDuParcours(db, "activite"))?.brouillon).toEqual({
      nom: "Le Comptoir des Arènes",
      couleur: "teal",
    });
    await avancerLeParcours(db, { cle: "activite", etape: 0, brouillon: null });
    const vide = await etatDuParcours(db, "activite");
    expect(vide?.etape).toBe(0);
    expect(vide?.brouillon).toBeNull();
  });

  it("Relvo ne l'ouvre de lui-même qu'une fois", async () => {
    const { db } = await compte("parcours-3@relvo.test");
    expect(await noterParcoursPropose(db, "ce-qui-change", t0)).toBe(true);
    expect(await noterParcoursPropose(db, "ce-qui-change", plus(5))).toBe(
      false,
    );
    const e = await etatDuParcours(db, "ce-qui-change");
    expect(e?.proposeLe).toEqual(t0);
    expect(e?.faitLe).toBeNull();
  });

  it("un parcours fait le reste : le rejouer repart du début sans l'effacer", async () => {
    const { db } = await compte("parcours-4@relvo.test");
    await avancerLeParcours(db, {
      cle: "decouvrir",
      etape: 5,
      brouillon: { vu: true },
    });
    expect(await terminerLeParcours(db, "decouvrir", t0)).toEqual({
      dejaFait: false,
    });
    let e = await etatDuParcours(db, "decouvrir");
    expect(e).toMatchObject({ etape: 0, brouillon: null, faitLe: t0 });

    // Rejoué : on y avance, il reste fait ; terminé de nouveau, sa date tient.
    await avancerLeParcours(db, { cle: "decouvrir", etape: 2 });
    e = await etatDuParcours(db, "decouvrir");
    expect(e).toMatchObject({ etape: 2, faitLe: t0 });
    expect(await terminerLeParcours(db, "decouvrir", plus(60))).toEqual({
      dejaFait: true,
    });
    e = await etatDuParcours(db, "decouvrir");
    expect(e).toMatchObject({ etape: 0, faitLe: t0 });
  });

  it("l'état est celui du compte, et part avec lui", async () => {
    const a = await compte("parcours-5@relvo.test");
    const b = await compte("parcours-6@relvo.test");
    await terminerLeParcours(a.db, "decouvrir", t0);
    await avancerLeParcours(b.db, { cle: "decouvrir", etape: 2 });

    expect((await etatsDesParcours(a.db)).map((e) => e.cle)).toEqual([
      "decouvrir",
    ]);
    expect((await etatDuParcours(b.db, "decouvrir"))?.faitLe).toBeNull();

    await prisma.account.delete({ where: { id: a.account.id } });
    expect(
      await prisma.accountParcours.count({
        where: { accountId: a.account.id },
      }),
    ).toBe(0);
  });

  it("une clé, un écran ou un brouillon hors bornes sont refusés", async () => {
    const { db } = await compte("parcours-7@relvo.test");
    const refuse = async (f: () => Promise<unknown>) => {
      try {
        await f();
        return false;
      } catch (e) {
        return isDomainError(e) && e.code === "VALIDATION";
      }
    };
    expect(
      await refuse(() =>
        avancerLeParcours(db, { cle: "Pas Une Clé", etape: 0 }),
      ),
    ).toBe(true);
    expect(
      await refuse(() => avancerLeParcours(db, { cle: "activite", etape: -1 })),
    ).toBe(true);
    expect(
      await refuse(() =>
        avancerLeParcours(db, {
          cle: "activite",
          etape: 1,
          brouillon: { nom: "x".repeat(PARCOURS_BROUILLON_MAX) },
        }),
      ),
    ).toBe(true);
    expect(await etatsDesParcours(db)).toEqual([]);
  });
});
