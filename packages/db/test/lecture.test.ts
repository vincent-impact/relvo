import { describe, expect, it } from "vitest";
import {
  createFolder,
  createSubject,
  getLectureAccount,
  ingestInboundEmail,
  ingestInboundWhatsApp,
  listLectureSubjects,
  prisma,
  tenantDb,
  updateFolder,
  updateSubjectStatus,
} from "../src/index";

// LE COMPTE TEL QUE LA LECTURE LE LIT (M31.2) — la partie fixe de l'appel :
// le dirigeant, ses boîtes actives, son secteur, ses dossiers par leur chemin.
// Rien de ce qui change avec le courrier n'y entre, et deux lectures du même
// compte rendent la même chose : c'est ce qui la laisse relire en cache.

async function makeAccount(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Mam's", lastName: "Diallo", sectors: ["food"] },
  });
  await prisma.folder.create({
    data: {
      accountId: account.id,
      name: "Général",
      slug: "general",
      isDefault: true,
    },
  });
  return { account, db: tenantDb(account.id) };
}

async function canal(
  accountId: string,
  type: "email" | "whatsapp",
  identifier: string,
  isActive = true,
) {
  return prisma.channel.create({
    data: { accountId, name: identifier, type, identifier, isActive },
  });
}

describe("getLectureAccount", () => {
  it("rend le dirigeant, ses boîtes actives et ses dossiers par leur chemin, en ordre d'arbre", async () => {
    const { account, db } = await makeAccount("lecture-compte@relvo.test");
    const fournisseurs = await createFolder(db, {
      name: "Fournisseurs",
      description: "Achats et livraisons",
    });
    await createFolder(db, {
      name: "Sauces du Sud",
      parentId: fournisseurs.id,
    });
    await createFolder(db, { name: "Clients" });
    const ancien = await createFolder(db, { name: "Ancien" });
    await updateFolder(db, ancien.id, { isActive: false });
    await canal(account.id, "whatsapp", "+33600000000");
    await canal(account.id, "email", "epinay@relvo.test");
    await canal(account.id, "email", "fermee@relvo.test", false);

    const compte = await getLectureAccount(db, account.id);
    expect(compte).toEqual({
      dirigeant: "Mam's Diallo",
      entreprise: null,
      messageries: ["+33600000000", "epinay@relvo.test"],
      secteurs: ["food"],
      domaines: [
        { nom: "Clients", description: null },
        { nom: "Fournisseurs", description: "Achats et livraisons" },
        { nom: "Fournisseurs › Sauces du Sud", description: null },
      ],
    });
    // Deux lectures du même compte : la même partie fixe, à l'octet.
    expect(await getLectureAccount(db, account.id)).toEqual(compte);
  });

  it("ne lit que le compte du client donné", async () => {
    const a = await makeAccount("lecture-a@relvo.test");
    const b = await makeAccount("lecture-b@relvo.test");
    await createFolder(a.db, { name: "Chantiers" });
    await canal(a.account.id, "email", "a@relvo.test");
    await canal(b.account.id, "email", "b@relvo.test");

    const compte = await getLectureAccount(b.db, b.account.id);
    expect(compte.domaines).toEqual([]);
    expect(compte.messageries).toEqual(["b@relvo.test"]);
  });
});

// LES SUJETS OÙ LA LIAISON CHERCHE (M31.5) — ce que le code compare pour
// proposer des candidats : les adresses et les contacts des conversations qui
// portent chaque sujet, les objets de ses e-mails, la date de son dernier
// message. Jamais un sujet fermé, jamais une adresse du compte.

const KARIM = "karim.benali@sauces-du-sud.exemple.fr";
const QUAI = "quai@transports-occitans.exemple.fr";
const il_y_a = (jours: number, minutes = 0) =>
  new Date(Date.now() - jours * 86_400_000 + minutes * 60_000);

/** Range un message dans un sujet — le montage du test, pas un geste du produit. */
async function ranger(messageId: string, subjectId: string) {
  await prisma.message.update({
    where: { id: messageId },
    data: { subjectId },
  });
}

