import { describe, expect, it } from "vitest";
import {
  createActivity,
  createContact,
  createFolder,
  createFolderInActivity,
  createNote,
  createSubject,
  deleteFolderInActivity,
  donnerLeursIcones,
  iconeDuNom,
  ICONES_DE_LA_REGLE,
  listActivityTree,
  moveFolder,
  moveFolderToActivity,
  prisma,
  tenantDb,
  updateFolderInActivity,
} from "../src/index";

// LE DOSSIER À UN NIVEAU (M36.2) : Activité › Dossier › Sujet. Un dossier
// appartient à une activité, porte un nom et une icône, pas de couleur, et ne
// contient que des sujets — ni père, ni fils : c'est la BASE qui le refuse, le
// domaine le dit en clair. L'ancien arbre vit à côté, sans mélange.

async function makeAccount(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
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

async function deuxActivites(email: string) {
  const c = await makeAccount(email);
  const comptoir = await createActivity(c.db, {
    name: "Le Comptoir des Arènes",
    color: "teal",
  });
  const coaching = await createActivity(c.db, {
    name: "Coaching",
    color: "pink",
  });
  return { ...c, comptoir, coaching };
}

const journal = (accountId: string, eventType: string) =>
  prisma.eventLog.findMany({
    where: { accountId, eventType },
    orderBy: { createdAt: "asc" },
    select: { title: true, metadata: true, entityId: true },
  });

describe("créer un dossier dans une activité", () => {
  it("lui donne un nom et une icône — ni couleur, ni père", async () => {
    const { account, db, comptoir } = await deuxActivites("creer-d@relvo.test");

    const clients = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: " Clients ",
      icon: "users",
    });

    expect(clients).toMatchObject({
      name: "Clients",
      slug: "clients",
      icon: "users",
      color: null,
      parentId: null,
      activityId: comptoir.id,
      isDefault: false,
    });
    expect(await journal(account.id, "folder_created")).toMatchObject([
      {
        title: "Dossier « Clients » créé dans Le Comptoir des Arènes",
        entityId: clients.id,
        metadata: { activityId: comptoir.id },
      },
    ]);
  });

  it("tient un nom par activité : le même nom vit dans deux activités, pas deux fois dans une", async () => {
    const { db, comptoir, coaching } = await deuxActivites("nom-d@relvo.test");
    await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
    });

    await expect(
      createFolderInActivity(db, { activityId: comptoir.id, name: "CLIENTS" }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: "Un dossier « Clients » existe déjà dans cette activité.",
    });
    await expect(
      createFolderInActivity(db, { activityId: coaching.id, name: "Clients" }),
    ).resolves.toMatchObject({ activityId: coaching.id });
  });

  it("refuse l'activité d'un autre compte", async () => {
    const a = await deuxActivites("chez-a@relvo.test");
    const b = await makeAccount("chez-b@relvo.test");
    await expect(
      createFolderInActivity(b.db, { activityId: a.comptoir.id, name: "Volé" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("range les dossiers sous leur activité, les activités dans leur ordre", async () => {
    const { db, comptoir, coaching } =
      await deuxActivites("arbre-d@relvo.test");
    await createFolderInActivity(db, { activityId: comptoir.id, name: "RH" });
    await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
    });
    await createFolderInActivity(db, {
      activityId: coaching.id,
      name: "Séances",
    });

    const arbre = await listActivityTree(db);
    expect(
      arbre.map((a) => [a.name, a.color, a.dossiers.map((d) => d.name)]),
    ).toEqual([
      ["Le Comptoir des Arènes", "teal", ["Clients", "RH"]],
      ["Coaching", "pink", ["Séances"]],
    ]);
  });
});

describe("un dossier dans un dossier est impossible", () => {
  it("le domaine refuse de ranger un dossier sous un dossier d'activité", async () => {
    const { db, comptoir } = await deuxActivites("niveau-1@relvo.test");
    const clients = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
    });
    const ancien = await createFolder(db, { name: "Franchises" });

    await expect(
      createFolder(db, { name: "Dedans", parentId: clients.id }),
    ).rejects.toMatchObject({
      code: "VALIDATION",
      message: "Un dossier d'une activité ne contient que des sujets.",
    });
    await expect(moveFolder(db, ancien.id, clients.id)).rejects.toMatchObject({
      code: "VALIDATION",
    });
  });

  it("la base le refuse aussi, quoi qu'écrive le code", async () => {
    const { account, general, db, comptoir } = await deuxActivites(
      "niveau-2@relvo.test",
    );
    const clients = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
    });
    const base = { accountId: account.id, name: "X", slug: "x" };

    // un dossier SOUS un dossier d'activité
    await expect(
      prisma.folder.create({ data: { ...base, parentId: clients.id } }),
    ).rejects.toThrow(/folders_un_niveau_dans_l_arbre/);
    // un dossier d'activité AVEC un père
    await expect(
      prisma.folder.create({
        data: { ...base, parentId: general.id, activityId: comptoir.id },
      }),
    ).rejects.toThrow(/folders_un_niveau/);
    // un dossier qui a des fils n'entre pas dans une activité
    const pere = await createFolder(db, { name: "Père" });
    await createFolder(db, { name: "Fils", parentId: pere.id });
    await expect(
      prisma.folder.update({
        where: { id: pere.id },
        data: { parentId: null, activityId: comptoir.id },
      }),
    ).rejects.toThrow(/folders_un_niveau_dans_l_arbre/);
    // « Général » n'appartient à aucune activité
    await expect(
      prisma.folder.update({
        where: { id: general.id },
        data: { activityId: comptoir.id },
      }),
    ).rejects.toThrow(/folders_un_niveau/);
    // un dossier est rangé quelque part : ni père ni activité, c'est non
    await expect(prisma.folder.create({ data: base })).rejects.toThrow(
      /folders_parent_requis/,
    );
  });
});

