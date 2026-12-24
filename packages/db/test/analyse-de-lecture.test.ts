import { describe, expect, it } from "vitest";
import {
  ANALYSE_DE_LECTURE,
  appliquerLaProposition,
  createActivity,
  createChannel,
  createFolderInActivity,
  createSubject,
  finishCatchup,
  garderLAnalyse,
  matiereDeLAnalyse,
  prisma,
  propositionsDeLecture,
  recordCatchupProgress,
  requestChannelCatchup,
  setChannelActivities,
  tenantDb,
  updateSubject,
} from "../src/index";

// CE QUE RELVO A COMPRIS DE L'ACTIVITÉ EN LISANT (M46.5) : à la fin d'une
// lecture, il propose de l'ajuster — des dossiers à ajouter ou à retirer, des
// mots à ajouter ou à retirer à son métier. Le modèle propose, l'état du
// compte dispose ; ce qu'on montre se relit du compte ; rien ne se fait sans
// le dirigeant.

async function decor(email: string, autresActivites = 0) {
  const account = await prisma.account.create({
    data: { email, firstName: "Nora", lastName: "Lumen" },
  });
  const db = tenantDb(account.id);
  const comptoir = await createActivity(db, {
    name: "Le Comptoir des Arènes",
    color: "teal",
    metier: "Restauration, Coaching",
  });
  const boite = await createChannel(db, {
    name: "contact@",
    type: "email",
    identifier: `contact@${email.split("@")[0]}.test`,
  });
  const servies = [comptoir.id];
  for (let i = 0; i < autresActivites; i++) {
    const autre = await createActivity(db, {
      name: `Autre ${i}`,
      color: "pink",
    });
    servies.push(autre.id);
  }
  await setChannelActivities(db, { channelId: boite.id, activityIds: servies });
  const fournisseurs = await createFolderInActivity(db, {
    activityId: comptoir.id,
    name: "Fournisseurs",
  });
  const equipe = await createFolderInActivity(db, {
    activityId: comptoir.id,
    name: "Équipe",
  });
  const lecture = await requestChannelCatchup(db, {
    channelId: boite.id,
    since: new Date(Date.now() - 14 * 86_400_000),
  });
  await recordCatchupProgress(db, lecture.id, { messagesImported: 40 });
  return { db, comptoir, boite, fournisseurs, equipe, lecture };
}

const BRUTE = {
  constat: "Vous tenez un restaurant, son équipe et ses fournisseurs.",
  dossiersAAjouter: [
    { nom: "Maintenance", raison: "Plusieurs interventions." },
    // Existe déjà : ne se garde pas.
    { nom: "fournisseurs", raison: "…" },
    { nom: "maintenance", raison: "en double" },
  ],
  dossiersARetirer: [
    { nom: "equipe", raison: "Rien n'y entre." },
    // Porte un sujet : ne se retire pas.
    { nom: "Fournisseurs", raison: "…" },
    // N'existe pas.
    { nom: "Inconnu", raison: "…" },
  ],
  motsAAjouter: [
    { nom: "Traiteur, événements", raison: "Vos devis en parlent." },
    // Déjà là.
    { nom: "restauration", raison: "…" },
  ],
  motsARetirer: [
    { nom: "coaching", raison: "Rien ne le confirme." },
    // Jamais là.
    { nom: "Bâtiment", raison: "…" },
  ],
};

describe("la matière d'une analyse", () => {
  it("dit l'activité telle qu'elle est et ce que la lecture a ouvert", async () => {
    const c = await decor("analyse-m1@test.fr");
    await createSubject(c.db, {
      title: "Hausse du poulet",
      folderId: c.fournisseurs.id,
    });
    const m = (await matiereDeLAnalyse(c.db, c.lecture.id))!;
    expect(m.activite).toEqual({
      id: c.comptoir.id,
      nom: "Le Comptoir des Arènes",
      mots: ["Restauration", "Coaching"],
      dossiers: [
        { nom: "Fournisseurs", sujets: 1 },
        { nom: "Équipe", sujets: 0 },
      ],
    });
    expect(m.messages).toBe(40);
    expect(m.sujets).toEqual([
      {
        id: expect.any(String),
        titre: "Hausse du poulet",
        resume: null,
        dossier: "Fournisseurs",
        dossierPropose: null,
      },
    ]);
  });

  it("rien à analyser : une boîte partagée, ou une lecture trop mince", async () => {
    const partagee = await decor("analyse-m2@test.fr", 1);
    expect(
      await matiereDeLAnalyse(partagee.db, partagee.lecture.id),
    ).toBeNull();
    const mince = await decor("analyse-m3@test.fr");
    await prisma.channelCatchup.update({
      where: { id: mince.lecture.id },
      data: { messagesImported: ANALYSE_DE_LECTURE.messagesMin - 1 },
    });
    expect(await matiereDeLAnalyse(mince.db, mince.lecture.id)).toBeNull();
  });
});

