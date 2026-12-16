import { describe, expect, it } from "vitest";
import {
  ChannelType,
  appliquerLecture,
  cleNumero,
  createContact,
  createSubject,
  extendSubjectToConversation,
  filDirectDuNumero,
  getConversationThread,
  ingestInboundWhatsApp,
  listConversationItems,
  memeNumero,
  numeroCanonique,
  prisma,
  resoudrePersonne,
  searchMessages,
  tenantDb,
  trouverContactParNumero,
  trouverPersonnes,
} from "../src/index";

// UN NUMÉRO SE COMPARE PAR SES CHIFFRES (PITFALLS #89). Le dirigeant écrit
// « 06 12 34 56 78 » sur la fiche, la messagerie livre « +33612345678 » :
// c'est la même personne, à la réception, à l'affichage, dans l'échange et
// quand un sujet s'ouvre.

const il_y_a = (minutes: number) => new Date(Date.now() - minutes * 60_000);

async function compte(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Mamadou", lastName: "Diallo" },
  });
  await prisma.folder.create({
    data: {
      accountId: account.id,
      name: "Général",
      slug: "general",
      isDefault: true,
    },
  });
  const whatsapp = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "WhatsApp",
      type: "whatsapp",
      identifier: "+33600000000",
    },
  });
  return { account, whatsapp, db: tenantDb(account.id) };
}

let n = 0;
async function recu(
  c: Awaited<ReturnType<typeof compte>>,
  senderRaw: string,
  content: string,
  plus: { fil?: string; nom?: string; minutes?: number } = {},
) {
  n++;
  const { message } = await ingestInboundWhatsApp(c.db, {
    channelId: c.whatsapp.id,
    externalId: `tel-${n}`,
    externalThreadId: plus.fil ?? "chat-yass",
    senderRaw,
    senderName: plus.nom ?? null,
    content,
    receivedAt: il_y_a(plus.minutes ?? 5),
  });
  return message;
}

describe("la clé d'un numéro", () => {
  it("une seule clé pour toutes les écritures du même numéro", () => {
    for (const ecriture of [
      "+33612345678",
      "0612345678",
      "06.12.34.56.78",
      "06 12 34 56 78",
      "06-12-34-56-78",
      "+33 6 12 34 56 78",
      "+33 (0)6 12 34 56 78",
      "0033612345678",
      "33612345678",
      "33612345678@s.whatsapp.net",
      "  +33612345678 ",
    ]) {
      expect(cleNumero(ecriture), ecriture).toBe("33612345678");
    }
    expect(memeNumero("06.12.34.56.78", "+33612345678")).toBe(true);
    expect(numeroCanonique("06 12 34 56 78")).toBe("+33612345678");
  });

  it("un numéro étranger garde son indicatif, deux numéros restent deux numéros", () => {
    expect(cleNumero("+32 470 12 34 56")).toBe("32470123456");
    expect(cleNumero("+1 (415) 555-0132")).toBe("14155550132");
    expect(memeNumero("0612345678", "0612345679")).toBe(false);
    expect(memeNumero("+33612345678", "+32612345678")).toBe(false);
  });

  it("ce qui n'est pas un numéro n'a pas de clé", () => {
    for (const brut of [
      null,
      "",
      "karim@sogood.fr",
      "123456789@lid",
      "Karim Benali",
      "12",
      "poste 12",
    ]) {
      expect(cleNumero(brut), String(brut)).toBeNull();
    }
    expect(memeNumero(null, null)).toBe(false);
  });
});

