import { describe, expect, it } from "vitest";
import {
  activiteNommee,
  activitesDuContact,
  appliquerLecture,
  createActivity,
  createChannel,
  createContact,
  createFolder,
  createFolderInActivity,
  createNote,
  createSubject,
  dossierDansLActivite,
  getLectureAccount,
  indicesDActivite,
  ingestInboundEmail,
  prisma,
  setChannelActivities,
  setContactActivities,
  tenantDb,
  trancherActivite,
  type AppliquerLectureInput,
} from "../src/index";

// LA RÈGLE DE RANGEMENT À LA RÉCEPTION (M36.6). Une boîte à une activité y
// range tout ; une boîte partagée laisse des preuves trancher — le contenu,
// le contact, les sujets précédents de la conversation —, et sans preuve la
// première activité de la boîte. Rien ne naît sans activité.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Vincent", lastName: "Morin" },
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
  const comptoir = await createActivity(db, {
    name: "Le Comptoir des Arènes",
    color: "teal",
  });
  const coaching = await createActivity(db, {
    name: "Coaching",
    color: "pink",
  });
  const boite = async (identifier: string, activityIds: string[]) => {
    const canal = await createChannel(db, {
      name: identifier,
      type: "email",
      identifier,
    });
    await setChannelActivities(db, { channelId: canal.id, activityIds });
    return canal;
  };
  const seule = await boite("contact@comptoir.test", [comptoir.id]);
  const partagee = await boite("vincent@morin.test", [
    comptoir.id,
    coaching.id,
  ]);
  const sans = await boite("vieux@morin.test", []);
  const fournisseurs = await createFolderInActivity(db, {
    activityId: comptoir.id,
    name: "Fournisseurs",
  });
  const clients = await createFolderInActivity(db, {
    activityId: coaching.id,
    name: "Clients",
  });
  return {
    account,
    db,
    comptoir,
    coaching,
    boites: { seule, partagee, sans },
    dossiers: { fournisseurs, clients },
  };
}
type Decor = Awaited<ReturnType<typeof decor>>;

let n = 0;
/** Un e-mail reçu — daté de maintenant : au-delà de trente jours, rien ne s'importe. */
async function recu(
  c: Pick<Decor, "db">,
  channelId: string,
  de = "laurent@froid.test",
) {
  const { message } = await ingestInboundEmail(c.db, {
    channelId,
    externalId: `rangement-${++n}`,
    senderRaw: de,
    senderName: "Laurent Mercier",
    subjectLine: `Demande ${n}`,
    content: "Pouvez-vous confirmer avant vendredi ?",
    receivedAt: new Date(Date.now() - 60_000),
  });
  return message;
}

function lecture(
  m: { id: string; conversationId: string },
  plus: Partial<AppliquerLectureInput> = {},
): AppliquerLectureInput {
  return {
    conversationId: m.conversationId,
    messageIds: [m.id],
    nature: "professional",
    forte: false,
    lienActualite: null,
    rattachement: null,
    actualite: null,
    resumeSujet: null,
    tasks: [],
    completedTaskIds: [],
    obsoleteTaskIds: [],
    rienASur: false,
    proposal: null,
    ...plus,
  };
}

const ouvre = (
  folderName: string | null = null,
): AppliquerLectureInput["rattachement"] => ({
  vers: "nouveau",
  title: "Devis chambre froide",
  folderName,
  critere: "suivi",
  procheDeId: null,
  emporteActualite: false,
});

const tache = (title: string) => ({
  title,
  kind: "reply" as const,
  startDate: null,
  startTime: null,
  endDate: null,
  endTime: null,
  reason: "Il le demande.",
});

const sujet = (id: string) =>
  prisma.subject.findUniqueOrThrow({
    where: { id },
    select: { activityId: true, folderId: true },
  });