describe("renommer, changer d'icône, changer d'activité", () => {
  it("renomme et change l'icône ; le journal garde l'avant et l'après", async () => {
    const { account, db, comptoir } = await deuxActivites("maj-d@relvo.test");
    const d = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Compta",
      icon: "banknote",
    });
    await createFolderInActivity(db, { activityId: comptoir.id, name: "RH" });

    const apres = await updateFolderInActivity(db, d.id, {
      name: "Comptabilité",
      icon: null,
    });
    expect(apres).toMatchObject({
      name: "Comptabilité",
      slug: "comptabilite",
      icon: null,
      color: null,
      activityId: comptoir.id,
    });
    expect((await journal(account.id, "folder_updated")).at(-1)).toMatchObject({
      title: "Dossier « Compta » renommé « Comptabilité »",
      metadata: { avant: { icon: "banknote" }, apres: { icon: null } },
    });
    await expect(
      updateFolderInActivity(db, d.id, { name: "rh" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("glisse un dossier dans une autre activité, sauf si elle a déjà ce nom", async () => {
    const { account, db, comptoir, coaching } = await deuxActivites(
      "glisser-d@relvo.test",
    );
    const rh = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "RH",
    });
    const clients = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
    });
    await createFolderInActivity(db, {
      activityId: coaching.id,
      name: "Clients",
    });

    const passe = await moveFolderToActivity(db, rh.id, coaching.id);
    expect(passe.activityId).toBe(coaching.id);
    expect(await journal(account.id, "folder_moved")).toMatchObject([
      {
        title: "Dossier « RH » passé dans Coaching",
        metadata: { from: comptoir.id, to: coaching.id },
      },
    ]);
    // sur place : rien ne bouge, rien ne s'écrit
    await moveFolderToActivity(db, rh.id, coaching.id);
    expect(await journal(account.id, "folder_moved")).toHaveLength(1);

    await expect(
      moveFolderToActivity(db, clients.id, coaching.id),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("ne touche pas un dossier de l'ancien arbre", async () => {
    const { db, comptoir } = await deuxActivites("ancien-d@relvo.test");
    const ancien = await createFolder(db, { name: "Fournisseurs" });

    for (const geste of [
      () => updateFolderInActivity(db, ancien.id, { name: "Autre" }),
      () => moveFolderToActivity(db, ancien.id, comptoir.id),
      () => deleteFolderInActivity(db, ancien.id),
    ]) {
      await expect(geste()).rejects.toMatchObject({
        code: "INVALID_STATE",
        message: "Ce dossier n'appartient pas à une activité.",
      });
    }
  });
});

describe("supprimer un dossier d'activité", () => {
  it("laisse ses sujets en place, « sans dossier », et se retire des contacts", async () => {
    const { account, db, comptoir } = await deuxActivites("suppr-d@relvo.test");
    const clients = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Clients",
    });
    const sujet = await createSubject(db, {
      title: "Ouverture Nîmes",
      folderId: clients.id,
    });
    const contact = await createContact(db, {
      firstName: "Julie",
      lastName: "Roche",
      defaultFolderId: clients.id,
    });

    await deleteFolderInActivity(db, clients.id);

    expect(
      await prisma.subject.findUnique({ where: { id: sujet.id } }),
    ).toMatchObject({ folderId: null, title: "Ouverture Nîmes" });
    expect(
      await prisma.contact.findUnique({ where: { id: contact.id } }),
    ).toMatchObject({ defaultFolderId: null });
    expect(
      await prisma.folder.findUnique({ where: { id: clients.id } }),
    ).toBeNull();
    expect(await journal(account.id, "folder_deleted")).toMatchObject([
      {
        title: "Dossier « Clients » supprimé",
        metadata: {
          activityId: comptoir.id,
          sansDossier: { sujets: 1, contacts: 1, canaux: 0 },
        },
      },
    ]);
  });

  it("ce qu'il porterait encore rejoint son activité : rien ne se perd", async () => {
    const { account, db, comptoir } = await deuxActivites("porte-d@relvo.test");
    const rh = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "RH",
    });
    // Une instruction restée sur le dossier — ce que l'ancien arbre laisse.
    const instruction = await prisma.knowledgeDocument.create({
      data: {
        accountId: account.id,
        folderId: rh.id,
        kind: "note",
        name: "Congés",
        content: "Toute demande de congé passe par moi.",
        createdByActor: "user",
      },
    });

    await deleteFolderInActivity(db, rh.id);

    expect(
      await prisma.knowledgeDocument.findUniqueOrThrow({
        where: { id: instruction.id },
        select: { folderId: true, activityId: true },
      }),
    ).toEqual({ folderId: null, activityId: comptoir.id });
  });

  it("une instruction ne s'écrit pas sur un dossier d'une activité", async () => {
    const { db, comptoir } = await deuxActivites("porte-e@relvo.test");
    const rh = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "RH",
    });

    await expect(
      createNote(db, { folderId: rh.id, name: "Congés" }),
    ).rejects.toThrow(/sur l'activité/);
  });
});

