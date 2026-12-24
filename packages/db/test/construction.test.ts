import { describe, expect, it } from "vitest";
import {
  arbreDesActivites,
  chiffresDeParametres,
  completeChannelConnection,
  createActivity,
  createChannel,
  createFolderInActivity,
  createNote,
  createSubject,
  messageriesDuCompte,
  ouvrirLActivite,
  prisma,
  sertLActivite,
  setChannelConfigStatus,
  setChannelActivities,
  tenantDb,
  updateSubjectStatus,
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

  it("un compte sans activité montre quand même ses messageries : il attend son passage, et n'a pas de fiche où les trouver", async () => {
    const account = await prisma.account.create({
      data: {
        email: "construction-attente@relvo.test",
        firstName: "Vincent",
        lastName: "Morin",
      },
    });
    const db = tenantDb(account.id);
    await createChannel(db, {
      name: "contact",
      type: "email",
      identifier: "Contact@comptoir.test",
    });
    await createChannel(db, {
      name: "WhatsApp",
      type: "whatsapp",
      identifier: "+33612345678",
    });
    const lues = await messageriesDuCompte(db);
    expect(lues.boites.map((b) => b.nom)).toEqual(["Contact@comptoir.test"]);
    expect(lues.whatsapp?.type).toBe("whatsapp");
    // Rien ne dit ce qu'elles servent : il n'y a pas encore d'activité.
    expect(lues.boites[0]!.activites).toEqual([]);
    expect(lues.boites[0]).not.toHaveProperty("sert");
    // Sans messagerie, rien.
    const vide = await prisma.account.create({
      data: {
        email: "construction-attente-vide@relvo.test",
        firstName: "Vincent",
        lastName: "Morin",
      },
    });
    expect(await messageriesDuCompte(tenantDb(vide.id))).toEqual({
      boites: [],
      whatsapp: null,
    });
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
    // Un sujet terminé ne compte plus sur la ligne, mais il suit son dossier.
    const termine = await createSubject(db, {
      title: "Contrat signé",
      folderId: fournisseurs.id,
    });
    await updateSubjectStatus(db, termine.id, "closed");

    const arbre = await arbreDesActivites(db);
    expect(arbre.map((a) => a.name)).toEqual([
      "Le Comptoir des Arènes",
      "VM Coaching",
    ]);
    expect(arbre[0]).toMatchObject({
      color: "teal",
      metier: "Restauration",
      boites: [
        { id: contact.id, nom: "contact@comptoir.test" },
        { id: compta.id, nom: "compta@comptoir.test" },
      ],
      whatsapp: false,
      // Par nom ; un sujet sans dossier ne compte dans aucun.
      dossiers: [
        { name: "Clients", icon: "users", enCours: 0, sujets: 0 },
        { name: "Fournisseurs", icon: "boxes", enCours: 1, sujets: 2 },
      ],
    });
    expect(arbre[1]).toMatchObject({
      boites: [{ id: compta.id, nom: "compta@comptoir.test" }],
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
      { id: rh.id, nom: "rh@comptoir.test" },
    ]);
  });

  it("dit l'activité dont une messagerie est à reconnecter — la règle de la page Paramètres", async () => {
    const { db, comptoir, boite } = await decor("construction-7@relvo.test");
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
    await completeChannelConnection(db, rh.id, {
      externalAccountId: "compte-rh",
      identifier: rh.identifier,
    });
    const avant = await arbreDesActivites(db);
    expect(avant.map((a) => a.aReconnecter)).toEqual([false, false]);

    await setChannelConfigStatus(db, rh.id, "error");
    const apres = await arbreDesActivites(db);
    expect(apres.map((a) => a.aReconnecter)).toEqual([true, false]);
    expect((await chiffresDeParametres(db)).boitesAReconnecter).toBe(1);

    // Une boîte qui ne sert plus aucune activité se montre sur chaque fiche :
    // elle alerte sur chacune.
    await setChannelActivities(db, { channelId: rh.id, activityIds: [] });
    expect((await arbreDesActivites(db)).map((a) => a.aReconnecter)).toEqual([
      true,
      true,
    ]);
  });
});