describe("listLectureSubjects", () => {
  it("rend, pour chaque sujet ouvert ou validé, ce que la liaison compare", async () => {
    const { account, db } = await makeAccount("liaison-sujets@relvo.test");
    const boite = await canal(account.id, "email", "epinay@relvo.test");
    const whatsapp = await canal(account.id, "whatsapp", "+33600000000");
    const contact = await prisma.contact.create({
      data: {
        accountId: account.id,
        firstName: "Karim",
        lastName: "Benali",
        sourceActor: "user",
      },
    });
    const palette = await createSubject(db, {
      title: "Palette bloquée à Narbonne",
    });
    const tarifs = await createSubject(db, { title: "Tarifs 2027" });
    const ferme = await createSubject(db, { title: "Ancien litige" });

    // Un fil à plusieurs : le quai écrit, Karim et la boîte du compte en copie.
    const premier = await ingestInboundEmail(db, {
      channelId: boite.id,
      externalId: "e-1",
      senderRaw: QUAI,
      recipients: ["Epinay@relvo.test", KARIM],
      subjectLine: "BL manquant, palette Narbonne",
      content: "Il nous manque le BL signé.",
      receivedAt: il_y_a(3),
    });
    const reponse = await ingestInboundEmail(db, {
      channelId: boite.id,
      externalId: "e-2",
      senderRaw: KARIM,
      recipients: ["epinay@relvo.test", QUAI],
      subjectLine: "RE: BL manquant, palette Narbonne",
      content: "Je relance.",
      receivedAt: il_y_a(2),
    });
    // Karim, sur WhatsApp, dans le même sujet : un contact enregistré.
    const vocal = await ingestInboundWhatsApp(db, {
      channelId: whatsapp.id,
      externalId: "w-1",
      externalThreadId: "chat-karim",
      senderRaw: "33611111111@s.whatsapp.net",
      content: "La palette part demain.",
      receivedAt: il_y_a(1),
    });
    await prisma.conversation.update({
      where: { id: vocal.message.conversationId },
      data: { contactId: contact.id },
    });
    // Un groupe WhatsApp porte aussi le sujet : il ne donne aucune adresse.
    const groupe = await ingestInboundWhatsApp(db, {
      channelId: whatsapp.id,
      externalId: "w-2",
      externalThreadId: "chat-groupe",
      senderRaw: "33622222222@s.whatsapp.net",
      isGroup: true,
      content: "Qui récupère la palette ?",
      receivedAt: il_y_a(1, 30),
    });
    for (const m of [premier, reponse, vocal, groupe]) {
      await ranger(m.message.id, palette.id);
    }
    // Un message d'un sujet fermé, et un message sans sujet : ni l'un ni l'autre ne compte.
    const vieux = await ingestInboundEmail(db, {
      channelId: boite.id,
      externalId: "e-3",
      senderRaw: "litige@exemple.fr",
      subjectLine: "Litige",
      content: "Clos.",
      receivedAt: il_y_a(40),
    });
    await ranger(vieux.message.id, ferme.id);
    await updateSubjectStatus(db, ferme.id, "closed");
    // La palette a été ouverte il y a dix jours : ses messages sont plus récents.
    await prisma.subject.update({
      where: { id: palette.id },
      data: { openedAt: il_y_a(10) },
    });
    await updateSubjectStatus(db, tarifs.id, "validated");

    const sujets = await listLectureSubjects(db, account.id);
    expect(sujets.map((s) => s.title)).toEqual([
      "Palette bloquée à Narbonne",
      "Tarifs 2027",
    ]);
    const [p, t] = sujets;
    expect(p).toMatchObject({
      id: palette.id,
      reference: palette.reference,
      status: "open",
      summary: "",
      // Les deux tiers du fil et le numéro de Karim — jamais la boîte du compte, jamais le groupe.
      adresses: ["33611111111@s.whatsapp.net", KARIM, QUAI],
      contacts: [contact.id],
      // Du plus ancien au plus récent, tels qu'ils ont été reçus.
      objets: [
        "BL manquant, palette Narbonne",
        "RE: BL manquant, palette Narbonne",
      ],
    });
    // Son dernier message : celui du groupe.
    expect(p!.dernierAt.getTime()).toBe(groupe.message.receivedAt!.getTime());
    // Un sujet sans message : rien à comparer, et il a bougé à son ouverture.
    expect(t).toMatchObject({
      status: "validated",
      adresses: [],
      contacts: [],
      objets: [],
    });
    expect(t!.dernierAt.getTime()).toBe(tarifs.openedAt.getTime());
  });

  it("ne lit que les sujets du compte donné, et rien quand il n'en a pas", async () => {
    const a = await makeAccount("liaison-a@relvo.test");
    const b = await makeAccount("liaison-b@relvo.test");
    await createSubject(a.db, { title: "Chantier Dupont" });
    expect(await listLectureSubjects(b.db, b.account.id)).toEqual([]);
    expect(await listLectureSubjects(a.db, a.account.id)).toHaveLength(1);
  });
});
