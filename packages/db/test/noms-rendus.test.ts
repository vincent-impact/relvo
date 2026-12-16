import { describe, expect, it } from "vitest";
import {
  Actor,
  EVENT_TYPES,
  completeContactByRelvo,
  createContact,
  listerFichesRebaptisees,
  logEvent,
  prisma,
  rendreLesNoms,
  tenantDb,
  updateContact,
} from "../src/index";

// Relvo a longtemps REMPLACÉ le nom d'une fiche automatique par le nom lu dans
// le dernier message — celui d'un tiers, quand le message transférait ou
// citait quelqu'un. Le journal a gardé le nom d'avant : on le rend.

async function compte(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Test", lastName: "User" },
  });
  return tenantDb(account.id);
}

/** Ce que l'ancienne complétion écrivait : le nom remplacé, et sa ligne au journal. */
async function rebaptiser(
  db: ReturnType<typeof tenantDb>,
  id: string,
  apres: { firstName: string | null; lastName: string; company?: string },
) {
  const avant = await db.contact.findFirstOrThrow({ where: { id } });
  await db.contact.updateMany({ where: { id }, data: apres });
  await logEvent(db as never, {
    entityType: "system",
    entityId: id,
    eventType: EVENT_TYPES.contactUpdated,
    title: "Contact complété par Relvo",
    actor: Actor.ai,
    metadata: {
      fields: ["lastName", "firstName", ...(apres.company ? ["company"] : [])],
      before: {
        firstName: avant.firstName,
        lastName: avant.lastName,
        company: avant.company,
      },
      after: apres,
    },
  });
}

const fiche = (db: ReturnType<typeof tenantDb>, id: string) =>
  db.contact.findFirstOrThrow({ where: { id } });

describe("rendre leur nom aux fiches que Relvo a rebaptisées", () => {
  it("remet le nom d'avant le premier remplacement, l'entreprise avec, et le journalise", async () => {
    const db = await compte("rendu@test.fr");
    const c = await createContact(db, {
      firstName: "Insaf",
      lastName: "Rezzoug",
      email: "insaf@exemple.fr",
      company: "Tasty",
      sourceActor: Actor.ai,
    });
    await rebaptiser(db, c.id, {
      firstName: "Radoine",
      lastName: "Bachari",
      company: "Autre société",
    });
    // Un second remplacement n'y change rien : c'est le premier nom qu'on rend.
    await rebaptiser(db, c.id, { firstName: "Julie", lastName: "Martin" });

    expect(await listerFichesRebaptisees(db)).toMatchObject([
      {
        contactId: c.id,
        nomActuel: "Julie Martin",
        nomRendu: "Insaf Rezzoug",
        entrepriseRendue: "Tasty",
      },
    ]);
    // La simulation n'a rien écrit.
    expect((await fiche(db, c.id)).lastName).toBe("Martin");

    expect(await rendreLesNoms(db)).toHaveLength(1);
    expect(await fiche(db, c.id)).toMatchObject({
      firstName: "Insaf",
      lastName: "Rezzoug",
      company: "Tasty",
      status: "auto",
    });
    const trace = await db.eventLog.findFirstOrThrow({
      where: { entityId: c.id, actor: Actor.system },
    });
    expect(trace.title).toBe(
      "Contact « Insaf Rezzoug » : son nom lui est rendu",
    );
    // Une seconde passe ne trouve plus rien.
    expect(await listerFichesRebaptisees(db)).toEqual([]);
  });

  it("ne touche ni un nom prolongé, ni un nom posé là où il manquait, ni une fiche revenue seule à son nom", async () => {
    const db = await compte("laisse@test.fr");
    const prolonge = await createContact(db, {
      firstName: null,
      lastName: "Karim",
      sourceActor: Actor.ai,
    });
    await rebaptiser(db, prolonge.id, {
      firstName: "Karim",
      lastName: "Benali",
    });
    const provisoire = await createContact(db, {
      firstName: null,
      lastName: "sophie@exemple.fr",
      sourceActor: Actor.ai,
    });
    await rebaptiser(db, provisoire.id, {
      firstName: "Sophie",
      lastName: "Garnier",
    });
    const revenue = await createContact(db, {
      firstName: "Insaf",
      lastName: "Rezzoug",
      sourceActor: Actor.ai,
    });
    await rebaptiser(db, revenue.id, {
      firstName: "Radoine",
      lastName: "Bachari",
    });
    await rebaptiser(db, revenue.id, {
      firstName: "Insaf",
      lastName: "Rezzoug",
    });
    // Un signe seul n'est pas un nom : celui que Relvo a posé reste.
    const signe = await createContact(db, {
      firstName: null,
      lastName: ".",
      sourceActor: Actor.ai,
    });
    await rebaptiser(db, signe.id, {
      firstName: "Sophie",
      lastName: "Garnier",
    });
    // Un nom se lit dans toute écriture : prolongé, il n'est pas remplacé.
    const arabe = await createContact(db, {
      firstName: null,
      lastName: "كريم",
      sourceActor: Actor.ai,
    });
    await rebaptiser(db, arabe.id, { firstName: "كريم", lastName: "بن علي" });

    expect(await listerFichesRebaptisees(db)).toEqual([]);
  });

  it("la main du dirigeant l'emporte : une fiche qu'il a modifiée depuis n'est pas touchée", async () => {
    const db = await compte("main@test.fr");
    const c = await createContact(db, {
      firstName: "Insaf",
      lastName: "Rezzoug",
      sourceActor: Actor.ai,
    });
    await rebaptiser(db, c.id, { firstName: "Radoine", lastName: "Bachari" });
    await updateContact(db, c.id, { firstName: "Insaf", lastName: "R." });

    expect(await rendreLesNoms(db)).toEqual([]);
    expect((await fiche(db, c.id)).lastName).toBe("R.");
  });

  it("et la complétion ne rebaptise plus : le journal ne grossit pas", async () => {
    const db = await compte("plus@test.fr");
    const c = await createContact(db, {
      firstName: "Insaf",
      lastName: "Rezzoug",
      company: "Tasty",
      sourceActor: Actor.ai,
    });
    await db.contact.updateMany({
      where: { id: c.id },
      data: { role: "employee" },
    });
    expect(
      await completeContactByRelvo(db, c.id, {
        firstName: "Radoine",
        lastName: "Bachari",
        company: "Autre société",
        role: "employee",
      }),
    ).toBeNull();
    expect(await fiche(db, c.id)).toMatchObject({
      firstName: "Insaf",
      lastName: "Rezzoug",
      company: "Tasty",
    });
  });
});
