import { describe, expect, it } from "vitest";
import {
  ChannelType,
  ETAPES,
  EVENT_TYPES,
  LECTURE_A_VOIR,
  bilanDeLecture,
  cleDeLaQuestion,
  countEchangesEnAttente,
  createTask,
  lectureEstFinie,
  lireDeuxSemainesDePlus,
  poserFinDeLecture,
  prisma,
  recevoirEmailEntrant,
  regrouperEchangesRelvo,
  requestChannelCatchup,
  resteDuCourrierAvant,
  semainesLues,
  tenantDb,
  texteDeLAnnonce,
  voirLAnnonceDeLecture,
} from "../src/index";

// LA FIN D'UNE LECTURE (M46.6, 05 §11.11) : Relvo ANNONCE ce qu'il y a à faire
// — les tâches qu'il a relevées dans cette boîte et qui restent à faire —, ou
// ne dit rien ; l'annonce porte le badge, l'ouvrir la clôt ; « deux semaines
// de plus » ne s'offre que s'il reste du courrier à aller chercher.

const JOUR = 86_400_000;
const ilYA = (jours: number, depuis = Date.now()) =>
  new Date(depuis - jours * JOUR);

let n = 0;
async function compte() {
  n += 1;
  const email = `contact-${n}-${Date.now()}@lecture.test`;
  const account = await prisma.account.create({
    data: { email, firstName: "Mam's", lastName: "Crousty" },
  });
  const boite = await prisma.channel.create({
    data: {
      accountId: account.id,
      name: "Boîte",
      type: ChannelType.email,
      identifier: email,
    },
  });
  const db = tenantDb(account.id);
  const lecture = await requestChannelCatchup(db, {
    channelId: boite.id,
    since: ilYA(14),
  });
  return { account, boite, moi: email, db, lecture };
}
type Compte = Awaited<ReturnType<typeof compte>>;

const finir = (c: Compte, data: Record<string, unknown> = {}) =>
  prisma.channelCatchup.update({
    where: { id: c.lecture.id },
    data: {
      status: "done",
      stopReason: "courrier-epuise",
      finishedAt: new Date(),
      messagesImported: 212,
      subjectsOpened: 5,
      conversationsIgnored: 31,
      ...data,
    },
  });

let seq = 0;
async function tacheRelevee(
  c: Compte,
  titre: string,
  e: { boite?: string; startDate?: string; par?: "ai" | "user" } = {},
) {
  seq += 1;
  const r = await recevoirEmailEntrant(c.db, {
    channelId: e.boite ?? c.boite.id,
    externalId: `lf-${seq}`,
    senderRaw: `client-${seq}@dehors.fr`,
    recipients: [c.moi],
    subjectLine: titre,
    content: "Bonjour.",
    receivedAt: new Date(Date.now() - seq * 60_000),
  });
  if (r.ecartee) throw new Error(`le message devait entrer (${r.motif})`);
  return createTask(c.db, {
    title: titre,
    messageId: r.message.id,
    sourceActor: e.par ?? "ai",
    ...(e.startDate ? { startDate: new Date(e.startDate) } : {}),
  });
}

describe("une lecture est finie quand plus rien ne la reprendra", () => {
  it("lue jusqu'au bout, ou arrêtée sans retour — pas au garde-fou, que la nuit reprend, ni en échec", () => {
    const l = (status: string, stopReason: string | null = null) =>
      lectureEstFinie({ status, stopReason } as never);
    expect(l("done", "courrier-epuise")).toBe(true);
    expect(l("capped", "tranches-epuisees")).toBe(true);
    expect(l("capped", "nuits-epuisees")).toBe(true);
    expect(l("capped", "plafond-euros")).toBe(false);
    expect(l("capped", "plafond-messages")).toBe(false);
    expect(l("failed", "erreur")).toBe(false);
    expect(l("running")).toBe(false);
    expect(l("pending")).toBe(false);
  });

  it("ce qu'elle a couvert se compte en semaines ; lire plus loin demande qu'il reste une semaine de courrier importable", () => {
    const demande = new Date("2026-12-19T08:00:00Z");
    expect(
      semainesLues({
        since: ilYA(14, demande.getTime()),
        requestedAt: demande,
      }),
    ).toBe(2);
    expect(
      semainesLues({
        since: ilYA(28, demande.getTime()),
        requestedAt: demande,
      }),
    ).toBe(4);
    expect(semainesLues({ since: demande, requestedAt: demande })).toBe(1);
    // La borne du nettoyage est à trente jours : au-delà, rien ne s'importe.
    const now = demande.getTime();
    expect(resteDuCourrierAvant(ilYA(14, now), demande)).toBe(true);
    expect(resteDuCourrierAvant(ilYA(23, now), demande)).toBe(true);
    expect(resteDuCourrierAvant(ilYA(24, now), demande)).toBe(false);
    expect(resteDuCourrierAvant(ilYA(28, now), demande)).toBe(false);
  });
});

