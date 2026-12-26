import { describe, expect, it } from "vitest";
import {
  answerQuestion,
  boiteAPasserAuRelais,
  boiteAuRelais,
  createActivity,
  createChannel,
  deleteChannel,
  dismissQuestion,
  estUneBoiteMigree,
  etapeDeMigration,
  EVENT_TYPES,
  isDomainError,
  listOpenQuestions,
  listPendingGmailMigrations,
  migrateChannelToGmail,
  ouvrirLActivite,
  prisma,
  proposeGmailMigration,
  retirerLaPropositionDeMigration,
  setChannelActivities,
  tenantDb,
  upsertChannelConfig,
} from "../src/index";

// La MIGRATION d'une boîte de l'agrégateur vers le relais Gmail (M24.9) : elle
// se PROPOSE par une question de Relvo — la boîte continue par l'agrégateur
// tant que le geste n'est pas fait — ; au retour du consentement, le canal
// change de fournisseur en gardant son identité, la question se ferme, l'ancien
// compte est rendu pour être effacé chez l'agrégateur, et la trace de la
// migration dit qu'aucune lecture ne doit être redemandée.

async function compte(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Test", lastName: "User" },
  });
  return { account, db: tenantDb(account.id) };
}

async function boiteDeLAgregateur(
  db: ReturnType<typeof tenantDb>,
  adresse: string,
  compteExterne: string,
) {
  const channel = await createChannel(db, {
    name: adresse,
    type: "email",
    identifier: adresse,
  });
  await upsertChannelConfig(db, channel.id, {
    provider: "unipile",
    status: "connected",
  });
  await prisma.channelConfig.updateMany({
    where: { channelId: channel.id },
    data: { externalAccountId: compteExterne },
  });
  return channel;
}

const JETONS = {
  jetons: { rafraichissement: "v1.x", acces: "v1.y", expireA: "2026-01-01" },
  perimetres: ["a"],
};

describe("proposeGmailMigration", () => {
  it("pose la question une fois, qui ouvre le parcours sur ce canal, et la fiche d'une activité la connaît", async () => {
    const { db } = await compte("migration-propose@test.fr");
    const boite = await boiteDeLAgregateur(db, "pro@exemple.fr", "acc_1");

    const premiere = await proposeGmailMigration(db, boite.id);
    expect(premiere.deja).toBe(false);
    expect(premiere.question.originStep).toBe(etapeDeMigration(boite.id));
    expect(premiere.question.text).toContain("pro@exemple.fr");

    const seconde = await proposeGmailMigration(db, boite.id);
    expect(seconde.deja).toBe(true);
    expect(seconde.question.id).toBe(premiere.question.id);

    // Elle passe devant tout ce que Relvo demande d'autre, même posé avant :
    // c'est pour elle que le dirigeant, prévenu, ouvre l'échange.
    await prisma.relvoQuestion.create({
      data: {
        accountId: (await db.account.findFirstOrThrow()).id,
        scope: "account",
        text: "Une question posée avant.",
        askedAt: new Date(Date.now() - 86_400_000),
      },
    });
    const ouvertes = await listOpenQuestions(db);
    expect(ouvertes.length).toBeGreaterThan(1);
    expect(ouvertes[0]!.id).toBe(premiere.question.id);
    const q = ouvertes[0]!;
    expect(q.migreBoite).toBe(boite.id);
    // La réponse ouvre le parcours, qui montre Google avant d'y partir (M45.10).
    expect(q.proposedAnswers).toEqual([
      {
        key: "gmail",
        label: "Relier avec Google maintenant",
        hint: "Je vous montre d’abord ce que Google va demander",
      },
    ]);
    // Une question posée avant dit la même chose : la réponse se lit du
    // domaine, pas de ce que la question a gardé.
    await prisma.relvoQuestion.updateMany({
      where: { id: q.id },
      data: {
        proposedAnswers: [
          {
            key: "gmail",
            label: "Relier avec Google maintenant",
            hint: "Avant",
          },
        ],
      },
    });
    expect((await listOpenQuestions(db))[0]!.proposedAnswers[0]!.hint).toBe(
      "Je vous montre d’abord ce que Google va demander",
    );

    expect(await listPendingGmailMigrations(db)).toEqual([boite.id]);

    // Elle ne s'écarte pas : elle attend que la boîte soit reliée (M45.10).
    await expect(dismissQuestion(db, q.id)).rejects.toSatisfy(
      (e) => isDomainError(e) && e.code === "INVALID_STATE",
    );
    expect((await listOpenQuestions(db))[0]!.id).toBe(q.id);

    // Une réponse directe à la question ne bascule rien : elle est notée.
    const r = await answerQuestion(db, q.id, {
      key: "gmail",
      answer: "Relier avec Google maintenant",
    });
    expect(r.outcome.kind).toBe("noted");
    // La proposition reste connue de la fiche d'une activité tant que la boîte
    // passe par l'agrégateur, question fermée ou pas.
    expect(await listPendingGmailMigrations(db)).toEqual([boite.id]);
  });

  it("refuse une boîte du relais, un WhatsApp, une boîte jamais connectée", async () => {
    const { db } = await compte("migration-refus@test.fr");
    const gmail = await createChannel(db, {
      name: "g@exemple.fr",
      type: "email",
      identifier: "g@exemple.fr",
    });
    await upsertChannelConfig(db, gmail.id, {
      provider: "gmail",
      status: "connected",
    });
    await prisma.channelConfig.updateMany({
      where: { channelId: gmail.id },
      data: { externalAccountId: "g@exemple.fr" },
    });
    await expect(proposeGmailMigration(db, gmail.id)).rejects.toSatisfy(
      (e) => isDomainError(e) && e.code === "INVALID_STATE",
    );

    const wa = await createChannel(db, {
      name: "WhatsApp",
      type: "whatsapp",
      identifier: "+33600000000",
    });
    await expect(proposeGmailMigration(db, wa.id)).rejects.toSatisfy(
      (e) => isDomainError(e) && e.code === "INVALID_STATE",
    );

    const orpheline = await createChannel(db, {
      name: "Boîte",
      type: "email",
      identifier: "En attente",
    });
    await upsertChannelConfig(db, orpheline.id, {
      provider: "unipile",
      status: "pending",
    });
    await expect(proposeGmailMigration(db, orpheline.id)).rejects.toSatisfy(
      (e) => isDomainError(e) && e.code === "INVALID_STATE",
    );
  });
});