describe("le modèle propose, l'état du compte dispose", () => {
  it("ne garde que ce qui se tient : un dossier qui manque, un dossier vide qui existe, un mot absent, un mot présent", async () => {
    const c = await decor("analyse-g1@test.fr");
    await createSubject(c.db, {
      title: "Hausse du poulet",
      folderId: c.fournisseurs.id,
    });
    const gardee = await garderLAnalyse(
      c.db,
      c.lecture.id,
      c.comptoir.id,
      BRUTE,
    );
    expect(gardee.dossiersAAjouter.map((p) => p.nom)).toEqual(["Maintenance"]);
    // Le nom que le dossier porte vraiment, pas celui que le modèle a recopié.
    expect(gardee.dossiersARetirer.map((p) => p.nom)).toEqual(["Équipe"]);
    // Un mot ne porte pas de virgule : elle sépare les mots du métier.
    expect(gardee.motsAAjouter.map((p) => p.nom)).toEqual([
      "Traiteur événements",
    ]);
    expect(gardee.motsARetirer.map((p) => p.nom)).toEqual(["coaching"]);
  });

  it("rien ne se propose tant que la lecture n'a pas fini ; finie, ce qui a été pris depuis ne se propose plus", async () => {
    const c = await decor("analyse-g2@test.fr");
    await garderLAnalyse(c.db, c.lecture.id, c.comptoir.id, BRUTE);
    expect(
      (await propositionsDeLecture(c.db, c.lecture.id)).propositions,
    ).toEqual([]);
    await finishCatchup(c.db, c.lecture.id, {
      status: "done",
      reason: "courrier-epuise",
    });
    const p = await propositionsDeLecture(c.db, c.lecture.id);
    expect(p.activite).toEqual({
      id: c.comptoir.id,
      nom: "Le Comptoir des Arènes",
      couleur: "teal",
    });
    expect(p.constat).toBe(BRUTE.constat);
    expect(p.propositions.map((x) => [x.genre, x.nom])).toEqual([
      ["dossier-a-ajouter", "Maintenance"],
      // Sans sujet dans « Fournisseurs » ici : les deux sont vides, les deux se proposent.
      ["dossier-a-retirer", "Équipe"],
      ["dossier-a-retirer", "Fournisseurs"],
      ["mot-a-ajouter", "Traiteur événements"],
      ["mot-a-retirer", "coaching"],
    ]);

    // Le dirigeant en prend : chacune se fait par le domaine.
    await appliquerLaProposition(c.db, {
      genre: "dossier-a-ajouter",
      activityId: c.comptoir.id,
      nom: "Maintenance",
    });
    await appliquerLaProposition(c.db, {
      genre: "dossier-a-retirer",
      activityId: c.comptoir.id,
      nom: "Équipe",
    });
    await appliquerLaProposition(c.db, {
      genre: "mot-a-ajouter",
      activityId: c.comptoir.id,
      nom: "Traiteur événements",
    });
    await appliquerLaProposition(c.db, {
      genre: "mot-a-retirer",
      activityId: c.comptoir.id,
      nom: "coaching",
    });
    const dossiers = await c.db.folder.findMany({
      where: { activityId: c.comptoir.id },
      orderBy: { name: "asc" },
      select: { name: true },
    });
    expect(dossiers.map((d) => d.name)).toEqual([
      "Fournisseurs",
      "Maintenance",
    ]);
    const activite = await c.db.activity.findFirstOrThrow({
      where: { id: c.comptoir.id },
    });
    expect(activite.metier).toBe("Restauration, Traiteur événements");

    // Ce qui est pris ne se propose plus — sans qu'on ait retenu ce qui l'a été.
    const apres = await propositionsDeLecture(c.db, c.lecture.id);
    expect(apres.propositions.map((x) => [x.genre, x.nom])).toEqual([
      ["dossier-a-retirer", "Fournisseurs"],
    ]);
  });

  it("un dossier proposé au retrait ne se retire plus dès qu'un sujet y est entré ; le dernier mot retiré, l'activité n'a plus de métier", async () => {
    const c = await decor("analyse-g3@test.fr");
    await garderLAnalyse(c.db, c.lecture.id, c.comptoir.id, BRUTE);
    await finishCatchup(c.db, c.lecture.id, {
      status: "done",
      reason: "courrier-epuise",
    });
    await createSubject(c.db, {
      title: "Planning de la semaine",
      folderId: c.equipe.id,
    });
    await expect(
      appliquerLaProposition(c.db, {
        genre: "dossier-a-retirer",
        activityId: c.comptoir.id,
        nom: "Équipe",
      }),
    ).rejects.toThrow(/porte maintenant des sujets/);
    expect(
      (await propositionsDeLecture(c.db, c.lecture.id)).propositions.some(
        (p) => p.genre === "dossier-a-retirer" && p.nom === "Équipe",
      ),
    ).toBe(false);
    for (const nom of ["Coaching", "Restauration"]) {
      await appliquerLaProposition(c.db, {
        genre: "mot-a-retirer",
        activityId: c.comptoir.id,
        nom,
      });
    }
    expect(
      (await c.db.activity.findFirstOrThrow({ where: { id: c.comptoir.id } }))
        .metier,
    ).toBeNull();
  });

  it("sans analyse, les dossiers que les sujets de la lecture appellent se proposent quand même — avec les sujets qui y entreraient", async () => {
    const c = await decor("analyse-g4@test.fr");
    const s = await createSubject(c.db, {
      title: "Contrat de climatisation",
      activityId: c.comptoir.id,
    });
    await prisma.subject.update({
      where: { id: s.id },
      data: { proposedFolder: "Maintenance" },
    });
    await finishCatchup(c.db, c.lecture.id, {
      status: "done",
      reason: "courrier-epuise",
    });
    const p = await propositionsDeLecture(c.db, c.lecture.id);
    expect(p.constat).toBeNull();
    expect(p.propositions).toEqual([
      {
        genre: "dossier-a-ajouter",
        nom: "Maintenance",
        raison: null,
        sujets: 1,
        activityId: c.comptoir.id,
        lectureId: c.lecture.id,
        icone: expect.toSatisfy((i) => i === null || typeof i === "string"),
      },
    ]);
    // Le prendre y range son sujet.
    await appliquerLaProposition(c.db, {
      genre: "dossier-a-ajouter",
      activityId: c.comptoir.id,
      nom: "Maintenance",
    });
    const range = await c.db.subject.findFirstOrThrow({ where: { id: s.id } });
    expect(range.folderId).not.toBeNull();
  });

  it("un dossier qu'on crée se remplit : les sujets que Relvo a désignés y entrent — sauf celui que le dirigeant a rangé depuis", async () => {
    const c = await decor("analyse-g5@test.fr");
    const sujet = (titre: string, folderId?: string) =>
      createSubject(c.db, {
        title: titre,
        activityId: c.comptoir.id,
        folderId,
      });
    const clim = await sujet("Contrat de climatisation");
    const hotte = await sujet("Dégraissage de la hotte");
    // Rangé par la lecture dans un dossier voisin : le nouveau lui va mieux.
    const friteuse = await sujet("Panne de la friteuse", c.fournisseurs.id);
    const poulet = await sujet("Hausse du poulet", c.fournisseurs.id);
    // Il appelait déjà ce dossier ET Relvo le désigne : il ne compte qu'une fois.
    const four = await sujet("Révision du four");
    await prisma.subject.update({
      where: { id: four.id },
      data: { proposedFolder: "maintenance" },
    });
    const autre = await decor("analyse-g5b@test.fr");
    const ailleurs = await createSubject(autre.db, {
      title: "D'un autre compte",
      activityId: autre.comptoir.id,
    });
    const gardee = await garderLAnalyse(c.db, c.lecture.id, c.comptoir.id, {
      ...BRUTE,
      dossiersAAjouter: [
        {
          nom: "Maintenance",
          raison: "Plusieurs interventions.",
          // Un sujet d'un autre compte ne se garde pas ; un sujet, une fois.
          sujets: [
            clim.id,
            hotte.id,
            friteuse.id,
            four.id,
            ailleurs.id,
            clim.id,
          ],
        },
        // Un sujet n'entre que dans UN dossier : le premier qui le nomme.
        { nom: "Contrats", raison: "…", sujets: [clim.id] },
      ],
    });
    expect(gardee.dossiersAAjouter).toEqual([
      {
        nom: "Maintenance",
        raison: "Plusieurs interventions.",
        sujets: [
          { id: clim.id, dossier: null },
          { id: hotte.id, dossier: null },
          { id: friteuse.id, dossier: c.fournisseurs.id },
          { id: four.id, dossier: null },
        ],
      },
      { nom: "Contrats", raison: "…", sujets: [] },
    ]);
    await finishCatchup(c.db, c.lecture.id, {
      status: "done",
      reason: "courrier-epuise",
    });
    const maintenance = async () =>
      (await propositionsDeLecture(c.db, c.lecture.id)).propositions.find(
        (p) => p.nom.toLowerCase() === "maintenance",
      );
    // Quatre sujets : celui qui l'appelait n'est pas compté deux fois.
    expect(await maintenance()).toMatchObject({
      genre: "dossier-a-ajouter",
      raison: "Plusieurs interventions.",
      sujets: 4,
      lectureId: c.lecture.id,
    });

    // Le dirigeant range lui-même un des sujets désignés : il ne bougera plus.
    await updateSubject(c.db, hotte.id, { folderId: c.equipe.id });
    expect((await maintenance())?.sujets).toBe(3);

    const fait = await appliquerLaProposition(c.db, {
      genre: "dossier-a-ajouter",
      activityId: c.comptoir.id,
      nom: (await maintenance())!.nom,
      lectureId: c.lecture.id,
    });
    expect(fait.ranges).toBe(3);
    const cree = await c.db.folder.findFirstOrThrow({
      where: { activityId: c.comptoir.id, slug: "maintenance" },
    });
    const ou = async (id: string) =>
      (await c.db.subject.findFirstOrThrow({ where: { id } })).folderId;
    expect(await ou(clim.id)).toBe(cree.id);
    expect(await ou(friteuse.id)).toBe(cree.id);
    expect(await ou(four.id)).toBe(cree.id);
    // Ce que le dirigeant a rangé, et ce que Relvo n'a pas désigné, ne bouge pas.
    expect(await ou(hotte.id)).toBe(c.equipe.id);
    expect(await ou(poulet.id)).toBe(c.fournisseurs.id);
    expect(await maintenance()).toBeUndefined();
  });

  it("une analyse gardée avant que Relvo désigne des sujets se relit : son dossier naît vide", async () => {
    const c = await decor("analyse-g6@test.fr");
    await prisma.channelCatchup.update({
      where: { id: c.lecture.id },
      data: {
        analyse: {
          activityId: c.comptoir.id,
          constat: "Vous tenez un restaurant.",
          dossiersAAjouter: [{ nom: "Maintenance", raison: "…" }],
          dossiersARetirer: [],
          motsAAjouter: [],
          motsARetirer: [],
        },
      },
    });
    await finishCatchup(c.db, c.lecture.id, {
      status: "done",
      reason: "courrier-epuise",
    });
    const p = await propositionsDeLecture(c.db, c.lecture.id);
    expect(p.propositions.map((x) => [x.nom, x.sujets])).toEqual([
      ["Maintenance", 0],
    ]);
    const fait = await appliquerLaProposition(c.db, {
      genre: "dossier-a-ajouter",
      activityId: c.comptoir.id,
      nom: "Maintenance",
      lectureId: c.lecture.id,
    });
    expect(fait.ranges).toBe(0);
  });
});