describe("trancherActivite — la règle, pure", () => {
  const a = { id: "a", nom: "Le Comptoir des Arènes" };
  const b = { id: "b", nom: "Coaching" };
  const rien = { duContact: [], desSujets: [] };

  it("un compte sans activité n'a rien à décider", () => {
    expect(
      trancherActivite({ boite: "ancien", candidates: [], ...rien }),
    ).toBeNull();
  });

  it("une seule activité où ranger : la boîte décide, quoi que dise le contenu", () => {
    expect(
      trancherActivite({
        boite: "une",
        candidates: [a],
        nommee: "Coaching",
        duContact: ["b"],
        desSujets: ["b"],
      }),
    ).toEqual({ activityId: "a", preuve: "boite" });
  });

  it("à plusieurs, le contenu d'abord, puis le contact, puis les sujets précédents, puis l'ordre", () => {
    const partagee = { boite: "partagee" as const, candidates: [a, b] };
    expect(
      trancherActivite({
        ...partagee,
        nommee: "coaching",
        duContact: ["a"],
        desSujets: ["a"],
      }),
    ).toEqual({ activityId: "b", preuve: "contenu" });
    expect(
      trancherActivite({ ...partagee, duContact: ["b"], desSujets: ["a"] }),
    ).toEqual({ activityId: "b", preuve: "contact" });
    expect(
      trancherActivite({ ...partagee, duContact: [], desSujets: ["b", "a"] }),
    ).toEqual({ activityId: "b", preuve: "sujets" });
    expect(trancherActivite({ ...partagee, ...rien })).toEqual({
      activityId: "a",
      preuve: "ordre",
    });
  });

  it("un contact de deux activités de la boîte ne prouve rien", () => {
    expect(
      trancherActivite({
        boite: "partagee",
        candidates: [a, b],
        duContact: ["b", "a"],
        desSujets: ["b"],
      }),
    ).toEqual({ activityId: "b", preuve: "sujets" });
  });

  it("une activité nommée qui n'est pas de la boîte ne compte pas", () => {
    expect(
      trancherActivite({
        boite: "partagee",
        candidates: [a, b],
        nommee: "Immobilier",
        ...rien,
      }),
    ).toEqual({ activityId: "a", preuve: "ordre" });
  });

  it("le nom s'entend à la casse et aux accents près, seul ou en tête d'un chemin", () => {
    expect(activiteNommee([a, b], "le comptoir des arenes")).toBe("a");
    expect(activiteNommee([a, b], "Coaching › Clients")).toBe("b");
    expect(activiteNommee([a, b], "Clients")).toBeNull();
    expect(activiteNommee([a, b], null)).toBeNull();
  });

  it("le dossier se cherche parmi ceux de l'activité, par son nom ou la fin d'un chemin", () => {
    const dossiers = [
      { id: "d1", nom: "Fournisseurs" },
      { id: "d2", nom: "Équipe" },
    ];
    expect(dossierDansLActivite(dossiers, "equipe")?.id).toBe("d2");
    expect(
      dossierDansLActivite(dossiers, "Le Comptoir › Fournisseurs")?.id,
    ).toBe("d1");
    expect(dossierDansLActivite(dossiers, "Clients")).toBeNull();
    expect(dossierDansLActivite(dossiers, null)).toBeNull();
  });
});

