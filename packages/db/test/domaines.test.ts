import { describe, expect, it } from "vitest";
import {
  answerQuestion,
  createFolderFromProposal,
  createSubject,
  deleteFolder,
  dismissQuestion,
  ensureFolderProposalQuestions,
  ETAPE_DOMAINE_PROPOSE,
  listFolderProposals,
  listOpenQuestions,
  nomProposeDe,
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
  const account = await prisma.account.create({
    data: { email, firstName: "Mam's", lastName: "Crousty", sectors },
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