describe("l'icône d'un dossier se lit de son titre", () => {
  it("le premier mot reconnu décide, sans casse ni accent ; un titre qui ne dit rien ne rend rien", () => {
    expect(iconeDuNom("Administratif")).toBe("files");
    expect(iconeDuNom("ADMINISTRATION & JURIDIQUE")).toBe("files");
    expect(iconeDuNom("Technique")).toBe("gear");
    expect(iconeDuNom("Fournisseurs")).toBe("boxes");
    expect(iconeDuNom("FOURNISSEURS ET COMMANDES")).toBe("boxes");
    expect(iconeDuNom("Équipe et paie")).toBe("users");
    expect(iconeDuNom("RH Siège")).toBe("badge");
    expect(iconeDuNom("Ressources humaines")).toBe("badge");
    expect(iconeDuNom("Juridique et société")).toBe("scale");
    expect(iconeDuNom("Marketing & commercial")).toBe("megaphone");
    expect(iconeDuNom("Prospects et partenaires")).toBe("target");
    expect(iconeDuNom("FINANCE &COMPTABILITÉ")).toBe("banknote");
    expect(iconeDuNom("Comptabilité et fiscalité")).toBe("calculator");
    expect(iconeDuNom("Banque et assurance")).toBe("bank");
    expect(iconeDuNom("Bons de livraison")).toBe("receipt");
    expect(iconeDuNom("Devis")).toBe("receipt");
    expect(iconeDuNom("Qualité et conformité")).toBe("shield");
    expect(iconeDuNom("Audits du réseau")).toBe("clipboard");
    expect(iconeDuNom("Travaux et maintenance")).toBe("hardhat");
    expect(iconeDuNom("Locaux et loyers")).toBe("key");
    expect(iconeDuNom("Copropriété")).toBe("building");
    expect(iconeDuNom("Développement du réseau")).toBe("rocket");
    expect(iconeDuNom("Franchise et marque")).toBe("storefront");
    expect(iconeDuNom("Implantations")).toBe("pin");
    expect(iconeDuNom("Formation")).toBe("graduation");
    expect(iconeDuNom("Réseau et mentorat")).toBe("network");
    expect(iconeDuNom("International")).toBe("globe");
    expect(iconeDuNom("Outils et pilotage")).toBe("laptop");
    expect(iconeDuNom("R&D")).toBe("lightbulb");
    expect(iconeDuNom("Production des sauces")).toBe("factory");
    expect(iconeDuNom("Réclamations et incidents")).toBe("lifebuoy");
    expect(iconeDuNom("Santé")).toBe("heart");
    expect(iconeDuNom("Famille")).toBe("house");
    expect(iconeDuNom("Dons et surplus")).toBe("gift");
    expect(iconeDuNom("Réunion")).toBe("calendar");
    expect(iconeDuNom("Clients et missions")).toBe("handshake");
    expect(iconeDuNom("Offres et partenariats")).toBe("briefcase");
    expect(iconeDuNom("Approvisionnement et logistique")).toBe("truck");
    // Un produit qu'on conçoit n'est pas des produits qu'on stocke.
    expect(iconeDuNom("Produit et développement")).toBe("lightbulb");
    expect(iconeDuNom("Produits et carte")).toBe("boxes");
    // Un mot se reconnaît à son début, jamais au milieu d'un autre.
    expect(iconeDuNom("Équipement")).toBe("wrench");
    expect(iconeDuNom("Comptes et abonnements")).toBe("laptop");
    // Rien de reconnu : le dossier reste nu.
    expect(iconeDuNom("À venir")).toBeNull();
    expect(iconeDuNom("   ")).toBeNull();
    expect(ICONES_DE_LA_REGLE.length).toBeGreaterThan(35);
  });

  it("un dossier créé sans icône reçoit celle de son titre ; celle qu'on lui choisit reste", async () => {
    const { db, comptoir } = await deuxActivites("icone-creer@relvo.test");
    const sans = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Fournisseurs",
    });
    const nulle = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Banque",
      icon: null,
    });
    const choisie = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Équipe",
      icon: "calendar",
    });
    const muet = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "À venir",
    });
    expect([sans.icon, nulle.icon, choisie.icon, muet.icon]).toEqual([
      "boxes",
      "bank",
      "calendar",
      null,
    ]);
  });

  it("renommé, il suit son nouveau titre tant qu'on n'a pas touché son icône", async () => {
    const { db, comptoir } = await deuxActivites("icone-renommer@relvo.test");
    const suivi = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Fournisseurs",
    });
    const choisi = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Équipe",
      icon: "calendar",
    });
    const retire = await createFolderInActivity(db, {
      activityId: comptoir.id,
      name: "Banque",
    });
    await updateFolderInActivity(db, retire.id, { icon: null });

    expect(
      (await updateFolderInActivity(db, suivi.id, { name: "Formation" })).icon,
    ).toBe("graduation");
    expect(
      (await updateFolderInActivity(db, choisi.id, { name: "Devis" })).icon,
    ).toBe("calendar");
    // Retirée par le dirigeant, elle reste retirée.
    expect(
      (await updateFolderInActivity(db, retire.id, { name: "Assurances" }))
        .icon,
    ).toBeNull();
  });

  it("la réparation pose les icônes qui manquent, et elles seules ; simulée, elle n'écrit rien", async () => {
    const { account, db, comptoir } = await deuxActivites(
      "icone-reparer@relvo.test",
    );
    // Des dossiers nés avant la règle : sans icône, quel que soit leur titre.
    const nu = (name: string, slug: string, icon: string | null = null) =>
      prisma.folder.create({
        data: {
          accountId: account.id,
          name,
          slug,
          icon,
          activityId: comptoir.id,
        },
      });
    const fournisseurs = await nu("Fournisseurs", "fournisseurs");
    const muet = await nu("PMS Group", "pms-group");
    const choisi = await nu("Équipe", "equipe", "calendar");

    const prevu = await donnerLeursIcones(db, { simuler: true });
    expect(prevu).toEqual({
      poses: [{ nom: "Fournisseurs", icone: "boxes" }],
      restesNus: 1,
    });
    const lire = async (id: string) =>
      (await prisma.folder.findUniqueOrThrow({ where: { id } })).icon;
    expect(await lire(fournisseurs.id)).toBeNull();

    expect(await donnerLeursIcones(db)).toEqual(prevu);
    expect(await lire(fournisseurs.id)).toBe("boxes");
    expect(await lire(muet.id)).toBeNull();
    expect(await lire(choisi.id)).toBe("calendar");
    expect((await journal(account.id, "folder_updated")).at(-1)).toMatchObject({
      title: "Dossier « Fournisseurs » : icône posée d'après son titre",
      metadata: { avant: { icon: null }, apres: { icon: "boxes" } },
    });
    // Relancée, elle n'a plus rien à poser.
    expect((await donnerLeursIcones(db)).poses).toEqual([]);
  });
});