describe("une boîte à relier à nouveau (M45.10)", () => {
  it("le geste existe pour toute boîte que l'agrégateur sert encore, proposée ou non : sa ligne le dit, elle part chez Google", async () => {
    const { db } = await compte("migration-geste@test.fr");
    const comptoir = await createActivity(db, {
      name: "Le Comptoir des Arènes",
      color: "teal",
    });
    const coaching = await createActivity(db, {
      name: "VM Coaching",
      color: "pink",
    });
    const contact = await boiteDeLAgregateur(db, "Contact@Exemple.fr", "acc_a");
    const compta = await boiteDeLAgregateur(db, "compta@exemple.fr", "acc_b");
    const rh = await boiteDeLAgregateur(db, "rh@exemple.fr", "acc_c");
    await setChannelActivities(db, {
      channelId: contact.id,
      // Dans le désordre : la boîte les nomme dans l'ordre des activités.
      activityIds: [coaching.id, comptoir.id],
    });
    for (const b of [compta, rh]) {
      await setChannelActivities(db, {
        channelId: b.id,
        activityIds: [comptoir.id],
      });
    }

    // L'agrégateur s'arrête : personne n'a rien proposé, et toutes le disent
    // déjà — aucune n'attend une permission pour partir.
    const avant = (await ouvrirLActivite(db, comptoir.id))!;
    expect(avant.boites.map((b) => b.aPasserAuRelais)).toEqual([
      true,
      true,
      true,
    ]);
    expect(await boiteAuRelais(db, contact.id)).toMatchObject({
      etat: "a-relier",
    });

    // Proposer n'y change rien : c'est le rappel qu'on pousse.
    await proposeGmailMigration(db, contact.id);
    await proposeGmailMigration(db, rh.id);

    const fiche = (await ouvrirLActivite(db, comptoir.id))!;
    expect(fiche.boites.map((b) => [b.nom, b.aPasserAuRelais])).toEqual([
      ["Contact@Exemple.fr", true],
      ["compta@exemple.fr", true],
      ["rh@exemple.fr", true],
    ]);
    // Google s'ouvrira sur son adresse, en minuscules — proposée ou non.
    expect(await boiteAPasserAuRelais(db, contact.id)).toEqual({
      adresse: "contact@exemple.fr",
    });
    expect(await boiteAPasserAuRelais(db, compta.id)).toEqual({
      adresse: "compta@exemple.fr",
    });

    // Ce que le parcours en lit : qui elle sert, et ce qu'il reste à relier.
    expect(await boiteAuRelais(db, contact.id)).toEqual({
      id: contact.id,
      adresse: "Contact@Exemple.fr",
      nom: "Contact@Exemple.fr",
      activites: ["Le Comptoir des Arènes", "VM Coaching"],
      etat: "a-relier",
      restantes: [
        { id: compta.id, adresse: "compta@exemple.fr" },
        { id: rh.id, adresse: "rh@exemple.fr" },
      ],
    });
    expect(await boiteAuRelais(db, "pas-un-identifiant")).toBeNull();

    // Reliée : elle le dit, la ligne ne demande plus rien, et il en reste deux.
    await migrateChannelToGmail(db, contact.id, {
      externalAccountId: "contact@exemple.fr",
      connectionData: JETONS,
    });
    expect(await boiteAuRelais(db, contact.id)).toMatchObject({
      etat: "reliee",
      adresse: "contact@exemple.fr",
      restantes: [
        { id: compta.id, adresse: "compta@exemple.fr" },
        { id: rh.id, adresse: "rh@exemple.fr" },
      ],
    });
    await expect(boiteAPasserAuRelais(db, contact.id)).rejects.toSatisfy(
      (e) => isDomainError(e) && e.code === "INVALID_STATE",
    );
    const apres = (await ouvrirLActivite(db, comptoir.id))!;
    expect(apres.boites.map((b) => [b.nom, b.aPasserAuRelais])).toEqual([
      ["contact@exemple.fr", false],
      ["compta@exemple.fr", true],
      ["rh@exemple.fr", true],
    ]);
    // Vue de l'une, il reste l'autre.
    expect((await boiteAuRelais(db, rh.id))!.restantes).toEqual([
      { id: compta.id, adresse: "compta@exemple.fr" },
    ]);

    // La boîte d'un autre compte n'existe pas pour celui-ci.
    const autre = await compte("migration-geste-2@test.fr");
    expect(await boiteAuRelais(autre.db, rh.id)).toBeNull();
  });
});