describe("indicesDActivite", () => {
  it("un compte sans activité : l'ancien arbre range, rien à lire", async () => {
    const account = await prisma.account.create({
      data: { email: "rg-a1@relvo.test", firstName: "A", lastName: "B" },
    });
    const db = tenantDb(account.id);
    const canal = await createChannel(db, {
      name: "a@",
      type: "email",
      identifier: "a@ancien.test",
    });
    const m = await recu({ db }, canal.id);

    expect(
      await indicesDActivite(db, {
        conversationId: m.conversationId,
        messageIds: [m.id],
      }),
    ).toEqual({
      boite: "ancien",
      candidates: [],
      duContact: [],
      desSujets: [],
    });
  });

  it("une boîte à une activité : elle seule, avec ses dossiers et ses instructions lues", async () => {
    const c = await decor("rg-a2@relvo.test");
    await createNote(c.db, {
      activityId: c.comptoir.id,
      name: "Devis",
      content: "Tout devis de froid se suit.",
    });
    await createNote(c.db, {
      activityId: c.coaching.id,
      name: "Séances",
      content: "Une séance annulée se reporte.",
    });
    const m = await recu(c, c.boites.seule.id);

    const indices = await indicesDActivite(c.db, {
      conversationId: m.conversationId,
      messageIds: [m.id],
    });

    expect(indices.boite).toBe("une");
    expect(indices.candidates).toEqual([
      {
        id: c.comptoir.id,
        nom: "Le Comptoir des Arènes",
        dossiers: [{ id: c.dossiers.fournisseurs.id, nom: "Fournisseurs" }],
        instructions: [
          { titre: "Devis", contenu: "Tout devis de froid se suit." },
        ],
      },
    ]);
  });

  it("une boîte partagée : ses activités dans l'ordre du dirigeant ; une boîte sans activité : toutes celles du compte", async () => {
    const c = await decor("rg-a3@relvo.test");
    const p = await recu(c, c.boites.partagee.id);
    const s = await recu(c, c.boites.sans.id, "autre@ailleurs.test");

    const partagee = await indicesDActivite(c.db, {
      conversationId: p.conversationId,
      messageIds: [p.id],
    });
    const sans = await indicesDActivite(c.db, {
      conversationId: s.conversationId,
      messageIds: [s.id],
    });

    expect(partagee.boite).toBe("partagee");
    expect(partagee.candidates.map((a) => a.nom)).toEqual([
      "Le Comptoir des Arènes",
      "Coaching",
    ]);
    expect(sans.boite).toBe("sans");
    expect(sans.candidates.map((a) => a.nom)).toEqual([
      "Le Comptoir des Arènes",
      "Coaching",
    ]);
  });

  it("le contact qui écrit, et les sujets précédents de la conversation, du plus récent", async () => {
    const c = await decor("rg-a4@relvo.test");
    const laurent = await createContact(c.db, {
      firstName: "Laurent",
      lastName: "Mercier",
      email: "laurent@froid.test",
    });
    await setContactActivities(c.db, {
      contactId: laurent.id,
      activityIds: [c.coaching.id],
    });
    const premier = await recu(c, c.boites.partagee.id);
    const ancien = await createSubject(c.db, {
      title: "Contrat d'entretien",
      activityId: c.comptoir.id,
    });
    await prisma.message.update({
      where: { id: premier.id },
      data: { subjectId: ancien.id },
    });
    const m = await recu(c, c.boites.partagee.id);

    const indices = await indicesDActivite(c.db, {
      conversationId: m.conversationId,
      messageIds: [m.id],
    });

    expect(indices.duContact).toEqual([c.coaching.id]);
    expect(indices.desSujets).toEqual([c.comptoir.id]);
  });

  it("un indice hors des activités de la boîte n'en est pas un", async () => {
    const c = await decor("rg-a5@relvo.test");
    const immo = await createActivity(c.db, {
      name: "Immobilier",
      color: "blue",
    });
    const laurent = await createContact(c.db, {
      firstName: "Laurent",
      lastName: "Mercier",
      email: "laurent@froid.test",
    });
    await setContactActivities(c.db, {
      contactId: laurent.id,
      activityIds: [immo.id],
    });
    const m = await recu(c, c.boites.partagee.id);

    const indices = await indicesDActivite(c.db, {
      conversationId: m.conversationId,
      messageIds: [m.id],
    });

    expect(indices.duContact).toEqual([]);
  });
});

