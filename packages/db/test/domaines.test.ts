import { describe, expect, it } from "vitest";
import {
  answerQuestion,
  createActivity,
  createFolderFromProposal,
  createSubject,
  deleteFolder,
  dismissQuestion,
  dossiersSuggeres,
  ensureFolderProposalQuestions,
  ETAPE_DOMAINE_PROPOSE,
  listFolderProposals,
  listOpenQuestions,
  nomProposeDe,
  prendreLeDossierSuggere,
  prisma,
  tenantDb,
} from "../src/index";

// LES DOMAINES (M17.10, 05 §9.6, 04 §10) : les domaines proposés par le
// courrier se groupent par nom dès deux sujets, se tranchent une fois, se
// créent d'un geste avec leurs sujets rangés, et réapparaissent si le domaine
// est supprimé. Les dossiers types d'un métier, eux, se proposent dans le
// parcours « Créer une activité » (`activity-creation.test.ts`).

async function makeAccount(
  email: string,
  sectors: ("food" | "construction")[] = [],
) {
  // Un compte de l'ANCIEN ARBRE : il attend son passage aux activités (M37).
  const account = await prisma.account.create({
    data: {
      email,
      firstName: "Mam's",
      lastName: "Crousty",
      sectors,
      passagePending: true,
    },
  });
  const general = await prisma.folder.create({
    data: {
      accountId: account.id,
      name: "Général",
      slug: "general",
      isDefault: true,
    },
  });
  return { account, general, db: tenantDb(account.id) };
}

describe("les domaines proposés par le courrier", () => {
  async function sujet(
    db: ReturnType<typeof tenantDb>,
    title: string,
    proposedFolder: string | null,
  ) {
    const s = await createSubject(db, { title });
    await prisma.subject.update({
      where: { id: s.id },
      data: { proposedFolder },
    });
    return s;
  }

  it("se groupent par nom dès deux sujets sans domaine, la casse et les accents confondus, et ne reviennent pas une fois tranchés", async () => {
    const { db, general } = await makeAccount("dom-prop@test.fr", ["food"]);
    const a1 = await sujet(db, "Multirisque", "Assurances");
    const a2 = await sujet(db, "Auto flotte", "assurances");
    await sujet(db, "Seul", "Banque");
    await sujet(db, "Sans", null);
    const props = await listFolderProposals(db);
    expect(props).toEqual([
      {
        name: "Assurances",
        slug: "assurances",
        count: 2,
        subjectIds: [a1.id, a2.id],
        activityId: null,
        activite: null,
      },
    ]);
    // Une question par proposition, idempotente.
    expect(await ensureFolderProposalQuestions(db)).toBe(1);
    expect(await ensureFolderProposalQuestions(db)).toBe(0);
    const [q] = await listOpenQuestions(db);
    expect(q?.originStep).toBe(`${ETAPE_DOMAINE_PROPOSE}/assurances`);
    expect(q?.text).toBe(
      "Plusieurs sujets parlent de « Assurances » (2). J'en fais un dossier et je les y range ?",
    );
    expect(nomProposeDe(q!.text)).toBe("Assurances");
    // « Non, pas celui-là » : notée, jamais reproposée.
    expect(
      (
        await answerQuestion(db, q!.id, {
          key: "non",
          answer: "Non, pas celui-là",
        })
      ).outcome,
    ).toEqual({ kind: "noted" });
    expect(await listFolderProposals(db)).toEqual([]);
    expect(await ensureFolderProposalQuestions(db)).toBe(0);
    // Une troisième sujet « Banque » : la proposition naît ; écartée, pareil.
    await sujet(db, "Prêt", "Banque");
    await ensureFolderProposalQuestions(db);
    const [qb] = await listOpenQuestions(db);
    await dismissQuestion(db, qb!.id);
    expect(await listFolderProposals(db)).toEqual([]);
  });

  it("« Oui, créez-le » crée le domaine et y range les sujets ; supprimer le domaine fait réapparaître la proposition", async () => {
    const { db, general } = await makeAccount("dom-oui@test.fr", ["food"]);
    const a1 = await sujet(db, "Multirisque", "Assurances");
    const a2 = await sujet(db, "Auto flotte", "Assurances");
    await ensureFolderProposalQuestions(db);
    const [q] = await listOpenQuestions(db);
    const { outcome } = await answerQuestion(
      db,
      q!.id,
      { key: "oui", answer: "Oui, créez-le" },
      { source: "chat" },
    );
    expect(outcome).toEqual({
      kind: "folder-created",
      name: "Assurances",
      reclassees: 2,
    });
    const folder = await db.folder.findFirstOrThrow({
      where: { slug: "assurances" },
    });
    const sujets = await db.subject.findMany({
      where: { id: { in: [a1.id, a2.id] } },
    });
    expect(sujets.every((s) => s.folderId === folder.id)).toBe(true);
    // La proposition reste sur le sujet ; rangée, elle ne compte plus.
    expect(sujets.every((s) => s.proposedFolder === "Assurances")).toBe(true);
    expect(await listFolderProposals(db)).toEqual([]);
    // Supprimer le domaine : les sujets reperdent leur domaine, la
    // proposition redevient visible — mais la question, répondue, ne revient
    // pas : « jamais reproposé » vaut pour le geste, pas pour la Mémoire.
    await deleteFolder(db, folder.id);
    const apres = await db.subject.findMany({
      where: { id: { in: [a1.id, a2.id] } },
    });
    expect(apres.every((s) => s.folderId === null)).toBe(true);
    // Reprendre un domaine qui existe déjà : pas de doublon, sujets rangés.
    await db.folder.create({
      data: { name: "Assurances", slug: "assurances", parentId: general.id },
    });
    const r = await createFolderFromProposal(db, { name: "assurances" });
    expect(r.reclassees).toBe(2);
    expect(await db.folder.count({ where: { slug: "assurances" } })).toBe(1);
  });
});

