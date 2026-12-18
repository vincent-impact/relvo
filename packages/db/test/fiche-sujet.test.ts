import { describe, expect, it } from "vitest";
import { Actor, ChannelType } from "../src/generated/prisma/enums";
import {
  EVENT_TYPES,
  completeContact,
  completeContactByRelvo,
  isPlaceholderName,
  nomProlonge,
  createNote,
  ingestInboundEmail,
  loadSubjectSheet,
  prisma,
  setNoteActive,
  tenantDb,
  texteDuSujet,
  updateSubject,
} from "../src/index";
import { ouvrirSujetSurMessage } from "./gestes";

// LA FICHE D'UN SUJET, telle que Relvo la relit avant de rédiger un brouillon
// ou de répondre dans l'échange — et ce qu'il a le droit d'écrire sur la fiche
// d'un contact. On verrouille : la projection charge les connaissances LUES du
// compte et du dossier, rien des autres dossiers ; un contact vérifié n'est
// jamais réécrit ; un nom provisoire se complète quel que soit le statut.

async function makeAccount(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Mam's", lastName: "Crousty", sectors: ["food"] },
  });
  const db = tenantDb(account.id);
  const general = await db.folder.create({
    data: { name: "Général", slug: "general", isDefault: true },
  });
  const fournisseurs = await db.folder.create({
    data: {
      name: "Fournisseurs",
      slug: "fournisseurs",
      description: "Achats et livraisons",
      parentId: general.id,
    },
  });
  const rh = await db.folder.create({
    data: { name: "RH", slug: "rh", parentId: general.id },
  });
  const channel = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "Boîte email",
      type: ChannelType.email,
      identifier: email,
    },
  });
  return { account, db, general, fournisseurs, rh, channel };
}

function mail(
  db: ReturnType<typeof tenantDb>,
  channelId: string,
  externalId: string,
  overrides: Partial<Parameters<typeof ingestInboundEmail>[1]> = {},
) {
  return ingestInboundEmail(db, {
    channelId,
    externalId,
    senderRaw: "karim@sogood.fr",
    senderName: "Karim Benali",
    subjectLine: "Rupture sauce blanche",
    content:
      "Bonjour, la sauce blanche est en rupture, on remplace par SB-210 ? Retour avant jeudi.",
    receivedAt: new Date("2026-09-10T08:00:00Z"),
    ...overrides,
  });
}

/** Un sujet ouvert sur un fil e-mail, et le contact que le fil a fait naître. */
async function sujetOuvert(
  db: ReturnType<typeof tenantDb>,
  channelId: string,
  folderId: string | null,
  overrides: Partial<Parameters<typeof ingestInboundEmail>[1]> = {},
) {
  const { message } = await mail(
    db,
    channelId,
    `e-${Math.random()}`,
    overrides,
  );
  const sujet = await ouvrirSujetSurMessage(db, message.id, {
    title: "Rupture sauce blanche — remplacement proposé",
    folderId,
  });
  const { contactIds } = await db.subject.findFirstOrThrow({
    where: { id: sujet.id },
    select: { contactIds: true },
  });
  return {
    message,
    subjectId: sujet.id,
    reference: sujet.reference,
    contactId: contactIds[0] ?? null,
  };
}