describe("la lecture range dans une activité", () => {
  it("boîte à une activité : le sujet qui s'ouvre y naît, dans son dossier, même si Relvo en nomme une autre", async () => {
    const c = await decor("rg-b1@relvo.test");
    const m = await recu(c, c.boites.seule.id);

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m, { rattachement: ouvre("Fournisseurs"), activite: "Coaching" }),
    );

    expect(ecrit.activite).toEqual({ id: c.comptoir.id, preuve: "boite" });
    expect(await sujet(ecrit.subject!.id)).toEqual({
      activityId: c.comptoir.id,
      folderId: c.dossiers.fournisseurs.id,
    });
  });

  it("boîte partagée : le contenu tranche, et le dossier est celui de cette activité", async () => {
    const c = await decor("rg-b2@relvo.test");
    const m = await recu(c, c.boites.partagee.id);

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m, { rattachement: ouvre("Clients"), activite: "Coaching" }),
    );

    expect(ecrit.activite).toEqual({ id: c.coaching.id, preuve: "contenu" });
    expect(await sujet(ecrit.subject!.id)).toEqual({
      activityId: c.coaching.id,
      folderId: c.dossiers.clients.id,
    });
    // Le journal de la lecture garde la preuve.
    const [entree] = await prisma.eventLog.findMany({
      where: { accountId: c.account.id, eventType: "lecture_appliquee" },
      select: { metadata: true },
    });
    expect(entree?.metadata).toMatchObject({
      activite: { id: c.coaching.id, preuve: "contenu" },
    });
  });

  it("le dossier d'une AUTRE activité ne range pas : le sujet reste sans dossier", async () => {
    const c = await decor("rg-b3@relvo.test");
    const m = await recu(c, c.boites.partagee.id);

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m, { rattachement: ouvre("Fournisseurs"), activite: "Coaching" }),
    );

    expect(await sujet(ecrit.subject!.id)).toEqual({
      activityId: c.coaching.id,
      folderId: null,
    });
  });

  it("sans activité nommée, le chemin du dossier la dit", async () => {
    const c = await decor("rg-b4@relvo.test");
    const m = await recu(c, c.boites.partagee.id);

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m, {
        rattachement: ouvre("Coaching › Clients"),
        activite: null,
      }),
    );

    expect(ecrit.activite).toEqual({ id: c.coaching.id, preuve: "contenu" });
    expect((await sujet(ecrit.subject!.id)).folderId).toBe(
      c.dossiers.clients.id,
    );
  });

  it("le contenu ne dit rien : le contact tranche", async () => {
    const c = await decor("rg-b5@relvo.test");
    const laurent = await createContact(c.db, {
      firstName: "Laurent",
      lastName: "Mercier",
      email: "laurent@froid.test",
    });
    await setContactActivities(c.db, {
      contactId: laurent.id,
      activityIds: [c.coaching.id],
    });
    const m = await recu(c, c.boites.partagee.id);

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m, { rattachement: ouvre(), activite: null }),
    );

    expect(ecrit.activite).toEqual({ id: c.coaching.id, preuve: "contact" });
    expect((await sujet(ecrit.subject!.id)).activityId).toBe(c.coaching.id);
  });

  it("ni contenu ni contact : le dernier sujet de la conversation tranche", async () => {
    const c = await decor("rg-b6@relvo.test");
    const premier = await recu(c, c.boites.partagee.id);
    await appliquerLecture(
      c.db,
      lecture(premier, { rattachement: ouvre(), activite: "Coaching" }),
    );
    // Le dirigeant a corrigé ce contact : il ne relève plus d'aucune activité.
    const contact = await prisma.contact.findFirstOrThrow({
      where: { accountId: c.account.id },
      select: { id: true },
    });
    await setContactActivities(c.db, {
      contactId: contact.id,
      activityIds: [],
    });
    const m = await recu(c, c.boites.partagee.id);

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m, { rattachement: ouvre(), activite: null }),
    );

    expect(ecrit.activite).toEqual({ id: c.coaching.id, preuve: "sujets" });
  });

  it("aucune preuve : la première activité de la boîte — jamais un sujet sans activité", async () => {
    const c = await decor("rg-b7@relvo.test");
    const m = await recu(c, c.boites.partagee.id);

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m, { rattachement: ouvre(), activite: null }),
    );

    expect(ecrit.activite).toEqual({ id: c.comptoir.id, preuve: "ordre" });
    expect((await sujet(ecrit.subject!.id)).activityId).toBe(c.comptoir.id);
  });

  it("une boîte qui ne sert aucune activité range parmi toutes celles du compte", async () => {
    const c = await decor("rg-b8@relvo.test");
    const m = await recu(c, c.boites.sans.id);

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m, { rattachement: ouvre(), activite: "Coaching" }),
    );

    expect(ecrit.activite).toEqual({ id: c.coaching.id, preuve: "contenu" });
  });

  it("une tâche sans sujet prend l'activité tranchée", async () => {
    const c = await decor("rg-b9@relvo.test");
    const m = await recu(c, c.boites.partagee.id);

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m, { tasks: [tache("Renvoyer le RIB")], activite: "Coaching" }),
    );

    expect(ecrit.subject).toBeNull();
    expect(ecrit.activite).toEqual({ id: c.coaching.id, preuve: "contenu" });
    expect(
      await prisma.task.findUniqueOrThrow({
        where: { id: ecrit.taskIds[0]! },
        select: { activityId: true, subjectId: true },
      }),
    ).toEqual({ activityId: c.coaching.id, subjectId: null });
  });

  it("un message qui rejoint un sujet prend son activité : rien n'est tranché", async () => {
    const c = await decor("rg-b10@relvo.test");
    const existant = await createSubject(c.db, {
      title: "Contrat d'entretien",
      activityId: c.coaching.id,
    });
    const m = await recu(c, c.boites.partagee.id);

    const ecrit = await appliquerLecture(
      c.db,
      lecture(m, {
        activite: "Le Comptoir des Arènes",
        tasks: [tache("Signer le contrat")],
        rattachement: {
          vers: "sujet",
          subjectId: existant.id,
          chemin: "liaison",
          preuve: "Le même contrat d'entretien.",
          emporteActualite: false,
          rouvre: false,
          regle: false,
        },
      }),
    );

    expect(ecrit.activite).toBeNull();
    expect(
      await prisma.task.findUniqueOrThrow({
        where: { id: ecrit.taskIds[0]! },
        select: { activityId: true },
      }),
    ).toEqual({ activityId: c.coaching.id });
  });

  it("un compte sans activité range comme avant, dans l'ancien arbre", async () => {
    const account = await prisma.account.create({
      data: { email: "rg-b11@relvo.test", firstName: "A", lastName: "B" },
    });
    const db = tenantDb(account.id);
    await prisma.folder.create({
      data: {
        accountId: account.id,
        name: "Général",
        slug: "general",
        isDefault: true,
      },
    });
    const dossier = await createFolder(db, { name: "Fournisseurs" });
    const canal = await createChannel(db, {
      name: "a@",
      type: "email",
      identifier: "a@ancien.test",
    });
    const m = await recu({ db }, canal.id);

    const ecrit = await appliquerLecture(
      db,
      lecture(m, {
        rattachement: ouvre("Fournisseurs"),
        tasks: [tache("Répondre")],
      }),
    );

    expect(ecrit.activite).toBeNull();
    expect(await sujet(ecrit.subject!.id)).toEqual({
      activityId: null,
      folderId: dossier.id,
    });
  });
});