describe("le bilan d'une lecture", () => {
  it("compte ce que Relvo a relevé dans CETTE boîte et qui reste à faire ; ce qui a une date passe en premier", async () => {
    const c = await compte();
    const autre = await prisma.channel.create({
      data: {
        accountId: c.account.id,
        name: "Autre",
        type: ChannelType.email,
        identifier: `autre-${c.moi}`,
      },
    });
    const sansDate = await tacheRelevee(c, "Valider le devis");
    const loin = await tacheRelevee(c, "Rendez-vous fournisseur", {
      startDate: "2027-01-20",
    });
    const proche = await tacheRelevee(c, "Rappeler la banque", {
      startDate: "2026-12-10",
    });
    const quatrieme = await tacheRelevee(c, "Confirmer la livraison");
    const faite = await tacheRelevee(c, "Déjà faite");
    await c.db.task.updateMany({
      where: { id: faite.id },
      data: { status: "done" },
    });
    // Ni celles d'une autre boîte, ni celles du dirigeant, ni celles d'avant.
    await tacheRelevee(c, "Ailleurs", { boite: autre.id });
    await tacheRelevee(c, "À la main", { par: "user" });
    const avant = await tacheRelevee(c, "Avant la lecture");
    await prisma.task.update({
      where: { id: avant.id },
      data: { createdAt: ilYA(1, c.lecture.requestedAt.getTime()) },
    });
    await finir(c);

    const bilan = (await bilanDeLecture(c.db, c.lecture.id))!;
    expect(bilan).toMatchObject({
      nom: c.moi,
      finie: true,
      messagesImported: 212,
      subjectsOpened: 5,
      conversationsIgnored: 31,
      semaines: 2,
      taches: 4,
      plusLoin: true,
    });
    expect(bilan.premieres.map((t) => t.id)).toEqual([
      proche.id,
      loin.id,
      sansDate.id,
    ]);
    expect(bilan.premieres.map((t) => t.id)).not.toContain(quatrieme.id);
    // Sa boîte retirée, la lecture n'existe plus.
    expect(
      await bilanDeLecture(c.db, "00000000-0000-4000-8000-000000000001"),
    ).toBeNull();
    // Un autre compte ne la lit pas.
    const voisin = await compte();
    expect(await bilanDeLecture(voisin.db, c.lecture.id)).toBeNull();
  });

  it("tant qu'elle tourne, elle n'est pas finie et rien ne se lit plus loin", async () => {
    const c = await compte();
    const bilan = (await bilanDeLecture(c.db, c.lecture.id))!;
    expect(bilan).toMatchObject({ finie: false, taches: 0, plusLoin: false });
    expect(bilan.premieres).toEqual([]);
  });
});

