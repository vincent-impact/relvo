import { describe, expect, it } from "vitest";
import {
  compteEstAPasser,
  comptesAPasser,
  createActivity,
  createChannel,
  createContact,
  createFolder,
  createNote,
  createSubject,
  createTask,
  dernierInstantane,
  lireMatiereDeLaCarte,
  listerInstructionsPartout,
  migrerLeCompte,
  passageDuCompte,
  prisma,
  simulerLeRangement,
  tenantDb,
} from "../src/index";

// LE PASSAGE D'UN COMPTE AUX ACTIVITÉS (M37.3, M37.5, M37.6) — la simulation
// n'écrit rien, le passage applique le même plan d'un seul tenant, et ce qui
// reste à passer se relève.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: {
      email,
      firstName: "Mam's",
      lastName: "Diallo",
      activatedAt: new Date(),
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
  const db = tenantDb(account.id);
  const epinay = await createFolder(db, { name: "Épinay", color: "red" });
  const rh = await createFolder(db, { name: "RH", parentId: epinay.id });
  const recrutement = await createFolder(db, {
    name: "Recrutement",
    parentId: rh.id,
  });
  const coaching = await createFolder(db, { name: "Coaching", color: "blue" });
  const partout = await createNote(db, {
    folderId: general.id,
    name: "Urgences",
    content: "Le froid presse toujours.",
  });
  const conges = await createNote(db, {
    folderId: recrutement.id,
    name: "Congés",
    content: "Toute demande de congé passe par moi.",
  });
  const boite = await createChannel(db, {
    name: "epinay@",
    type: "email",
    identifier: "epinay@tastycrousty.test",
  });
  const karim = await createContact(db, {
    firstName: "Karim",
    lastName: "Benali",
    email: "karim@sauces.test",
    defaultFolderId: recrutement.id,
  });
  const sujet = (
    title: string,
    folderId: string | null,
    plus: { contactIds?: string[]; sansBoite?: boolean } = {},
  ) =>
    createSubject(db, {
      title,
      folderId,
      sourceChannelId: plus.sansBoite ? null : boite.id,
      contactIds: plus.contactIds ?? [],
    });
  const sujets = {
    direct: await sujet("Bail d'Épinay", epinay.id),
    rh: await sujet("Planning de mars", rh.id),
    profond: await sujet("Embauche d'un commis", recrutement.id),
    coaching: await sujet("Séance de janvier", coaching.id, {
      sansBoite: true,
    }),
    sansDossier: await sujet("Palette bloquée", null),
  };
  const tacheDuSujet = await createTask(db, {
    title: "Signer le contrat",
    subjectId: sujets.profond.id,
  });
  const tacheSeule = await createTask(db, { title: "Rappeler le notaire" });
  return {
    account,
    db,
    general,
    epinay,
    rh,
    recrutement,
    coaching,
    partout,
    conges,
    boite,
    karim,
    sujets,
    tacheDuSujet,
    tacheSeule,
  };
}

const etat = async (accountId: string) => ({
  activites: await prisma.activity.count({ where: { accountId } }),
  dossiers: await prisma.folder.count({ where: { accountId } }),
  instantanes: await prisma.organisationSnapshot.count({
    where: { accountId },
  }),
  evenements: await prisma.eventLog.count({ where: { accountId } }),
});

describe("simulerLeRangement", () => {
  it("rend le relevé du rangement et n'écrit rien", async () => {
    const c = await decor("passage-a1@relvo.test");
    const avant = await etat(c.account.id);

    const { releve } = await simulerLeRangement(c.db);

    expect(releve.activites.map((a) => [a.nom, a.couleur, a.sujets])).toEqual([
      // Le sujet sans dossier suit sa boîte, qui ne sert qu'Épinay.
      ["Épinay", "pink", 4],
      ["Coaching", "blue", 1],
    ]);
    expect(releve.activites[0]).toMatchObject({
      dossiers: ["RH"],
      instructions: 1,
      boites: ["epinay@tastycrousty.test"],
      contacts: 1,
    });
    expect(releve.dossiers).toEqual({ gardes: 1, crees: 0, remontes: 1 });
    expect(releve.instructionsPartout).toBe(1);
    expect(await etat(c.account.id)).toEqual(avant);
    expect(await compteEstAPasser(c.db)).toBe(true);
  });
});

