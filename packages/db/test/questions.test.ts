import { describe, expect, it } from "vitest";
import {
  answerQuestion,
  askQuestion,
  createActivity,
  countOpenQuestions,
  createSubject,
  listerInstructionsPartout,
  dismissQuestion,
  ensureFolderProposalQuestions,
  ETAPES,
  EVENT_TYPES,
  listOpenQuestions,
  prisma,
  tenantDb,
  titreInstruction,
} from "../src/index";

// Les QUESTIONS DE RELVO (M18.9, 05 §11.12) : une cible par portée — tenue par
// la base —, les réponses proposées, la réponse qui applique sa destination par
// le domaine (une instruction), l'écart qui ne repose jamais, et ce qui reste
// du script de la prise en main — la boîte —, idempotent et jamais bloquant.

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

describe("poser une question", () => {
  it("une cible par portée, le compte sans cible ; la base refuse le reste", async () => {
    const { db } = await makeAccount("q-cible@test.fr");
    const sujet = await createSubject(db, { title: "Franchise Narbonne" });
    const q = await askQuestion(db, {
      scope: "subject",
      subjectId: sujet.id,
      text: "Narbonne est-il une franchise ?",
      proposedAnswers: [
        { key: "oui", label: "Oui" },
        { key: "non", label: "Non" },
      ],
    });
    expect(q.status).toBe("open");
    const compte = await askQuestion(db, {
      scope: "account",
      text: "Votre métier ?",
    });
    expect(compte.scope).toBe("account");
    await expect(
      askQuestion(db, { scope: "account", subjectId: sujet.id, text: "x" }),
    ).rejects.toThrow();
    await expect(
      askQuestion(db, { scope: "contact", text: "x" }),
    ).rejects.toThrow();
    // La contrainte en base, pas seulement le schéma.
    await expect(
      prisma.relvoQuestion.create({
        data: {
          accountId: q.accountId,
          scope: "account",
          subjectId: sujet.id,
          text: "hors portée",
        },
      }),
    ).rejects.toThrow();

    const ouvertes = await listOpenQuestions(db);
    expect(ouvertes.map((o) => o.text)).toEqual([
      "Narbonne est-il une franchise ?",
      "Votre métier ?",
    ]);
    expect(ouvertes[0]!.about).toEqual({
      kind: "subject",
      label: "Franchise Narbonne",
    });
    expect(ouvertes[0]!.proposedAnswers.map((p) => p.key)).toEqual([
      "oui",
      "non",
    ]);
    expect(await countOpenQuestions(db)).toBe(2);
  });
});