describe("un dossier proposé appartient à une activité (M36)", () => {
  /** Un compte né avec les activités, ou passé : il n'attend rien. */
  async function compte(email: string) {
    const account = await prisma.account.create({
      data: { email, firstName: "Mam's", lastName: "Crousty" },
    });
    await prisma.folder.create({
      data: {
        accountId: account.id,
        name: "Général",
        slug: "general",
        isDefault: true,
      },
    });
    return tenantDb(account.id);
  }
  async function sujet(
    db: ReturnType<typeof tenantDb>,
    title: string,
    proposedFolder: string,
    activityId: string | null,
  ) {
    const s = await createSubject(db, { title, activityId });
    await prisma.subject.update({
      where: { id: s.id },
      data: { proposedFolder },
    });
    return s;
  }

  it("se propose par activité, nomme la sienne, et « Oui » crée le dossier dedans avec ses sujets", async () => {
    const db = await compte("dom-activite@test.fr");
    const atelier = await createActivity(db, {
      name: "Atelier",
      color: "blue",
    });
    const perso = await createActivity(db, {
      name: "Personnel",
      color: "teal",
    });
    const a1 = await sujet(db, "Multirisque", "Assurances", atelier.id);
    const a2 = await sujet(db, "Auto flotte", "assurances", atelier.id);
    // Un seul sujet dans l'autre activité : pas de quoi proposer là-bas.
    const p1 = await sujet(db, "Habitation", "Assurances", perso.id);

    const props = await listFolderProposals(db);
    expect(props).toEqual([
      {
        name: "Assurances",
        slug: "assurances",
        count: 2,
        subjectIds: [a1.id, a2.id],
        activityId: atelier.id,
        activite: "Atelier",
      },
    ]);
    expect(await ensureFolderProposalQuestions(db)).toBe(1);
    expect(await ensureFolderProposalQuestions(db)).toBe(0);
    const [q] = await listOpenQuestions(db);
    expect(q?.originStep).toBe(
      `${ETAPE_DOMAINE_PROPOSE}/${atelier.id}/assurances`,
    );
    expect(q?.text).toBe(
      "Plusieurs sujets parlent de « Assurances » (2), dans Atelier. J'en fais un dossier et je les y range ?",
    );
    const { outcome } = await answerQuestion(db, q!.id, {
      key: "oui",
      answer: "Oui, créez-le",
    });
    expect(outcome).toEqual({
      kind: "folder-created",
      name: "Assurances",
      reclassees: 2,
    });
    const dossiers = await db.folder.findMany({
      where: { slug: "assurances" },
    });
    expect(dossiers.map((d) => d.activityId)).toEqual([atelier.id]);
    const ranges = await db.subject.findMany({
      where: { id: { in: [a1.id, a2.id] } },
    });
    expect(ranges.every((s) => s.folderId === dossiers[0]!.id)).toBe(true);
    // Le sujet de l'autre activité n'a pas bougé.
    const autre = await db.subject.findFirstOrThrow({ where: { id: p1.id } });
    expect(autre.folderId).toBeNull();
    expect(autre.activityId).toBe(perso.id);
  });

  it("un sujet sans activité ne porte pas de proposition ; avec une seule activité, la question ne la nomme pas", async () => {
    const db = await compte("dom-une-activite@test.fr");
    await sujet(db, "Sans activité 1", "Banque", null);
    await sujet(db, "Sans activité 2", "Banque", null);
    // Un compte neuf, avant sa première activité : rien ne se propose — le
    // dossier n'aurait nulle part où naître.
    expect(await listFolderProposals(db)).toEqual([]);
    expect(await ensureFolderProposalQuestions(db)).toBe(0);
    // La première activité adopte ses sujets : leur proposition devient la sienne.
    await createActivity(db, { name: "Atelier", color: "blue" });
    expect(await ensureFolderProposalQuestions(db)).toBe(1);
    const [q] = await listOpenQuestions(db);
    expect(q?.text).toBe(
      "Plusieurs sujets parlent de « Banque » (2). J'en fais un dossier et je les y range ?",
    );
  });

  it("une question posée dans l'ancien arbre se répond après le passage : le dossier naît dans chaque activité de ses sujets, et n'est pas redemandé", async () => {
    const db = await compte("dom-passe@test.fr");
    const atelier = await createActivity(db, {
      name: "Atelier",
      color: "blue",
    });
    const perso = await createActivity(db, {
      name: "Personnel",
      color: "teal",
    });
    const a1 = await sujet(db, "Multirisque", "Assurances", atelier.id);
    const a2 = await sujet(db, "Auto flotte", "Assurances", atelier.id);
    const p1 = await sujet(db, "Habitation", "Assurances", perso.id);
    // La question d'avant : son étape ne nomme pas d'activité.
    const avant = await prisma.relvoQuestion.create({
      data: {
        accountId: atelier.accountId,
        scope: "account",
        text: "Plusieurs sujets parlent de « Assurances » (3). J'en fais un dossier et je les y range ?",
        proposedAnswers: [{ key: "oui", label: "Oui, créez-le" }],
        originStep: `${ETAPE_DOMAINE_PROPOSE}/assurances`,
      },
    });
    // Tant qu'elle est ouverte, rien d'autre ne se demande pour ce nom.
    expect(await listFolderProposals(db)).toEqual([]);
    expect(await ensureFolderProposalQuestions(db)).toBe(0);
    const { outcome } = await answerQuestion(db, avant.id, {
      key: "oui",
      answer: "Oui, créez-le",
    });
    expect(outcome).toEqual({
      kind: "folder-created",
      name: "Assurances",
      reclassees: 3,
    });
    const dossiers = await db.folder.findMany({
      where: { slug: "assurances" },
    });
    expect(dossiers.map((d) => d.activityId).sort()).toEqual(
      [atelier.id, perso.id].sort(),
    );
    const sujets = await db.subject.findMany({
      where: { id: { in: [a1.id, a2.id, p1.id] } },
      select: { activityId: true, folder: { select: { activityId: true } } },
    });
    expect(sujets.every((s) => s.folder?.activityId === s.activityId)).toBe(
      true,
    );
    // Aucun dossier hors d'une activité, à part « Général ».
    expect(
      await db.folder.count({ where: { activityId: null, isDefault: false } }),
    ).toBe(0);
    expect(await ensureFolderProposalQuestions(db)).toBe(0);
  });
});

