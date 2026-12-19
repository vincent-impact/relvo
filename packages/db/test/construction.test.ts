import { describe, expect, it } from "vitest";
import {
  arbreDesActivites,
  completeChannelConnection,
  createActivity,
  createChannel,
  createFolderInActivity,
  createSubject,
  prisma,
  setChannelActivities,
  tenantDb,
  upsertChannelConfig,
} from "../src/index";

// L'ESPACE DE CONSTRUCTION (M45.1) : ce que lit la page Activités — chaque
// activité, ses messageries, ses dossiers et leurs sujets en cours.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  const db = tenantDb(account.id);
  const comptoir = await createActivity(db, {
    name: "Le Comptoir des Arènes",
    color: "teal",
    metier: "Restauration",
  });
  const coaching = await createActivity(db, {
    name: "VM Coaching",
    color: "pink",
  });
  const boite = (identifier: string, type: "email" | "whatsapp" = "email") =>
    createChannel(db, { name: identifier, type, identifier });
  return { db, comptoir, coaching, boite };
}

describe("l'arbre des activités", () => {
  it("un compte sans activité n'a rien à montrer", async () => {
    const account = await prisma.account.create({
      data: {
        email: "construction-0@relvo.test",
        firstName: "Vincent",
        lastName: "Morin",
      },
    });
    expect(await arbreDesActivites(tenantDb(account.id))).toEqual([]);
  });

  it("chaque activité dit ses boîtes, WhatsApp et ses dossiers, dans l'ordre", async () => {
    const { db, comptoir, coaching, boite } = await decor(
      "construction-1@relvo.test",
    );
    const contact = await boite("contact@comptoir.test");
    const compta = await boite("compta@comptoir.test");
    const whatsapp = await boite("33600000000", "whatsapp");
    await setChannelActivities(db, {
      channelId: contact.id,
      activityIds: [comptoir.id],
    });
    await setChannelActivities(db, {
      channelId: compta.id,
      activityIds: [comptoir.id, coaching.id],
    });
    await setChannelActivities(db, {
      channelId: whatsapp.id,
      activityIds: [coaching.id],
    });
    const fournisseurs = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Fournisseurs",
      icon: "boxes",
    });
    await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
      icon: "users",
    });
    await createSubject(db, {
      title: "Livraison de palettes",
      folderId: fournisseurs.id,
    });
    await createSubject(db, {
      title: "Sans dossier",
      activityId: comptoir.id,
    });

    const arbre = await arbreDesActivites(db);
    expect(arbre.map((a) => a.name)).toEqual([
      "Le Comptoir des Arènes",
      "VM Coaching",
    ]);
    expect(arbre[0]).toMatchObject({
      color: "teal",
      metier: "Restauration",
      boites: [
        { id: contact.id, courte: "contact@" },
        { id: compta.id, courte: "compta@" },
      ],
      whatsapp: false,
      // Par nom ; un sujet sans dossier ne compte dans aucun.
      dossiers: [
        { name: "Clients", icon: "users", enCours: 0 },
        { name: "Fournisseurs", icon: "boxes", enCours: 1 },
      ],
    });
    expect(arbre[1]).toMatchObject({
      boites: [{ id: compta.id, courte: "compta@" }],
      whatsapp: true,
      dossiers: [],
    });
  });

  it("une boîte jamais connectée ne compte pas ; reliée, elle compte", async () => {
    const { db, comptoir, boite } = await decor("construction-2@relvo.test");
    const rh = await boite("rh@comptoir.test");
    await setChannelActivities(db, {
      channelId: rh.id,
      activityIds: [comptoir.id],
    });
    await upsertChannelConfig(db, rh.id, {
      provider: "gmail",
      status: "pending",
      connectionData: null,
    });
    expect((await arbreDesActivites(db))[0]!.boites).toEqual([]);

    await completeChannelConnection(db, rh.id, {
      externalAccountId: "compte-rh",
      identifier: rh.identifier,
    });
    expect((await arbreDesActivites(db))[0]!.boites).toEqual([
      { id: rh.id, courte: "rh@" },
    ]);
  });
});