describe("répondre, écarter", () => {
  it("une réponse proposée ferme la question, avec sa provenance, et ne se donne pas deux fois", async () => {
    const { db } = await makeAccount("q-fermee@test.fr");
    const q = await askQuestion(db, {
      scope: "account",
      text: "Je garde ce réglage ?",
      proposedAnswers: [
        { key: "oui", label: "Oui" },
        { key: "non", label: "Non" },
      ],
    });
    const { outcome } = await answerQuestion(
      db,
      q.id,
      { key: "oui", answer: "Oui" },
      { source: "chat" },
    );
    // Une réponse fermée hors script : notée, rien de plus.
    expect(outcome).toEqual({ kind: "noted" });
    const rep = await prisma.relvoQuestion.findUniqueOrThrow({
      where: { id: q.id },
    });
    expect(rep.status).toBe("answered");
    expect(rep.answer).toBe("Oui");
    const events = await db.eventLog.findMany({
      select: { eventType: true, metadata: true },
    });
    expect(
      events.find((e) => e.eventType === EVENT_TYPES.questionAnswered)
        ?.metadata,
    ).toMatchObject({ source: "chat", outcome: "noted" });
    await expect(
      answerQuestion(db, q.id, { answer: "Encore" }),
    ).rejects.toThrow();
  });

  it("une réponse libre devient une instruction du domaine de la portée, sinon de « Général »", async () => {
    const { general, db } = await makeAccount("q-instruction@test.fr");
    const q = await askQuestion(db, {
      scope: "account",
      text: "Y a-t-il une règle que je dois toujours suivre ? Par exemple « … ».",
      originStep: ETAPES.premiereInstruction,
    });
    const { outcome } = await answerQuestion(db, q.id, {
      key: "autre",
      answer: "Les devis au-dessus de 5 000 € passent par moi.",
    });
    expect(outcome.kind).toBe("instruction");
    const notes = await db.knowledgeDocument.findMany({
      where: { folderId: general.id },
    });
    expect(notes).toHaveLength(1);
    expect(notes[0]!.name).toBe(
      "Y a-t-il une règle que je dois toujours suivre",
    );
    expect(notes[0]!.content).toBe(
      "Les devis au-dessus de 5 000 € passent par moi.",
    );
    expect(titreInstruction("Narbonne est-il une franchise ?")).toBe(
      "Narbonne est-il une franchise",
    );
  });

  it("sans « Général » — le compte est passé aux activités —, elle vaut partout ; née d'un sujet, elle est celle de son activité (M43.7)", async () => {
    const account = await prisma.account.create({
      data: { email: "q-partout@test.fr", firstName: "Mam's", lastName: "C" },
    });
    const db = tenantDb(account.id);
    const comptoir = await createActivity(db, {
      name: "Le Comptoir",
      color: "teal",
    });
    const sujet = await createSubject(db, {
      title: "Livraison de la farine",
      activityId: comptoir.id,
    });

    const duCompte = await askQuestion(db, {
      scope: "account",
      text: "Y a-t-il une règle que je dois toujours suivre ?",
      originStep: ETAPES.premiereInstruction,
    });
    const r1 = await answerQuestion(db, duCompte.id, {
      key: "autre",
      answer: "Les devis au-dessus de 5 000 € passent par moi.",
    });
    expect(r1.outcome).toMatchObject({
      kind: "instruction",
      portee: "partout",
    });

    const duSujet = await askQuestion(db, {
      scope: "subject",
      subjectId: sujet.id,
      text: "Qui livre la farine ?",
    });
    const r2 = await answerQuestion(db, duSujet.id, {
      key: "autre",
      answer: "Toujours le moulin de Sauve.",
    });
    expect(r2.outcome).toMatchObject({
      kind: "instruction",
      folderName: "Le Comptoir",
      portee: "activite",
    });

    expect((await listerInstructionsPartout(db)).map((n) => n.content)).toEqual(
      ["Les devis au-dessus de 5 000 € passent par moi."],
    );
    expect(
      (
        await db.knowledgeDocument.findMany({
          where: { activityId: comptoir.id },
        })
      ).map((n) => n.content),
    ).toEqual(["Toujours le moulin de Sauve."]);
  });

  it("écarter ferme sans rien appliquer, et ne se repose pas", async () => {
    const { db } = await makeAccount("q-ecart@test.fr");
    const q = await askQuestion(db, {
      scope: "account",
      text: "Votre métier ?",
      originStep: ETAPES.secteurs,
    });
    await dismissQuestion(db, q.id, { source: "chat" });
    expect(await countOpenQuestions(db)).toBe(0);
    const encore = await askQuestion(db, {
      scope: "account",
      text: "Votre métier ?",
      originStep: ETAPES.secteurs,
    });
    // Pas de doublon d'une question OUVERTE : ici l'ancienne est écartée, donc
    // une nouvelle se pose — c'est `ensureOnboardingQuestions` qui, lui, ne
    // repose jamais une étape passée.
    expect(encore.id).not.toBe(q.id);
  });
});

describe("la prise en main n'est plus un script (M46.4, M46.5)", () => {
  it("ne pose plus aucune étape : les parcours demandent le métier, les dossiers et la boîte ; il ne reste que les dossiers que le courrier propose", async () => {
    const { db } = await makeAccount("q-script@test.fr");
    // Un compte neuf, sans boîte ni activité : Relvo n'a rien à demander.
    expect(await ensureFolderProposalQuestions(db)).toBe(0);
    expect(await listOpenQuestions(db)).toEqual([]);
    expect(await countOpenQuestions(db)).toBe(0);
  });

  it("une étape d'avant, encore répondue dans l'historique, se relit telle qu'elle a été posée", async () => {
    const { db } = await makeAccount("q-script-avant@test.fr");
    // Les étapes gardent leur nom : c'est par lui que l'historique les range.
    expect(ETAPES.premiereBoite).toBe("prise-en-main/premiere-boite");
    expect(ETAPES.autreBoite).toBe("prise-en-main/autre-boite");
    const q = await askQuestion(db, {
      scope: "account",
      text: "Une autre boîte à me confier ?",
      proposedAnswers: [{ key: "non", label: "Non, c'est tout" }],
      originStep: ETAPES.autreBoite,
    });
    const [ouverte] = await listOpenQuestions(db);
    // Plus de lecture « vivante » : le texte et les réponses sont ceux enregistrés.
    expect(ouverte!.text).toBe("Une autre boîte à me confier ?");
    expect(ouverte!.proposedAnswers.map((p) => p.key)).toEqual(["non"]);
    // Elle se répond comme toute question : notée, sans rien toucher du compte.
    const { outcome } = await answerQuestion(db, q.id, {
      key: "non",
      answer: "Non, c'est tout",
    });
    expect(outcome.kind).toBe("noted");
  });
});