describe("une proposition faite à tort se retire", () => {
  it("la question disparaît, la boîte reste lue par l'agrégateur — et reste à relier, puisqu'il s'arrête ; le journal le garde", async () => {
    const { account, db } = await compte("retrait@test.local");
    const boite = await boiteDeLAgregateur(db, "contact@hors.test", "acc_r1");
    const autre = await boiteDeLAgregateur(db, "rh@hors.test", "acc_r2");
    await proposeGmailMigration(db, boite.id);
    await proposeGmailMigration(db, autre.id);
    expect(await listPendingGmailMigrations(db)).toEqual([boite.id, autre.id]);

    expect(await retirerLaPropositionDeMigration(db, boite.id)).toEqual({
      retiree: true,
      identifier: "contact@hors.test",
    });
    // Plus de question — pour cette boîte seulement. Le geste, lui, reste :
    // l'agrégateur la sert encore.
    expect((await listOpenQuestions(db)).map((q) => q.originStep)).toEqual([
      etapeDeMigration(autre.id),
    ]);
    expect(await listPendingGmailMigrations(db)).toEqual([boite.id, autre.id]);
    expect(await boiteAuRelais(db, boite.id)).toMatchObject({
      etat: "a-relier",
    });
    // Elle n'a pas bougé : toujours chez l'agrégateur, toujours connectée.
    const config = await prisma.channelConfig.findFirst({
      where: { channelId: boite.id },
    });
    expect(config).toMatchObject({
      provider: "unipile",
      externalAccountId: "acc_r1",
      status: "connected",
    });
    const trace = await prisma.eventLog.findFirst({
      where: {
        accountId: account.id,
        entityId: boite.id,
        eventType: EVENT_TYPES.questionDismissed,
      },
    });
    expect(trace?.title).toBe(
      "Proposition retirée : relier contact@hors.test avec Google",
    );
    expect(trace?.metadata).toMatchObject({ outcome: "proposal-withdrawn" });

    // Rien à retirer une seconde fois ; et la proposer à nouveau reste possible.
    expect(await retirerLaPropositionDeMigration(db, boite.id)).toMatchObject({
      retiree: false,
    });
    const { deja } = await proposeGmailMigration(db, boite.id);
    expect(deja).toBe(false);
    expect(await listPendingGmailMigrations(db)).toEqual([boite.id, autre.id]);
  });

  it("une proposition écartée avant que ce soit interdit se retire aussi", async () => {
    const { db } = await compte("retrait-ecartee@test.local");
    const boite = await boiteDeLAgregateur(
      db,
      "contact@ecartee.test",
      "acc_r3",
    );
    const { question } = await proposeGmailMigration(db, boite.id);
    await prisma.relvoQuestion.update({
      where: { id: question.id },
      data: { status: "dismissed" },
    });
    const questions = () =>
      prisma.relvoQuestion.count({
        where: { originStep: etapeDeMigration(boite.id) },
      });
    expect(await questions()).toBe(1);
    await retirerLaPropositionDeMigration(db, boite.id);
    expect(await questions()).toBe(0);
  });
});