describe("migrerLeCompte", () => {
  it("range tout le compte d'un seul tenant : activités, dossiers, sujets, tâches, instructions, boîtes, contacts", async () => {
    const c = await decor("passage-b1@relvo.test");

    const bilan = await migrerLeCompte(c.db);

    expect(bilan.dejaPasse).toBe(false);
    const activites = await c.db.activity.findMany({
      orderBy: { position: "asc" },
    });
    expect(activites.map((a) => [a.name, a.color, a.position])).toEqual([
      ["Épinay", "pink", 0],
      ["Coaching", "blue", 1],
    ]);
    const [epinay, coaching] = activites as [
      (typeof activites)[number],
      (typeof activites)[number],
    ];

    // Un seul dossier reste : « RH », dans l'activité, sans père. « Général »,
    // les dossiers principaux et « Recrutement » ont disparu.
    const dossiers = await c.db.folder.findMany();
    expect(
      dossiers.map((d) => [d.id, d.name, d.activityId, d.parentId, d.slug]),
    ).toEqual([[c.rh.id, "RH", epinay.id, null, "rh"]]);
    expect(await compteEstAPasser(c.db)).toBe(false);

    // Chaque sujet a son activité ; celui du dossier profond est remonté.
    const sujets = new Map(
      (await c.db.subject.findMany()).map((s) => [s.id, s]),
    );
    const lieu = (id: string) => [
      sujets.get(id)?.activityId,
      sujets.get(id)?.folderId,
    ];
    expect(lieu(c.sujets.direct.id)).toEqual([epinay.id, null]);
    expect(lieu(c.sujets.rh.id)).toEqual([epinay.id, c.rh.id]);
    expect(lieu(c.sujets.profond.id)).toEqual([epinay.id, c.rh.id]);
    expect(lieu(c.sujets.coaching.id)).toEqual([coaching.id, null]);
    expect(lieu(c.sujets.sansDossier.id)).toEqual([epinay.id, null]);

    // La tâche d'un sujet le suit ; la tâche sans sujet va par défaut.
    const taches = new Map((await c.db.task.findMany()).map((t) => [t.id, t]));
    expect(taches.get(c.tacheDuSujet.id)?.activityId).toBe(epinay.id);
    expect(taches.get(c.tacheSeule.id)?.activityId).toBe(epinay.id);

    // L'instruction du dossier profond rejoint l'activité ; celle de
    // « Général » lui survit, hors de tout dossier : elle vaut partout.
    const instructions = await c.db.knowledgeDocument.findMany({
      orderBy: { name: "asc" },
    });
    expect(instructions.map((k) => [k.name, k.activityId, k.folderId])).toEqual(
      [
        [c.conges.name, epinay.id, null],
        [c.partout.name, null, null],
      ],
    );

    // La boîte sert l'activité de ses sujets ; le contact, celle de son dossier.
    expect(
      (await c.db.channelActivity.findMany()).map((l) => [
        l.channelId,
        l.activityId,
      ]),
    ).toEqual([[c.boite.id, epinay.id]]);
    expect(
      (await c.db.contactActivity.findMany()).map((l) => [
        l.contactId,
        l.activityId,
        l.source,
      ]),
    ).toEqual([[c.karim.id, epinay.id, "ai"]]);
    // Son dossier habituel a suivi le dossier qui a absorbé le sien.
    expect(
      (await c.db.contact.findFirst({ where: { id: c.karim.id } }))
        ?.defaultFolderId,
    ).toBe(c.rh.id);
  });

  it("garde l'instantané, avec ce qui ne passe pas, et journalise le passage", async () => {
    const c = await decor("passage-b2@relvo.test");

    const bilan = await migrerLeCompte(c.db, { noms: { Épinay: "Tasty" } });

    const garde = await dernierInstantane(c.db);
    expect(bilan).toMatchObject({ dejaPasse: false, instantaneId: garde?.id });
    expect(garde?.appliedAt).toBeInstanceOf(Date);
    expect(garde?.ajustements).toEqual({ noms: { Épinay: "Tasty" } });
    // L'instruction de « Général » lui survit : sans dossier ni activité,
    // elle vaut partout — et l'instantané la garde telle qu'elle était.
    expect(
      await c.db.knowledgeDocument.findFirst({
        where: { id: c.partout.id },
        select: { folderId: true, activityId: true, content: true },
      }),
    ).toEqual({
      folderId: null,
      activityId: null,
      content: "Le froid presse toujours.",
    });
    expect((await listerInstructionsPartout(c.db)).map((k) => k.id)).toEqual([
      c.partout.id,
    ]);
    expect(
      garde?.instantane.connaissances.find((k) => k.id === c.partout.id)
        ?.contenu,
    ).toBe("Le froid presse toujours.");
    expect(garde?.bilan).toMatchObject({
      releve: { instructionsPartout: 1 },
      rattrapes: { sujets: 0, taches: 0 },
    });

    const journal = await c.db.eventLog.findFirst({
      where: { eventType: "account_moved_to_activities" },
    });
    expect(journal?.entityId).toBe(garde?.id);
    expect(journal?.metadata).toMatchObject({
      activites: [
        { nom: "Tasty", sujets: 4, dossiers: 1 },
        { nom: "Coaching", sujets: 1, dossiers: 0 },
      ],
    });
  });

  it("applique les ajustements : un dossier principal entre dans une activité, la boîte ne sert que celle dite", async () => {
    const c = await decor("passage-b3@relvo.test");

    await migrerLeCompte(c.db, {
      fondre: { Coaching: "Épinay" },
      boites: { "epinay@tastycrousty.test": ["Épinay"] },
    });

    const activites = await c.db.activity.findMany();
    expect(activites.map((a) => a.name)).toEqual(["Épinay"]);
    const dossiers = await c.db.folder.findMany({ orderBy: { name: "asc" } });
    expect(dossiers.map((d) => [d.id, d.name, d.activityId])).toEqual([
      [c.coaching.id, "Coaching", activites[0]!.id],
      [c.rh.id, "RH", activites[0]!.id],
    ]);
    expect(
      (await c.db.subject.findFirst({ where: { id: c.sujets.coaching.id } }))
        ?.folderId,
    ).toBe(c.coaching.id);
  });

  it("est idempotent : un compte déjà passé ne se range pas deux fois", async () => {
    const c = await decor("passage-b4@relvo.test");
    await migrerLeCompte(c.db);
    const apres = await etat(c.account.id);

    const encore = await migrerLeCompte(c.db);

    expect(encore).toEqual({
      dejaPasse: true,
      rattrapes: { sujets: 0, taches: 0 },
    });
    expect(await etat(c.account.id)).toEqual(apres);
  });

  it("le compte sait quand il est passé — et un compte qui attend, ou né avec les activités, ne le dit pas", async () => {
    const c = await decor("passage-b9@relvo.test");
    // Il attend : son instantané peut avoir été pris, rien n'est appliqué.
    expect(await passageDuCompte(c.db)).toBeNull();

    const avant = Date.now();
    await migrerLeCompte(c.db);
    const passe = await passageDuCompte(c.db);
    expect(passe).toBeInstanceOf(Date);
    expect(passe!.getTime()).toBeGreaterThanOrEqual(avant - 1000);

    // Né avec les activités : aucun instantané, aucun passage.
    const neuf = await prisma.account.create({
      data: {
        email: "passage-b9-neuf@relvo.test",
        firstName: "Lina",
        lastName: "Morel",
        passwordHash: "x",
      },
    });
    expect(await passageDuCompte(tenantDb(neuf.id))).toBeNull();
  });

  it("un ajustement refusé n'écrit rien", async () => {
    const c = await decor("passage-b5@relvo.test");
    const avant = await etat(c.account.id);

    await expect(
      migrerLeCompte(c.db, { fondre: { Inconnu: "Épinay" } }),
    ).rejects.toThrow(/aucun dossier principal/);

    expect(await etat(c.account.id)).toEqual(avant);
    expect(await compteEstAPasser(c.db)).toBe(true);
  });

  it("refuse un compte qui a déjà des activités et encore son arbre", async () => {
    const c = await decor("passage-b6@relvo.test");
    const vierge = await prisma.account.create({
      data: {
        email: "passage-b6-vierge@relvo.test",
        firstName: "Awa",
        lastName: "Vierge",
      },
    });
    await prisma.folder.create({
      data: {
        accountId: vierge.id,
        name: "Général",
        slug: "general",
        isDefault: true,
      },
    });
    const db = tenantDb(vierge.id);
    await createActivity(db, { name: "Déjà là", color: "teal" });

    await expect(migrerLeCompte(db)).rejects.toThrow(/déjà des activités/);
    // … et l'autre compte n'a pas bougé.
    expect(await compteEstAPasser(c.db)).toBe(true);
  });

  it("un compte sans aucun dossier reçoit une activité, à nommer", async () => {
    const account = await prisma.account.create({
      data: {
        email: "passage-b7@relvo.test",
        firstName: "Awa",
        lastName: "Seul",
      },
    });
    await prisma.folder.create({
      data: {
        accountId: account.id,
        name: "Général",
        slug: "general",
        isDefault: true,
      },
    });
    const db = tenantDb(account.id);
    const sujet = await createSubject(db, { title: "Devis du four" });

    await migrerLeCompte(db, { activiteParDefaut: "Tasty Crousty" });

    const [activite] = await db.activity.findMany();
    expect(activite?.name).toBe("Tasty Crousty");
    expect(
      (await db.subject.findFirst({ where: { id: sujet.id } }))?.activityId,
    ).toBe(activite?.id);
    expect(await db.folder.count()).toBe(0);
  });
});