describe("la fiche d'un sujet", () => {
  it("charge les connaissances lues du compte et du dossier, le sujet, son fil et son contact", async () => {
    const { db, general, fournisseurs, rh, channel } =
      await makeAccount("a@test.fr");

    // Connaissances : une instruction générale lue, une écartée ; une
    // instruction et un document dans le dossier ; une instruction ailleurs.
    await createNote(db, {
      folderId: general.id,
      name: "Ton des réponses",
      content: "Tutoyer les fournisseurs habituels.",
    });
    const ecartee = await createNote(db, {
      folderId: general.id,
      name: "Ancienne consigne",
      content: "Périmée.",
    });
    await setNoteActive(db, ecartee.id, false);
    await createNote(db, {
      folderId: fournisseurs.id,
      name: "Remplacements",
      content: "Toujours demander le bon de livraison prévisionnel.",
    });
    await db.knowledgeDocument.create({
      data: {
        folderId: fournisseurs.id,
        kind: "file",
        name: "Contrat SoGood.pdf",
        aiLabel: "contrat",
        aiSummary: "Contrat cadre, délais de livraison 48 h.",
        createdByActor: Actor.user,
      },
    });
    await createNote(db, { folderId: rh.id, name: "Plannings", content: "…" });

    const { subjectId, reference } = await sujetOuvert(
      db,
      channel.id,
      fournisseurs.id,
    );
    const p = await loadSubjectSheet(db, subjectId);

    // Le compte : les instructions générales LUES, sans liste de sujets ouverts.
    expect(p.compte.dirigeant).toBe("Mam's Crousty");
    expect(p.compte.instructionsGenerales).toEqual([
      {
        titre: "Ton des réponses",
        contenu: "Tutoyer les fournisseurs habituels.",
      },
    ]);

    // Le dossier : ses instructions et ses documents, rien des autres dossiers.
    expect(p.domaine).toMatchObject({
      nom: "Fournisseurs",
      description: "Achats et livraisons",
      instructions: [
        {
          titre: "Remplacements",
          contenu: "Toujours demander le bon de livraison prévisionnel.",
        },
      ],
      documents: [
        {
          nom: "Contrat SoGood.pdf",
          etiquette: "contrat",
          resume: "Contrat cadre, délais de livraison 48 h.",
        },
      ],
    });

    // Le sujet, son fil, le contact reconnu.
    expect(p.sujet).toMatchObject({
      reference,
      titre: "Rupture sauce blanche — remplacement proposé",
      domaine: "Fournisseurs",
      statut: "ouvert",
      priorite: "normal",
      enAttente: false,
      situation: {
        attente: null,
        echeance: null,
      },
      resume: null,
      taches: [],
      contacts: [{ nom: "Karim Benali", entreprise: null, role: null }],
    });
    expect(p.sujet.messages).toHaveLength(1);
    expect(p.sujet.messages[0]).toMatchObject({
      expediteur: "Karim Benali <karim@sogood.fr>",
      objet: "Rupture sauce blanche",
      sens: "entrant",
      piecesJointes: [],
    });
    expect(p.contact).toMatchObject({
      nom: "Karim Benali",
      role: null,
      sujetsOuverts: [],
      derniersValides: [],
      antecedentsTri: [],
    });

    // Un seul texte (M40.2) : celui de Relvo, tant que l'utilisateur n'a pas
    // écrit le sien ; le sien le remplace dans ce que Relvo relit du sujet.
    await prisma.subject.update({
      where: { id: subjectId },
      data: { summary: "Rupture annoncée, remplacement proposé." },
    });
    expect((await loadSubjectSheet(db, subjectId)).sujet.resume).toBe(
      "Rupture annoncée, remplacement proposé.",
    );
    await updateSubject(db, subjectId, {
      description: "On passe à la SB-210.",
    });
    expect((await loadSubjectSheet(db, subjectId)).sujet.resume).toBe(
      "On passe à la SB-210.",
    );
    // Des blancs ne sont pas un texte.
    expect(texteDuSujet({ description: "  ", summary: null })).toBeNull();
  });

  it("sans dossier, pas de couche de dossier ; sans contact, pas de fiche contact", async () => {
    const { db, channel } = await makeAccount("b@test.fr");
    const { subjectId } = await sujetOuvert(db, channel.id, null);
    const p = await loadSubjectSheet(db, subjectId);
    expect(p.domaine).toBeNull();

    await db.subject.updateMany({
      where: { id: subjectId },
      data: { contactIds: [] },
    });
    const p2 = await loadSubjectSheet(db, subjectId);
    expect(p2.contact).toBeNull();
    expect(p2.sujet.contacts).toEqual([]);
  });
});