describe("le contact prend l'activité du sujet où son message est rangé", () => {
  const nomsDe = async (c: Decor) => {
    const contact = await prisma.contact.findFirstOrThrow({
      where: { accountId: c.account.id },
      select: { id: true },
    });
    return (await activitesDuContact(c.db, contact.id)).map((a) => a.name);
  };

  it("sur une boîte partagée, quand une preuve a tranché", async () => {
    const c = await decor("rg-c1@relvo.test");
    const m = await recu(c, c.boites.partagee.id);
    expect(
      await prisma.contactActivity.count({
        where: { accountId: c.account.id },
      }),
    ).toBe(0);

    await appliquerLecture(
      c.db,
      lecture(m, { rattachement: ouvre(), activite: "Coaching" }),
    );

    expect(await nomsDe(c)).toEqual(["Coaching"]);
    const [entree] = await prisma.eventLog.findMany({
      where: {
        accountId: c.account.id,
        eventType: "contact_activities_changed",
      },
      select: { description: true, actor: true },
    });
    expect(entree).toEqual({
      description: "D'après le sujet où son message est rangé.",
      actor: "ai",
    });
  });

  it("jamais d'après un rangement par défaut : il ne prouve rien", async () => {
    const c = await decor("rg-c2@relvo.test");
    const m = await recu(c, c.boites.partagee.id);

    await appliquerLecture(
      c.db,
      lecture(m, { rattachement: ouvre(), activite: null }),
    );

    expect(
      await prisma.contactActivity.count({
        where: { accountId: c.account.id },
      }),
    ).toBe(0);
  });

  it("jamais contre le dirigeant, qui a corrigé ce contact", async () => {
    const c = await decor("rg-c3@relvo.test");
    const laurent = await createContact(c.db, {
      firstName: "Laurent",
      lastName: "Mercier",
      email: "laurent@froid.test",
    });
    await setContactActivities(c.db, {
      contactId: laurent.id,
      activityIds: [c.comptoir.id],
    });
    const m = await recu(c, c.boites.partagee.id);

    await appliquerLecture(
      c.db,
      lecture(m, { rattachement: ouvre(), activite: "Coaching" }),
    );

    expect(await nomsDe(c)).toEqual(["Le Comptoir des Arènes"]);
  });

  it("la fiche née à l'ouverture d'un sujet, sur une boîte à une activité, la prend", async () => {
    const c = await decor("rg-c4@relvo.test");
    const m = await recu(c, c.boites.seule.id);

    await appliquerLecture(c.db, lecture(m, { rattachement: ouvre() }));

    expect(await nomsDe(c)).toEqual(["Le Comptoir des Arènes"]);
  });
});

describe("getLectureAccount dans le monde des activités", () => {
  it("les dossiers d'une activité ne sont pas « les dossiers du compte » : ils se lisent avec elle", async () => {
    const c = await decor("rg-d1@relvo.test");
    const general = await prisma.folder.findFirstOrThrow({
      where: { accountId: c.account.id, isDefault: true },
      select: { id: true },
    });
    await createNote(c.db, {
      folderId: general.id,
      name: "Urgences",
      content: "Le froid presse.",
    });
    await createNote(c.db, {
      activityId: c.comptoir.id,
      name: "Devis",
      content: "Tout devis de froid se suit.",
    });

    const compte = await getLectureAccount(c.db, c.account.id);

    expect(compte.domaines).toEqual([]);
    expect(compte.instructionsDossiers).toEqual([]);
    expect(compte.instructionsGenerales).toEqual([
      { titre: "Urgences", contenu: "Le froid presse." },
    ]);
  });
});
