import { describe, expect, it } from "vitest";
import {
  createActivity,
  createContact,
  listerAnnuaire,
  prisma,
  setContactActivities,
  tenantDb,
} from "../src/index";

// L'ANNUAIRE (M44.5) : chaque contact avec son rôle et les activités qu'il
// sert, dans l'ordre des activités ; un compte ne lit que les siens.

async function compte(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  return { account, db: tenantDb(account.id) };
}

describe("l'annuaire", () => {
  it("donne à chaque contact son rôle et ses activités, dans l'ordre des activités", async () => {
    const { db } = await compte("annuaire-1@relvo.test");
    const comptoir = await createActivity(db, {
      name: "Le Comptoir",
      color: "teal",
    });
    const coaching = await createActivity(db, {
      name: "VM Coaching",
      color: "pink",
    });
    const anne = await createContact(db, {
      firstName: "Anne",
      lastName: "Garcia",
      company: "Crédit du Midi",
    });
    const hugo = await createContact(db, {
      firstName: "Hugo",
      lastName: "Baron",
      company: "Atelier Lumen",
    });
    await createContact(db, { lastName: "Zola" });
    await db.contact.updateMany({
      where: { id: hugo.id },
      data: { role: "supplier" },
    });
    // Posées à l'envers : l'ordre rendu est celui des activités, pas du geste.
    await setContactActivities(db, {
      contactId: anne.id,
      activityIds: [coaching.id, comptoir.id],
    });
    await setContactActivities(db, {
      contactId: hugo.id,
      activityIds: [comptoir.id],
    });

    const annuaire = await listerAnnuaire(db);
    expect(annuaire.map((c) => c.lastName)).toEqual([
      "Baron",
      "Garcia",
      "Zola",
    ]);
    const [baron, garcia, zola] = annuaire;
    expect(baron).toMatchObject({
      firstName: "Hugo",
      company: "Atelier Lumen",
      role: "supplier",
      activites: [{ id: comptoir.id, name: "Le Comptoir", color: "teal" }],
    });
    expect(garcia!.activites.map((a) => a.name)).toEqual([
      "Le Comptoir",
      "VM Coaching",
    ]);
    expect(garcia!.role).toBeNull();
    expect(zola!.activites).toEqual([]);
  });

  it("ne lit que les contacts du compte", async () => {
    const a = await compte("annuaire-2@relvo.test");
    const b = await compte("annuaire-3@relvo.test");
    await createContact(a.db, { lastName: "Du compte A" });
    await createContact(b.db, { lastName: "Du compte B" });
    expect((await listerAnnuaire(a.db)).map((c) => c.lastName)).toEqual([
      "Du compte A",
    ]);
  });
});