describe("la fiche d'une activité (M45.3)", () => {
  it("montre ses boîtes, le WhatsApp du compte, ses dossiers et ses instructions", async () => {
    const { db, comptoir, coaching, boite } = await decor(
      "construction-3@relvo.test",
    );
    const contact = await boite("contact@comptoir.test");
    const compta = await boite("compta@comptoir.test");
    const coach = await boite("coach@vm.test");
    const whatsapp = await boite("33600000000", "whatsapp");
    await setChannelActivities(db, {
      channelId: contact.id,
      activityIds: [comptoir.id],
    });
    await setChannelActivities(db, {
      channelId: compta.id,
      activityIds: [coaching.id, comptoir.id],
    });
    await setChannelActivities(db, {
      channelId: coach.id,
      activityIds: [coaching.id],
    });
    await setChannelActivities(db, {
      channelId: whatsapp.id,
      activityIds: [coaching.id],
    });
    await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
      icon: "users",
    });
    await createNote(db, {
      activityId: comptoir.id,
      name: "Tutoyer les fournisseurs",
      content: "Tutoyer les fournisseurs.",
    });

    const fiche = (await ouvrirLActivite(db, comptoir.id))!;
    expect(fiche.activite).toEqual({
      id: comptoir.id,
      name: "Le Comptoir des Arènes",
      color: "teal",
      metier: "Restauration",
    });
    // Ses boîtes seulement, dans l'ordre où elles ont été reliées.
    expect(fiche.boites.map((b) => b.nom)).toEqual([
      "contact@comptoir.test",
      "compta@comptoir.test",
    ]);
    // Une boîte partagée dit toutes ses activités, dans l'ordre des activités.
    expect(fiche.boites[1]!.activites.map((a) => a.name)).toEqual([
      "Le Comptoir des Arènes",
      "VM Coaching",
    ]);
    // WhatsApp est unique : la fiche le montre même s'il ne la sert pas.
    expect(fiche.whatsapp?.id).toBe(whatsapp.id);
    // Ce qu'elle porte : ce que sa suppression effacerait — et la boîte qui
    // ne sert qu'elle, retirée avec elle ; celle qu'elle partage reste.
    expect(fiche.contenu).toEqual({
      dossiers: fiche.dossiers.length,
      sujets: expect.any(Number),
      taches: expect.any(Number),
      instructions: fiche.instructions.length,
      conversations: expect.any(Number),
      contacts: expect.any(Number),
      messageries: ["contact@comptoir.test"],
    });
    // Son numéro se dit lisible ; une boîte e-mail n'en a pas.
    expect(fiche.whatsapp?.numero).toBe("+33 6 00 00 00 00");
    expect(fiche.boites.every((b) => b.numero === null)).toBe(true);
    expect(sertLActivite(fiche.whatsapp!, comptoir.id)).toBe(false);
    expect(sertLActivite(fiche.whatsapp!, coaching.id)).toBe(true);
    expect(fiche.dossiers).toEqual([
      expect.objectContaining({ name: "Clients", icon: "users", enCours: 0 }),
    ]);
    expect(fiche.instructions.map((n) => n.name)).toEqual([
      "Tutoyer les fournisseurs",
    ]);
    expect(fiche.activites.map((a) => a.name)).toEqual([
      "Le Comptoir des Arènes",
      "VM Coaching",
    ]);
    expect(fiche.peutRelierUneBoite).toBe(true);
  });

  it("une boîte qui ne sert aucune activité se montre sur chaque fiche, après les siennes", async () => {
    const { db, comptoir, coaching, boite } = await decor(
      "construction-4@relvo.test",
    );
    const perdue = await boite("perdue@comptoir.test");
    const contact = await boite("contact@comptoir.test");
    await setChannelActivities(db, {
      channelId: contact.id,
      activityIds: [comptoir.id],
    });
    const chezComptoir = (await ouvrirLActivite(db, comptoir.id))!;
    expect(chezComptoir.boites.map((b) => b.id)).toEqual([
      contact.id,
      perdue.id,
    ]);
    expect(chezComptoir.boites[1]!.activites).toEqual([]);
    expect(
      (await ouvrirLActivite(db, coaching.id))!.boites.map((b) => b.id),
    ).toEqual([perdue.id]);
    expect(chezComptoir.whatsapp).toBeNull();
  });

  it("dit l'état d'une boîte, et ne montre pas celle qui n'a jamais été connectée", async () => {
    const { db, comptoir, boite } = await decor("construction-5@relvo.test");
    const rh = await boite("rh@comptoir.test");
    const orpheline = await boite("orpheline@comptoir.test");
    for (const b of [rh, orpheline]) {
      await setChannelActivities(db, {
        channelId: b.id,
        activityIds: [comptoir.id],
      });
      await upsertChannelConfig(db, b.id, {
        provider: "gmail",
        status: "pending",
        connectionData: null,
      });
    }
    await completeChannelConnection(db, rh.id, {
      externalAccountId: "compte-rh",
      identifier: rh.identifier,
    });
    await setChannelConfigStatus(db, rh.id, "error");

    const fiche = (await ouvrirLActivite(db, comptoir.id))!;
    expect(fiche.boites).toHaveLength(1);
    expect(fiche.boites[0]).toMatchObject({
      id: rh.id,
      provider: "gmail",
      statut: "error",
      externalAccountId: "compte-rh",
      dernierMessage: null,
      enLecture: false,
    });
  });

  it("une activité qui n'existe pas ne s'ouvre pas", async () => {
    const { db } = await decor("construction-6@relvo.test");
    expect(
      await ouvrirLActivite(db, "00000000-0000-4000-8000-000000000000"),
    ).toBeNull();
    expect(await ouvrirLActivite(db, "pas-un-identifiant")).toBeNull();
  });
});