describe("comptesAPasser", () => {
  it("relève les comptes qui attendent leur passage, et eux seuls", async () => {
    const reste = await decor("passage-c1@relvo.test");
    const passe = await decor("passage-c2@relvo.test");
    // Né avec les activités : il a son « Général », et rien à déménager.
    const neuf = await decor("passage-c3@relvo.test");
    await prisma.account.updateMany({
      where: { id: { in: [reste.account.id, passe.account.id] } },
      data: { passagePending: true },
    });
    await migrerLeCompte(passe.db);

    const releve = await comptesAPasser();

    expect(releve.map((c) => c.email)).toContain("passage-c1@relvo.test");
    expect(releve.map((c) => c.email)).not.toContain("passage-c2@relvo.test");
    expect(releve.map((c) => c.id)).not.toContain(neuf.account.id);
    expect(releve.find((c) => c.id === reste.account.id)).toEqual({
      id: reste.account.id,
      email: "passage-c1@relvo.test",
      actif: true,
      // Sans « Général ».
      dossiers: 4,
      sujets: 5,
      boites: 1,
    });
  });
});

describe("migrerLeCompte, avec la carte du compte", () => {
  it("applique la carte d'un seul tenant : l'activité renommée et son métier, les dossiers créés, chaque sujet à sa place, une activité née de rien", async () => {
    const c = await decor("passage-e1@relvo.test");
    const carte = {
      noms: { Épinay: "Tasty Crousty" },
      activites: {
        "Tasty Crousty": {
          metier: "restauration",
          dossiers: {
            // Créé : le bail et la palette y entrent, d'où qu'ils viennent.
            Local: { icone: "building", sujets: [c.sujets.direct.id] },
            Fournisseurs: [c.sujets.sansDossier.id],
            // Il existait : la séance de coaching le rejoint, d'une autre activité.
            RH: [c.sujets.coaching.id],
            "À venir": [],
          },
        },
        Personnel: { taches: [c.tacheSeule.id] },
      },
    };

    const bilan = await migrerLeCompte(c.db, carte);

    expect(bilan.dejaPasse).toBe(false);
    const activites = await c.db.activity.findMany({
      orderBy: { position: "asc" },
    });
    expect(activites.map((a) => [a.name, a.metier])).toEqual([
      ["Tasty Crousty", "restauration"],
      ["Coaching", null],
      ["Personnel", null],
    ]);
    const idDe = new Map(activites.map((a) => [a.name, a.id]));
    const tasty = idDe.get("Tasty Crousty")!;

    const dossiers = (await c.db.folder.findMany()).sort((a, b) =>
      a.name.localeCompare(b.name, "fr"),
    );
    expect(
      dossiers.map((d) => [d.name, d.activityId, d.parentId, d.slug, d.icon]),
    ).toEqual([
      // Un dossier sans icône reçoit celle que son titre appelle — celui qui
      // naît comme celui d'avant ; celle de la carte reste, et un titre qui
      // n'en appelle aucune laisse le dossier nu.
      ["À venir", tasty, null, "a-venir", null],
      ["Fournisseurs", tasty, null, "fournisseurs", "boxes"],
      ["Local", tasty, null, "local", "building"],
      ["RH", tasty, null, "rh", "badge"],
    ]);
    // « RH » est le dossier d'avant, gardé ; les trois autres viennent de naître.
    const dossierDe = new Map(dossiers.map((d) => [d.name, d.id]));
    expect(dossierDe.get("RH")).toBe(c.rh.id);
    expect(await compteEstAPasser(c.db)).toBe(false);

    const sujets = new Map(
      (await c.db.subject.findMany()).map((s) => [s.id, s]),
    );
    const place = (id: string) => {
      const x = sujets.get(id)!;
      return [x.activityId, x.folderId];
    };
    expect(place(c.sujets.direct.id)).toEqual([tasty, dossierDe.get("Local")]);
    expect(place(c.sujets.sansDossier.id)).toEqual([
      tasty,
      dossierDe.get("Fournisseurs"),
    ]);
    // Venu du dossier principal « Coaching », qui a disparu avec son arbre.
    expect(place(c.sujets.coaching.id)).toEqual([tasty, c.rh.id]);
    // Ce que la carte ne dit pas suit la règle : le dossier profond remonte dans « RH ».
    expect(place(c.sujets.profond.id)).toEqual([tasty, c.rh.id]);
    expect(place(c.sujets.rh.id)).toEqual([tasty, c.rh.id]);

    // La tâche d'un sujet le suit ; la tâche seule va où la carte la met.
    const taches = new Map((await c.db.task.findMany()).map((t) => [t.id, t]));
    expect(taches.get(c.tacheDuSujet.id)?.activityId).toBe(tasty);
    expect(taches.get(c.tacheSeule.id)?.activityId).toBe(idDe.get("Personnel"));

    // La carte est gardée avec l'instantané : on sait d'après quoi on a rangé.
    const garde = await dernierInstantane(c.db);
    expect(garde?.ajustements).toMatchObject({
      noms: { Épinay: "Tasty Crousty" },
    });
    if (bilan.dejaPasse) throw new Error("le passage devait se faire");
    expect(bilan.releve.sujets).toMatchObject({ total: 5, carte: 3 });
    expect(bilan.releve.dossiers).toMatchObject({ gardes: 1, crees: 3 });
  });

  it("ne range rien si la carte nomme deux fois le même sujet : ou tout passe, ou rien n'a bougé", async () => {
    const c = await decor("passage-e2@relvo.test");
    const avant = await etat(c.account.id);

    await expect(
      migrerLeCompte(c.db, {
        activites: {
          Épinay: {
            sujets: [c.sujets.direct.id],
            dossiers: { Local: [c.sujets.direct.id] },
          },
        },
      }),
    ).rejects.toThrow(/placé deux fois/);

    expect(await etat(c.account.id)).toEqual(avant);
    expect(await compteEstAPasser(c.db)).toBe(true);
  });
});