describe("retirer la boîte", () => {
  it("emporte la question qui attendait qu'elle soit reliée avec Google — plus rien ne la fermerait", async () => {
    const { db } = await compte("migration-retrait-de-boite@test.fr");
    const boite = await boiteDeLAgregateur(
      db,
      "retiree@exemple.fr",
      "acc-retire",
    );
    await proposeGmailMigration(db, boite.id);
    expect(await listOpenQuestions(db)).toHaveLength(1);
    await deleteChannel(db, boite.id);
    expect(await listOpenQuestions(db)).toEqual([]);
    expect(await listPendingGmailMigrations(db)).toEqual([]);
  });
});

describe("migrateChannelToGmail", () => {
  it("bascule le canal en gardant son identité, ferme la question, rend l'ancien compte, journalise", async () => {
    const { db } = await compte("migration-bascule@test.fr");
    const boite = await boiteDeLAgregateur(db, "Pro@Exemple.fr", "acc_2");
    const { question } = await proposeGmailMigration(db, boite.id);

    const r = await migrateChannelToGmail(db, boite.id, {
      externalAccountId: "pro@exemple.fr",
      connectionData: JETONS,
    });
    expect(r).toEqual({
      channelId: boite.id,
      adresse: "pro@exemple.fr",
      ancienCompte: "acc_2",
    });

    const apres = await db.channel.findFirstOrThrow({
      where: { id: boite.id },
      include: { config: true },
    });
    expect(apres.id).toBe(boite.id);
    expect(apres.identifier).toBe("pro@exemple.fr");
    expect(apres.config?.provider).toBe("gmail");
    expect(apres.config?.externalAccountId).toBe("pro@exemple.fr");
    expect(apres.config?.status).toBe("connected");
    const donnees = apres.config?.connectionData as Record<string, unknown>;
    expect(donnees.jetons).toEqual(JETONS.jetons);
    expect(donnees.migreDe).toMatchObject({
      fournisseur: "unipile",
      compte: "acc_2",
    });
    expect(estUneBoiteMigree(donnees)).toBe(true);
    expect(estUneBoiteMigree(JETONS)).toBe(false);
    expect(estUneBoiteMigree(null)).toBe(false);

    const q = await db.relvoQuestion.findFirstOrThrow({
      where: { id: question.id },
    });
    expect(q.status).toBe("answered");
    expect(q.answer).toContain("pro@exemple.fr");
    expect(await listPendingGmailMigrations(db)).toEqual([]);

    const events = await db.eventLog.findMany({
      where: {
        entityId: boite.id,
        eventType: EVENT_TYPES.channelConfigUpdated,
      },
      orderBy: { createdAt: "desc" },
    });
    expect(events[0]?.title).toContain("passée au relais Gmail");
    expect(events[0]?.metadata).toMatchObject({
      migration: { de: "unipile", vers: "gmail", compte: "acc_2" },
    });
  });

  it("refuse une autre adresse que celle du canal, et une adresse déjà reliée", async () => {
    const { db } = await compte("migration-conflit@test.fr");
    const boite = await boiteDeLAgregateur(db, "pro@exemple.fr", "acc_3");
    await expect(
      migrateChannelToGmail(db, boite.id, {
        externalAccountId: "autre@exemple.fr",
        connectionData: JETONS,
      }),
    ).rejects.toSatisfy((e) => isDomainError(e) && e.code === "CONFLICT");

    // La même adresse déjà reliée au relais sur un autre canal.
    const deja = await createChannel(db, {
      name: "pro@exemple.fr",
      type: "email",
      identifier: "pro@exemple.fr",
    });
    await upsertChannelConfig(db, deja.id, {
      provider: "gmail",
      status: "connected",
    });
    await prisma.channelConfig.updateMany({
      where: { channelId: deja.id },
      data: { externalAccountId: "pro@exemple.fr" },
    });
    await expect(
      migrateChannelToGmail(db, boite.id, {
        externalAccountId: "pro@exemple.fr",
        connectionData: JETONS,
      }),
    ).rejects.toSatisfy((e) => isDomainError(e) && e.code === "CONFLICT");

    // Rien n'a bougé.
    const intacte = await db.channelConfig.findFirstOrThrow({
      where: { channelId: boite.id },
    });
    expect(intacte.provider).toBe("unipile");
    expect(intacte.externalAccountId).toBe("acc_3");
  });
});
