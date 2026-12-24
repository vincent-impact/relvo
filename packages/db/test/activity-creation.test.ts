import { describe, expect, it } from "vitest";
import {
  activitesDeLaBoite,
  createActivity,
  createChannel,
  dossiersTypesDe,
  EVENT_TYPES,
  fonderLActivite,
  getLectureAccount,
  honorerLesNotes,
  listActivityTree,
  messageriesNotees,
  messageriesReliees,
  METIERS,
  prisma,
  motsDuMetier,
  secteursDuCompte,
  tenantDb,
} from "../src/index";

// CRÉER UNE ACTIVITÉ ENTIÈRE (M46.4) : ce que le parcours pose d'un geste —
// l'activité, ses dossiers, sa messagerie. Ce qui est déjà relié est reconnu,
// le reste est noté, et une messagerie notée qu'on relie sert l'activité.

async function makeAccount(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
  });
  return { account, db: tenantDb(account.id) };
}

const COMPTOIR = {
  name: "Le Comptoir des Arènes",
  color: "teal",
  metier: "Restauration",
} as const;

describe("les métiers et leurs dossiers types (M36.12)", () => {
  it("douze métiers, quatre dossiers chacun, tous nommés et icônés ; rien pour un métier écrit à la main", () => {
    expect(METIERS.map((m) => m.nom)).toEqual([
      "Restauration",
      "Bâtiment",
      "Commerce",
      "Coaching",
      "Sport",
      "Bien-être",
      "Développement web",
      "Conseil",
      "Développement commercial",
      "Immobilier",
      "Artisanat",
      "Événementiel",
    ]);
    for (const m of METIERS) {
      expect(m.dossiers, m.nom).toHaveLength(4);
      expect(new Set(m.dossiers.map((d) => d.nom)).size, m.nom).toBe(4);
      expect(m.dossiers.at(-1)!.nom, m.nom).toBe("Administratif");
    }
    expect(new Set(METIERS.map((m) => m.cle)).size).toBe(METIERS.length);
    expect(dossiersTypesDe("restauration").map((d) => d.nom)).toEqual([
      "Clients",
      "Fournisseurs",
      "Équipe",
      "Administratif",
    ]);
    expect(dossiersTypesDe("batiment")[0]!.nom).toBe("Chantiers");
    expect(dossiersTypesDe("paysagiste")).toEqual([]);
    expect(dossiersTypesDe(null)).toEqual([]);
  });

  it("le métier d'une activité donne au compte son secteur : c'est lui qui choisit le socle de la lecture", async () => {
    const { account, db } = await makeAccount("metier-secteur@test.fr");
    expect(await secteursDuCompte(db, [])).toEqual([]);
    await createActivity(db, COMPTOIR);
    await createActivity(db, {
      name: "VM Coaching",
      color: "pink",
      metier: "Coaching",
    });
    await createActivity(db, { name: "Personnel", color: "slate" });
    // Un métier sans socle n'en ajoute pas ; un secteur d'avant reste.
    expect(await secteursDuCompte(db, [])).toEqual(["food"]);
    expect(await secteursDuCompte(db, ["construction"])).toEqual([
      "construction",
      "food",
    ]);
    await prisma.folder.create({
      data: {
        accountId: account.id,
        name: "Général",
        slug: "general",
        isDefault: true,
      },
    });
    expect((await getLectureAccount(db, account.id)).secteurs).toEqual([
      "food",
    ]);
  });

  it("un métier en plusieurs mots : chacun compte, et l'activité les garde tous", async () => {
    const { db } = await makeAccount("metier-mots@test.fr");
    const activite = await createActivity(db, {
      name: "Atelier Lumen",
      color: "forest",
      metier: " Traiteur, Bâtiment , Épicerie fine ",
    });
    expect(activite.metier).toBe("Traiteur, Bâtiment , Épicerie fine");
    expect(motsDuMetier(activite.metier)).toEqual([
      "Traiteur",
      "Bâtiment",
      "Épicerie fine",
    ]);
    // Le bâtiment a son socle, où qu'il soit dans la phrase.
    expect(await secteursDuCompte(db, [])).toEqual(["construction"]);
    expect(motsDuMetier(null)).toEqual([]);
  });
});