describe("lireMatiereDeLaCarte", () => {
  it("rend de quoi parle le compte, et lui seul : ses sujets, ses tâches sans sujet, et l'enseigne de qui y écrit — jamais un nom", async () => {
    const c = await decor("passage-d1@relvo.test");
    const autre = await decor("passage-d2@relvo.test");
    const metro = await createContact(c.db, {
      firstName: "Nadia",
      lastName: "Benali",
      company: "Metro",
      email: "nadia@gmail.com",
    });
    const sysco = await createContact(c.db, {
      firstName: "Paul",
      lastName: "Martin",
      email: "paul.martin@sysco.test",
    });
    const voisin = await createContact(c.db, {
      firstName: "Karim",
      lastName: "Haddad",
      email: "karim@gmail.com",
    });
    await prisma.subject.update({
      where: { id: c.sujets.rh.id },
      data: { contactIds: [sysco.id, metro.id, voisin.id] },
    });

    const m = await lireMatiereDeLaCarte(c.db);

    expect(m.sujets.map((t) => t.titre).sort()).toEqual([
      "Bail d'Épinay",
      "Embauche d'un commis",
      "Palette bloquée",
      "Planning de mars",
      "Séance de janvier",
    ]);
    // L'entreprise de la fiche, sinon le domaine ; un particulier ne dit rien.
    expect(m.sujets.find((t) => t.id === c.sujets.rh.id)).toMatchObject({
      titre: "Planning de mars",
      etat: "open",
      avec: ["Metro", "sysco.test"],
    });
    expect(JSON.stringify(m)).not.toMatch(/Benali|Martin|Haddad|Nadia|Karim/);
    expect(m.sujets.map((t) => t.id)).not.toContain(autre.sujets.rh.id);
    // Les tâches sans sujet, et elles seules.
    expect(m.taches.map((t) => t.id)).toEqual([c.tacheSeule.id]);
    expect(m.taches.map((t) => t.id)).not.toContain(c.tacheDuSujet.id);
    // L'instantané, lui, ne porte aucun titre.
    const { instantane } = await simulerLeRangement(c.db);
    expect(JSON.stringify(instantane)).not.toContain("Planning de mars");
  });
});