describe("l'annonce", () => {
  it("dit combien de tâches attendent, et sur quelle boîte", () => {
    expect(texteDeLAnnonce({ nom: "contact@exemple.fr", taches: 9 })).toBe(
      "C'est lu : 9 tâches vous attendent sur contact@exemple.fr.",
    );
    expect(texteDeLAnnonce({ nom: "contact@exemple.fr", taches: 1 })).toBe(
      "C'est lu : une tâche vous attend sur contact@exemple.fr.",
    );
  });

  it("sans tâche, elle dit ce qu'elle a ouvert ; sans rien du tout, qu'elle a de quoi proposer", () => {
    expect(
      texteDeLAnnonce({ nom: "contact@exemple.fr", taches: 0, sujets: 2 }),
    ).toBe("C'est lu : 2 sujets ouverts sur contact@exemple.fr.");
    expect(
      texteDeLAnnonce({ nom: "contact@exemple.fr", taches: 0, sujets: 1 }),
    ).toBe("C'est lu : un sujet ouvert sur contact@exemple.fr.");
    expect(texteDeLAnnonce({ nom: "contact@exemple.fr", taches: 0 })).toBe(
      "C'est lu : j'ai des propositions pour contact@exemple.fr.",
    );
  });

  it("une lecture qui n'a rien donné ne dit rien : ni annonce, ni badge", async () => {
    const c = await compte();
    await finir(c, { messagesImported: 38, subjectsOpened: 0 });
    expect(await poserFinDeLecture(c.db, c.lecture.id)).toBeNull();
    expect(await c.db.relvoQuestion.count()).toBe(0);
    expect(await countEchangesEnAttente(c.db)).toBe(0);
  });

  it("sans tâche mais avec des sujets ouverts, elle s'annonce : c'est l'annonce qui tient la lecture finie à l'écran", async () => {
    const c = await compte();
    await finir(c, { messagesImported: 38, subjectsOpened: 2 });
    const annonce = (await poserFinDeLecture(c.db, c.lecture.id))!;
    expect(annonce.text).toBe(`C'est lu : 2 sujets ouverts sur ${c.moi}.`);
    expect(await countEchangesEnAttente(c.db)).toBe(1);
  });

  it("se pose une fois par lecture, sans réponse à donner, et porte le badge jusqu'à ce qu'on l'ouvre", async () => {
    const c = await compte();
    await tacheRelevee(c, "Valider le devis");
    await tacheRelevee(c, "Rappeler la banque");
    await finir(c);

    const annonce = (await poserFinDeLecture(c.db, c.lecture.id))!;
    expect(annonce.text).toBe(
      `C'est lu : 2 tâches vous attendent sur ${c.moi}.`,
    );
    expect(annonce.proposedAnswers).toBeNull();
    expect(annonce.originStep).toBe(`${ETAPES.finDeLecture}/${c.lecture.id}`);
    expect(cleDeLaQuestion(annonce)).toBe(`lecture:${c.lecture.id}`);
    // Reposée, c'est la même.
    expect((await poserFinDeLecture(c.db, c.lecture.id))?.id).toBe(annonce.id);
    expect(await countEchangesEnAttente(c.db)).toBe(1);

    // L'ouvrir la clôt : sans réponse, journalisé, une seule fois.
    expect(
      await voirLAnnonceDeLecture(c.db, c.lecture.id, { source: "chat" }),
    ).toBe(1);
    const vue = await c.db.relvoQuestion.findFirstOrThrow({
      where: { id: annonce.id },
    });
    expect(vue.status).toBe("answered");
    expect(vue.answer).toBeNull();
    expect(vue.answeredAt).not.toBeNull();
    const journal = await c.db.eventLog.findFirstOrThrow({
      where: { entityId: annonce.id, eventType: EVENT_TYPES.questionAnswered },
    });
    expect(journal.title).toBe(`Annonce vue : ${annonce.text}`);
    expect(journal.metadata).toMatchObject({ key: "vue", source: "chat" });
    expect(await voirLAnnonceDeLecture(c.db, c.lecture.id)).toBe(0);
    expect(await countEchangesEnAttente(c.db)).toBe(0);
    // Vue, elle ne se repose pas — même si la lecture se clôt une seconde fois.
    expect(await poserFinDeLecture(c.db, c.lecture.id)).toBeNull();
    expect(await c.db.relvoQuestion.count()).toBe(1);
  });

  it("sous le nom de sa lecture, elle dit qu'il y a de quoi faire — pas « une question »", () => {
    const demande = new Date("2026-12-19T08:00:00Z");
    const annonce = {
      id: "q1",
      text: "C'est lu : 9 tâches vous attendent sur contact@exemple.fr.",
      status: "open" as const,
      answer: null,
      originStep: `${ETAPES.finDeLecture}/l1`,
      subjectId: null,
      originSubjectId: null,
      askedAt: demande,
      answeredAt: null,
    };
    const lecture = {
      id: "l1",
      channelName: "contact@comptoir.fr",
      status: "done",
      messagesImported: 212,
      subjectsOpened: 5,
      requestedAt: demande,
    };
    const [vivante] = regrouperEchangesRelvo({
      questions: [annonce],
      lectures: [lecture],
    });
    expect(vivante).toMatchObject({
      cle: "lecture:l1",
      titre: "Lecture de contact@comptoir.fr",
      sousTitre: LECTURE_A_VOIR,
      ouvertes: ["q1"],
    });
    // La lecture finie depuis longtemps : l'annonce tient l'échange.
    const [seule] = regrouperEchangesRelvo({
      questions: [annonce],
      lectures: [],
    });
    expect(seule).toMatchObject({
      cle: "lecture:l1",
      lectureId: "l1",
      sousTitre: LECTURE_A_VOIR,
    });
    // Sans annonce, elle dit ce qu'elle a compté.
    const [muette] = regrouperEchangesRelvo({
      questions: [],
      lectures: [lecture],
    });
    expect(muette!.sousTitre).toBe(
      "Terminée · 5 sujets ouverts, 212 messages lus",
    );
  });
});

describe("« Lire deux semaines de plus »", () => {
  it("demande les deux semaines d'avant sur la même boîte, une seule fois", async () => {
    const c = await compte();
    await finir(c);
    const suivante = await lireDeuxSemainesDePlus(c.db, c.lecture.id);
    expect(suivante.id).not.toBe(c.lecture.id);
    expect(suivante.channelId).toBe(c.boite.id);
    expect(suivante.since.getTime()).toBe(
      c.lecture.since.getTime() - 14 * JOUR,
    );
    // Une lecture plus récente existe : la première ne lit plus plus loin.
    expect((await bilanDeLecture(c.db, c.lecture.id))!.plusLoin).toBe(false);
    await expect(
      lireDeuxSemainesDePlus(c.db, c.lecture.id),
    ).rejects.toMatchObject({ code: "INVALID_STATE" });
    // Ni la seconde : au-delà, le courrier ne s'importe plus.
    await prisma.channelCatchup.update({
      where: { id: suivante.id },
      data: { status: "done", stopReason: "courrier-epuise" },
    });
    expect((await bilanDeLecture(c.db, suivante.id))!).toMatchObject({
      semaines: 4,
      plusLoin: false,
    });
  });

  it("refusé tant que la lecture tourne", async () => {
    const c = await compte();
    await expect(
      lireDeuxSemainesDePlus(c.db, c.lecture.id),
    ).rejects.toMatchObject({ code: "INVALID_STATE" });
  });
});