// LES DOSSIERS QU'UNE LECTURE SUGGÈRE (M46.5) : à la fin de la première
// lecture d'une boîte, ce que ses sujets proposent complète les dossiers que
// le dirigeant a posés — un seul sujet suffit, et prendre un dossier range.
describe("les dossiers qu'une lecture suggère", () => {
  async function compte(email: string) {
    const account = await prisma.account.create({
      data: { email, firstName: "Nora", lastName: "Lumen" },
    });
    const db = tenantDb(account.id);
    const atelier = await createActivity(db, {
      name: "Atelier Lumen",
      color: "forest",
    });
    return { db, atelier };
  }
  async function sujet(
    db: ReturnType<typeof tenantDb>,
    activityId: string,
    title: string,
    proposedFolder: string | null,
  ) {
    const s = await createSubject(db, { title, activityId });
    await prisma.subject.update({
      where: { id: s.id },
      data: { proposedFolder },
    });
    return s;
  }

  it("un seul sujet suffit ; les plus portés d'abord ; rien de ce qui précède la lecture, ni de ce qui est tranché", async () => {
    const { db, atelier } = await compte("suggere@test.fr");
    await sujet(db, atelier.id, "Avant la lecture", "Archives");
    const requestedAt = new Date();
    await sujet(db, atelier.id, "Contrôle URSSAF", "Contrôles");
    await sujet(db, atelier.id, "LOA Tesla", "Véhicules");
    await sujet(db, atelier.id, "Assurance flotte", "véhicules");
    await sujet(db, atelier.id, "Sans proposition", null);
    // Une question ne naît toujours qu'à partir de deux sujets.
    expect((await listFolderProposals(db)).map((p) => p.slug)).toEqual([
      "vehicules",
    ]);
    const suggeres = await dossiersSuggeres(db, { requestedAt });
    expect(suggeres).toEqual([
      {
        name: "Véhicules",
        slug: "vehicules",
        count: 2,
        activityId: atelier.id,
        activite: "Atelier Lumen",
        couleur: "forest",
        icone: expect.toSatisfy((i) => i === null || typeof i === "string"),
      },
      {
        name: "Contrôles",
        slug: "controles",
        count: 1,
        activityId: atelier.id,
        activite: "Atelier Lumen",
        couleur: "forest",
        icone: expect.toSatisfy((i) => i === null || typeof i === "string"),
      },
    ]);
    // « Non, pas celui-là » dans l'échange : il ne se suggère plus non plus.
    await ensureFolderProposalQuestions(db);
    const [q] = await listOpenQuestions(db);
    await answerQuestion(db, q!.id, {
      key: "non",
      answer: "Non, pas celui-là",
    });
    expect(
      (await dossiersSuggeres(db, { requestedAt })).map((d) => d.slug),
    ).toEqual(["controles"]);
  });

  it("pris, le dossier naît dans son activité et ses sujets y entrent ; la question qui le demandait se ferme", async () => {
    const { db, atelier } = await compte("suggere-pris@test.fr");
    const requestedAt = new Date();
    const seul = await sujet(db, atelier.id, "Contrôle URSSAF", "Contrôles");
    const a = await sujet(db, atelier.id, "LOA Tesla", "Véhicules");
    const b = await sujet(db, atelier.id, "Assurance flotte", "Véhicules");
    await ensureFolderProposalQuestions(db);
    expect(await listOpenQuestions(db)).toHaveLength(1);

    // Porté par un seul sujet : aucune question, le dossier se crée quand même.
    expect(
      await prendreLeDossierSuggere(db, {
        name: "Contrôles",
        activityId: atelier.id,
      }),
    ).toEqual({ name: "Contrôles", reclassees: 1 });
    const controles = await db.folder.findFirstOrThrow({
      where: { slug: "controles" },
    });
    expect(controles.activityId).toBe(atelier.id);
    expect(
      (await db.subject.findFirstOrThrow({ where: { id: seul.id } })).folderId,
    ).toBe(controles.id);

    // Porté par deux : c'est répondre « oui » à la question, qui se ferme.
    expect(
      await prendreLeDossierSuggere(db, {
        name: "Véhicules",
        activityId: atelier.id,
      }),
    ).toEqual({ name: "Véhicules", reclassees: 2 });
    expect(await listOpenQuestions(db)).toHaveLength(0);
    const vehicules = await db.folder.findFirstOrThrow({
      where: { slug: "vehicules" },
    });
    const ranges = await db.subject.findMany({
      where: { id: { in: [a.id, b.id] } },
    });
    expect(ranges.every((s) => s.folderId === vehicules.id)).toBe(true);
    expect(await dossiersSuggeres(db, { requestedAt })).toEqual([]);
  });
});