describe("ce que Relvo écrit sur la fiche d'un contact (04 §10)", () => {
  it("complète la fiche automatique — identité, entreprise, rôle —, journalisé", async () => {
    const { db, fournisseurs, channel } = await makeAccount("c@test.fr");
    const { contactId } = await sujetOuvert(db, channel.id, fournisseurs.id);
    await db.contact.updateMany({
      where: { id: contactId! },
      data: { status: "auto" },
    });

    const r = await completeContactByRelvo(db, contactId, {
      firstName: "Karim",
      lastName: "Benali",
      company: "SoGood Distribution",
      role: "supplier",
    });
    expect(r).toEqual({ id: contactId, fields: ["company", "role"] });
    expect(
      await db.contact.findFirstOrThrow({ where: { id: contactId! } }),
    ).toMatchObject({
      firstName: "Karim",
      lastName: "Benali",
      company: "SoGood Distribution",
      role: "supplier",
      status: "auto",
    });
    const complete = await db.eventLog.findFirstOrThrow({
      where: { eventType: EVENT_TYPES.contactUpdated, actor: Actor.ai },
    });
    expect(complete.title).toBe("Contact « Karim Benali » complété par Relvo");
  });

  it("ne REMPLACE jamais un nom : le nom lu dans un message transféré n'est pas celui de l'expéditeur", async () => {
    const { db, fournisseurs, channel } = await makeAccount("renomme@test.fr");
    const { contactId } = await sujetOuvert(db, channel.id, fournisseurs.id);
    await db.contact.updateMany({
      where: { id: contactId! },
      data: { status: "auto", company: "SoGood" },
    });
    // La fiche est celle de Karim Benali. Il transfère l'e-mail d'une autre
    // personne : le modèle lit SA signature à elle.
    const r = await completeContactByRelvo(db, contactId, {
      firstName: "Julie",
      lastName: "Martin",
      company: "Autre société",
      role: "customer",
    });
    // Le rôle seul a bougé : ni le nom, ni l'entreprise.
    expect(r).toEqual({ id: contactId, fields: ["role"] });
    expect(
      await db.contact.findFirstOrThrow({ where: { id: contactId! } }),
    ).toMatchObject({
      firstName: "Karim",
      lastName: "Benali",
      company: "SoGood",
      role: "customer",
    });
  });

  it("PROLONGE un nom : « Karim » devient « Karim Benali », jamais l'inverse", async () => {
    const { db, fournisseurs, channel } = await makeAccount("prolonge@test.fr");
    const { contactId } = await sujetOuvert(db, channel.id, fournisseurs.id);
    await db.contact.updateMany({
      where: { id: contactId! },
      data: { status: "auto", firstName: null, lastName: "Karim" },
    });
    const lu = { company: null, role: "supplier" as const };
    const r = await completeContactByRelvo(db, contactId, {
      ...lu,
      firstName: "Karim",
      lastName: "Bénali",
    });
    expect(r?.fields).toEqual(["lastName", "firstName", "role"]);
    // Un nom plus court, ou le même autrement écrit, ne change rien.
    expect(
      await completeContactByRelvo(db, contactId, {
        ...lu,
        firstName: null,
        lastName: "Benali",
      }),
    ).toBeNull();
    expect(
      await db.contact.findFirstOrThrow({ where: { id: contactId! } }),
    ).toMatchObject({ firstName: "Karim", lastName: "Bénali" });

    expect(
      nomProlonge(
        { firstName: "Insaf", lastName: "Rezzoug" },
        { firstName: "Radoine", lastName: "Bachari" },
      ),
    ).toBe(false);
    expect(
      nomProlonge(
        { firstName: null, lastName: "SOGOOD" },
        { firstName: "Karim", lastName: "Benali" },
      ),
    ).toBe(false);
    expect(
      nomProlonge(
        { firstName: null, lastName: "karim" },
        { firstName: "Karim", lastName: "Benali" },
      ),
    ).toBe(true);
    // Dans toute écriture : un nom en arabe a des mots, comme un autre.
    expect(
      nomProlonge(
        { firstName: null, lastName: "كريم" },
        { firstName: "كريم", lastName: "بن علي" },
      ),
    ).toBe(true);
    expect(
      nomProlonge(
        { firstName: null, lastName: "كريم" },
        { firstName: "Karim", lastName: "Benali" },
      ),
    ).toBe(false);
  });

  it("un signe seul n'est pas un nom : Relvo pose celui qu'il lit", async () => {
    const { db, fournisseurs, channel } = await makeAccount("signe@test.fr");
    const { contactId } = await sujetOuvert(db, channel.id, fournisseurs.id);
    await db.contact.updateMany({
      where: { id: contactId! },
      data: { status: "auto", firstName: null, lastName: "." },
    });
    expect(isPlaceholderName({ firstName: null, lastName: "." })).toBe(true);
    expect(isPlaceholderName({ firstName: null, lastName: "~ 🌸" })).toBe(true);
    expect(isPlaceholderName({ firstName: null, lastName: "Karim" })).toBe(
      false,
    );
    const r = await completeContactByRelvo(db, contactId, {
      firstName: "Karim",
      lastName: "Benali",
      company: null,
      role: "supplier",
    });
    expect(r?.fields).toContain("lastName");
    expect(
      await db.contact.findFirstOrThrow({ where: { id: contactId! } }),
    ).toMatchObject({ firstName: "Karim", lastName: "Benali" });
  });

  it("un contact vérifié n'est jamais réécrit : le rôle seulement, s'il est vide", async () => {
    const { db, fournisseurs, channel } = await makeAccount("f@test.fr");
    const { contactId } = await sujetOuvert(db, channel.id, fournisseurs.id);
    await completeContact(db, contactId!, { company: "SoGood" });

    const r = await completeContactByRelvo(db, contactId, {
      firstName: "K.",
      lastName: "Ben Ali",
      company: "Autre société",
      role: "supplier",
    });
    expect(r).toEqual({ id: contactId, fields: ["role"] });
    expect(
      await db.contact.findFirstOrThrow({ where: { id: contactId! } }),
    ).toMatchObject({
      firstName: "Karim",
      lastName: "Benali",
      company: "SoGood",
      role: "supplier",
      status: "complete",
    });

    // Un rôle déjà écrit sur une fiche vérifiée ne bouge plus.
    expect(
      await completeContactByRelvo(db, contactId, {
        firstName: null,
        lastName: null,
        company: null,
        role: "customer",
      }),
    ).toBeNull();
  });

  it("rien n'est écrit sans contact — un groupe, par exemple", async () => {
    const { db } = await makeAccount("g@test.fr");
    expect(
      await completeContactByRelvo(db, null, {
        firstName: "Karim",
        lastName: "Benali",
        company: null,
        role: "supplier",
      }),
    ).toBeNull();
  });

  it("un nom provisoire se complète depuis la signature quel que soit le statut, et l'adresse qui tenait lieu de nom devient son e-mail (05 §1.3)", async () => {
    const { db, fournisseurs, channel } = await makeAccount("prov@test.fr");
    // Un expéditeur sans nom d'affichage : l'adresse tient lieu de nom.
    const { subjectId, contactId } = await sujetOuvert(
      db,
      channel.id,
      fournisseurs.id,
      {
        senderRaw: "vinz.chollet@gmail.com",
        senderName: null,
        content:
          "Devis à 480 € HT.\n\nSophie Garnier\nMaintenance Sud — 06 12 34 56 78",
      },
    );
    const avant = await db.contact.findFirstOrThrow({
      where: { id: contactId! },
    });
    expect(avant.lastName).toBe("vinz.chollet@gmail.com");
    expect(avant.email).toBe("vinz.chollet@gmail.com");
    // Même vérifiée à la main, une fiche dont le nom est une adresse reste à compléter.
    await db.contact.updateMany({
      where: { id: avant.id },
      data: { status: "complete", email: null },
    });
    expect((await loadSubjectSheet(db, subjectId)).contact?.nomProvisoire).toBe(
      true,
    );

    const r = await completeContactByRelvo(db, contactId, {
      firstName: "Sophie",
      lastName: "Garnier",
      company: "Maintenance Sud",
      role: "supplier",
      phone: "06 12 34 56 78",
      email: null,
    });
    expect(r?.fields).toEqual([
      "email",
      "lastName",
      "firstName",
      "company",
      "role",
      "phone",
    ]);
    expect(
      await db.contact.findFirstOrThrow({ where: { id: avant.id } }),
    ).toMatchObject({
      firstName: "Sophie",
      lastName: "Garnier",
      company: "Maintenance Sud",
      phone: "06 12 34 56 78",
      email: "vinz.chollet@gmail.com",
      status: "complete",
    });
    expect((await loadSubjectSheet(db, subjectId)).contact?.nomProvisoire).toBe(
      false,
    );
  });
});