describe("la fiche et le fil d'une même personne se reconnaissent", () => {
  it("à la réception : un message de « +336… » rejoint la fiche écrite « 06 12… », primaire ou secondaire", async () => {
    const c = await compte("tel-reception@relvo.test");
    const yass = await createContact(c.db, {
      firstName: "Yass",
      lastName: "Dada Drinks",
      phone: "06 12 34 56 78",
      additionalPhones: ["07.11.22.33.44"],
      sourceActor: "user",
    });
    const m1 = await recu(c, "+33612345678", "Bonjour");
    const m2 = await recu(c, "+33711223344", "Mon autre numéro", {
      fil: "chat-yass-2",
    });
    expect(m1.senderContactId).toBe(yass.id);
    expect(m2.senderContactId).toBe(yass.id);
    expect(await trouverContactParNumero(c.db, "0033612345678")).toEqual({
      id: yass.id,
    });
    expect(await trouverContactParNumero(c.db, "+33600000001")).toBeNull();
  });

  it("quand deux fiches portent le numéro, celle que le dirigeant a vérifiée l'emporte", async () => {
    const c = await compte("tel-deux-fiches@relvo.test");
    await createContact(c.db, {
      lastName: "Yass Dada",
      phone: "+33612345678",
      sourceActor: "ai",
    });
    const verifiee = await createContact(c.db, {
      firstName: "Yass",
      lastName: "Dada Drinks",
      phone: "0612345678",
      sourceActor: "user",
    });
    expect(await trouverContactParNumero(c.db, "06 12 34 56 78")).toEqual({
      id: verifiee.id,
    });
  });

  it("à l'affichage : un fil arrivé AVANT la fiche prend son nom, dans la liste et sur la page", async () => {
    const c = await compte("tel-affichage@relvo.test");
    const m = await recu(c, "+33612345678", "Bonjour", { nom: "Yass Dada" });
    expect(m.senderContactId).toBeNull();
    const yass = await createContact(c.db, {
      firstName: "Yass",
      lastName: "Dada Drinks",
      phone: "06.12.34.56.78",
      sourceActor: "user",
    });
    const liste = await listConversationItems(c.db, { filter: "all" });
    expect(liste.items[0]).toMatchObject({
      contactId: yass.id,
      interlocutorName: "Yass Dada Drinks",
    });
    const fil = await getConversationThread(c.db, m.conversationId);
    expect(fil.contactId).toBe(yass.id);
  });

  it("dans l'échange : la fiche saisie à la main et l'expéditeur du fil sont UNE personne, et ses messages WhatsApp se trouvent", async () => {
    const c = await compte("tel-echange@relvo.test");
    // Le fil d'abord, sans fiche ; la fiche ensuite, écrite à la française.
    const m = await recu(
      c,
      "+33612345678",
      "Peux-tu confirmer le règlement ?",
      {
        nom: "Yass Dada",
      },
    );
    await createContact(c.db, {
      firstName: "Yass",
      lastName: "Dada Drinks",
      company: "Dada Drinks",
      phone: "0612345678",
      sourceActor: "user",
    });

    const personnes = await trouverPersonnes(c.db, {
      accountId: c.account.id,
      nom: "Yass Dada",
    });
    expect(personnes).toHaveLength(1);
    expect(personnes[0]).toMatchObject({ nom: "Yass Dada Drinks" });

    const r = await resoudrePersonne(c.db, {
      accountId: c.account.id,
      nom: "Yass Dada Drinks",
    });
    expect(r.personne).not.toBeNull();
    const trouves = await searchMessages(c.db, {
      accountId: c.account.id,
      personne: r.personne,
      canal: "whatsapp",
    });
    expect(trouves.map((t) => t.id)).toEqual([m.id]);

    // Un numéro dit à sa façon désigne la même fiche.
    const parNumero = await resoudrePersonne(c.db, {
      accountId: c.account.id,
      nom: "06 12 34 56 78",
    });
    expect(parNumero.personne?.nom).toBe("Yass Dada Drinks");
  });

  it("le fil direct d'un numéro se retrouve, et un sujet s'y étend sans ouvrir un second fil", async () => {
    const c = await compte("tel-fil@relvo.test");
    const m = await recu(c, "+33612345678", "Bonjour");
    expect(await filDirectDuNumero(c.db, "06 12 34 56 78")).toEqual({
      id: m.conversationId,
    });
    expect(await filDirectDuNumero(c.db, "06 00 00 00 01")).toBeNull();

    const yass = await createContact(c.db, {
      lastName: "Yass",
      phone: "0612345678",
      sourceActor: "user",
    });
    const sujet = await createSubject(c.db, { title: "Règlement de la dette" });
    const r = await extendSubjectToConversation(c.db, {
      subjectId: sujet.id,
      contactId: yass.id,
      channelType: ChannelType.whatsapp,
    });
    expect(r.created).toBe(false);
    expect(r.conversation.id).toBe(m.conversationId);
    expect(
      await prisma.conversation.count({
        where: { accountId: c.account.id, type: "whatsapp_direct" },
      }),
    ).toBe(1);
  });

  it("quand un sujet s'ouvre : la fiche saisie entre-temps est reprise, Relvo n'en crée pas une seconde", async () => {
    const c = await compte("tel-lecture@relvo.test");
    const m = await recu(c, "+33612345678", "On règle fin décembre ?", {
      nom: "Yass Dada",
    });
    const yass = await createContact(c.db, {
      firstName: "Yass",
      lastName: "Dada Drinks",
      phone: "06 12 34 56 78",
      sourceActor: "user",
    });
    const r = await appliquerLecture(c.db, {
      conversationId: m.conversationId,
      messageIds: [m.id],
      nature: "professional",
      forte: false,
      lienActualite: null,
      rattachement: {
        vers: "nouveau",
        title: "Règlement de la dette",
        folderName: "Général",
        critere: "urgence",
        procheDeId: null,
        emporteActualite: false,
      },
      actualite: null,
      resumeSujet: "Il demande le règlement fin décembre.",
      tasks: [],
      completedTaskIds: [],
      obsoleteTaskIds: [],
      rienASur: false,
      proposal: null,
    });
    expect(
      await prisma.contact.count({ where: { accountId: c.account.id } }),
    ).toBe(1);
    const sujet = await prisma.subject.findUniqueOrThrow({
      where: { id: r.subject!.id },
    });
    expect(sujet.contactIds).toEqual([yass.id]);
    expect(
      (
        await prisma.conversation.findUniqueOrThrow({
          where: { id: m.conversationId },
        })
      ).contactId,
    ).toBe(yass.id);
  });
});