describe("créer une activité entière", () => {
  it("pose l'activité, ses dossiers et note sa messagerie, d'un geste, journalisé", async () => {
    const { db } = await makeAccount("fonder@test.fr");
    const fondee = await fonderLActivite(db, {
      ...COMPTOIR,
      dossiers: dossiersTypesDe("restauration").map((d) => ({
        name: d.nom,
        icon: d.icone,
      })),
      adresses: [
        " Contact@Comptoir-Arenes.fr ",
        "compta@comptoir-arenes.fr",
        "",
      ],
      whatsapp: "06 12 34 56 78",
    });
    expect(fondee).toMatchObject({
      name: "Le Comptoir des Arènes",
      color: "teal",
      dossiers: 4,
      reliees: [],
      notees: [
        { type: "email", value: "contact@comptoir-arenes.fr" },
        { type: "email", value: "compta@comptoir-arenes.fr" },
        { type: "whatsapp", value: "+33612345678" },
      ],
    });
    const [arbre] = await listActivityTree(db);
    expect(arbre!.metier).toBe("Restauration");
    expect(
      Object.fromEntries(arbre!.dossiers.map((d) => [d.name, d.icon])),
    ).toEqual({
      Clients: "utensils",
      Fournisseurs: "boxes",
      Équipe: "users",
      Administratif: "files",
    });
    expect((await messageriesNotees(db)).map((n) => n.value)).toEqual([
      "contact@comptoir-arenes.fr",
      "compta@comptoir-arenes.fr",
      "+33612345678",
    ]);
    const types = (
      await db.eventLog.findMany({ select: { eventType: true } })
    ).map((e) => e.eventType);
    expect(types.filter((t) => t === EVENT_TYPES.activityCreated)).toHaveLength(
      1,
    );
    expect(types.filter((t) => t === EVENT_TYPES.folderCreated)).toHaveLength(
      4,
    );
    expect(types).toContain(EVENT_TYPES.messagerieNotee);
  });

  it("sans métier, sans dossier, sans messagerie : l'activité seule", async () => {
    const { db } = await makeAccount("fonder-seule@test.fr");
    const fondee = await fonderLActivite(db, {
      name: "Personnel",
      color: "slate",
      metier: null,
    });
    expect(fondee).toMatchObject({ dossiers: 0, reliees: [], notees: [] });
    expect(await messageriesNotees(db)).toEqual([]);
  });

  it("tout, ou rien : un nom déjà pris, une adresse ou un numéro mal écrits, deux dossiers du même nom ne laissent rien derrière eux", async () => {
    const { db } = await makeAccount("fonder-rien@test.fr");
    await createActivity(db, COMPTOIR);
    await expect(
      fonderLActivite(db, { ...COMPTOIR, name: "le comptoir des arenes" }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    await expect(
      fonderLActivite(db, {
        name: "Coaching",
        color: "pink",
        adresses: ["pas une adresse"],
      }),
    ).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(
      fonderLActivite(db, {
        name: "Coaching",
        color: "pink",
        dossiers: [{ name: "Clients" }],
        whatsapp: "bonjour",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION" });
    await expect(
      fonderLActivite(db, {
        name: "Coaching",
        color: "pink",
        dossiers: [{ name: "Clients" }, { name: "clients" }],
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect((await listActivityTree(db)).map((a) => a.name)).toEqual([
      "Le Comptoir des Arènes",
    ]);
    expect(
      await db.folder.count({ where: { activityId: { not: null } } }),
    ).toBe(0);
    expect(await messageriesNotees(db)).toEqual([]);
  });

  it("ce qui est déjà relié est reconnu : la boîte sert la nouvelle activité en plus des siennes, rien n'est noté", async () => {
    const { account, db } = await makeAccount("fonder-relie@test.fr");
    const comptoir = await createActivity(db, COMPTOIR);
    const contact = await createChannel(db, {
      name: "contact@",
      type: "email",
      identifier: "Contact@comptoir.test",
    });
    const whatsapp = await createChannel(db, {
      name: "WhatsApp",
      type: "whatsapp",
      identifier: "+33600000000",
    });
    await db.channelActivity.create({
      data: { channelId: contact.id, activityId: comptoir.id } as never,
    });
    // Une boîte dont on est revenu avant la fin n'est pas reliée (PITFALLS #70).
    const orpheline = await prisma.channel.create({
      data: {
        accountId: account.id,
        name: "Gmail",
        type: "email",
        identifier: "coach@vm-coaching.test",
      },
    });
    await prisma.channelConfig.create({
      data: {
        accountId: account.id,
        channelId: orpheline.id,
        provider: "gmail",
        status: "pending",
      },
    });
    expect(await messageriesReliees(db)).toEqual({
      boites: [{ id: contact.id, adresse: "contact@comptoir.test" }],
      whatsapp: { id: whatsapp.id, numero: "+33600000000" },
    });

    const fondee = await fonderLActivite(db, {
      name: "VM Coaching",
      color: "pink",
      metier: "Coaching",
      adresses: ["contact@comptoir.test", "coach@vm-coaching.test"],
      // WhatsApp est unique : relié, c'est lui, quel que soit le numéro écrit.
      whatsapp: "07 00 00 00 01",
    });
    expect(fondee.reliees).toEqual(["contact@comptoir.test", "WhatsApp"]);
    expect(fondee.notees).toEqual([
      { type: "email", value: "coach@vm-coaching.test" },
    ]);
    expect(
      (await activitesDeLaBoite(db, contact.id)).map((a) => a.name),
    ).toEqual(["Le Comptoir des Arènes", "VM Coaching"]);
    expect(
      (await activitesDeLaBoite(db, whatsapp.id)).map((a) => a.name),
    ).toEqual(["VM Coaching"]);
  });
});

describe("une messagerie notée qu'on relie", () => {
  it("sert les activités qui l'avaient notée, en plus des siennes, et leurs notes s'effacent", async () => {
    const { db } = await makeAccount("honorer@test.fr");
    const comptoir = await fonderLActivite(db, {
      ...COMPTOIR,
      adresses: ["contact@comptoir.test"],
      whatsapp: "+33 6 12 34 56 78",
    });
    const coaching = await fonderLActivite(db, {
      name: "VM Coaching",
      color: "pink",
      adresses: ["contact@comptoir.test", "coach@vm-coaching.test"],
      whatsapp: "06 99 99 99 99",
    });
    const personnel = await createActivity(db, {
      name: "Personnel",
      color: "slate",
    });

    // La boîte est reliée — depuis la fiche de « Personnel », qu'elle sert déjà.
    const contact = await createChannel(db, {
      name: "contact@",
      type: "email",
      identifier: "Contact@Comptoir.test",
    });
    await db.channelActivity.create({
      data: { channelId: contact.id, activityId: personnel.id } as never,
    });
    expect((await honorerLesNotes(db, contact.id)).map((a) => a.id)).toEqual([
      comptoir.id,
      coaching.id,
      personnel.id,
    ]);
    expect((await messageriesNotees(db)).map((n) => [n.type, n.value])).toEqual(
      [
        ["whatsapp", "+33612345678"],
        ["email", "coach@vm-coaching.test"],
        ["whatsapp", "+33699999999"],
      ],
    );
    // Une seconde fois : plus de note, rien ne change.
    expect(await honorerLesNotes(db, contact.id)).toHaveLength(3);

    // WhatsApp, unique : il honore les deux numéros notés.
    const whatsapp = await createChannel(db, {
      name: "WhatsApp",
      type: "whatsapp",
      identifier: "+33612345678",
    });
    expect((await honorerLesNotes(db, whatsapp.id)).map((a) => a.name)).toEqual(
      ["Le Comptoir des Arènes", "VM Coaching"],
    );
    expect((await messageriesNotees(db)).map((n) => n.value)).toEqual([
      "coach@vm-coaching.test",
    ]);
    // Une boîte que personne n'avait notée ne sert rien de plus.
    const autre = await createChannel(db, {
      name: "autre@",
      type: "email",
      identifier: "autre@comptoir.test",
    });
    expect(await honorerLesNotes(db, autre.id)).toEqual([]);
  });

  it("une note part avec son activité", async () => {
    const { db } = await makeAccount("note-cascade@test.fr");
    const a = await fonderLActivite(db, {
      ...COMPTOIR,
      adresses: ["contact@comptoir.test"],
    });
    await prisma.activity.delete({ where: { id: a.id } });
    expect(await messageriesNotees(db)).toEqual([]);
  });
});
