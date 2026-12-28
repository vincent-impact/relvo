import { describe, expect, it } from "vitest";
import {
  type CompteMesure,
  type MatiereDuBackoffice,
  aRegarder,
  alertesDuCompte,
  comptesEtLeurCharge,
  createActivity,
  createSubject,
  echecsParJour,
  inferenceDuMois,
  instantDebutJourParis,
  jourParis,
  jourPlus,
  joursDePresence,
  joursJusqua,
  jourVide,
  logAiFailure,
  logAiSolicitation,
  lundiDe,
  matiereDuBackoffice,
  messageriesDuFournisseur,
  mesureDuCompte,
  passageHorsDeLAgregateur,
  plusChargeDesComptes,
  poidsDeLaBase,
  prisma,
  receptionParHeure,
  receptionParJour,
  tenantDb,
  trierLesComptes,
  usageGeneral,
} from "../src/index";

// LE BACKOFFICE (M52) — la matière se fabrique et se relit, puis chaque règle
// qui l'additionne se vérifie sur une matière écrite à la main. Un écran du
// backoffice n'affiche pas un chiffre qui n'est pas ici.

// Un mercredi, à midi à Paris : la semaine a trois jours, le mois en a trente.
const MERCREDI = "2026-11-18";
const midi = (jour: string) =>
  new Date(instantDebutJourParis(jour).getTime() + 12 * 3_600_000);

const appel = (jour: string, coutEur: number, sollicitation = "lecture") => ({
  at: midi(jour),
  sollicitation,
  tier: "extraction",
  modele: "m",
  niveau: "low",
  jetons: {
    entree: 0,
    cacheLecture: 0,
    cacheEcriture: 0,
    sortie: 0,
    raisonnement: 0,
  },
  coutEur,
  dureeMs: 0,
  prefixeStable: null,
  lot: false,
  audioSecondes: null,
  reponseId: null,
  subjectId: null,
  messageId: null,
});

let n = 0;
/** Un compte mesuré, écrit à la main : ouvert, sans rien, sauf ce qu'on dit. */
function compte(
  plus: Partial<CompteMesure> & { actifLes?: string[] } = {},
): CompteMesure {
  const { actifLes = [], ...reste } = plus;
  n += 1;
  return {
    id: `c${n}`,
    email: `c${n}@test.fr`,
    firstName: "Compte",
    lastName: `${n}`,
    role: "ceo",
    isTest: false,
    assistantEnabled: true,
    createdAt: midi("2026-10-01"),
    activatedAt: midi("2026-10-02"),
    lastActivityAt: actifLes.length
      ? midi(actifLes[actifLes.length - 1])
      : null,
    messageries: [
      {
        id: `m${n}`,
        name: "Boîte",
        type: "email",
        identifier: "a@b.fr",
        provider: "gmail",
        status: "connected",
        aReconnecter: false,
        bloquee: false,
      },
    ],
    sujetsEnCours: 0,
    gestes: joursJusqua(MERCREDI, 30).map((j) =>
      actifLes.includes(j) ? 3 : 0,
    ),
    releve: joursJusqua(MERCREDI, 14).map(jourVide),
    sollicitations: [],
    lectureArretee: false,
    ...reste,
  };
}
const matiere = (comptes: CompteMesure[]): MatiereDuBackoffice => ({
  now: midi(MERCREDI),
  aujourdhui: MERCREDI,
  comptes,
});
const messagerie = (
  plus: Partial<CompteMesure["messageries"][number]>,
): CompteMesure["messageries"][number] => ({
  id: "m",
  name: "WhatsApp",
  type: "whatsapp",
  identifier: "+33600000000",
  provider: "waha",
  status: "connected",
  aReconnecter: false,
  bloquee: false,
  ...plus,
});

describe("l'usage — l'activité de tous (M52.3)", () => {
  it("compte les comptes ouverts hors test, et ceux qui ont agi depuis lundi", () => {
    const lundi = lundiDe(MERCREDI);
    const usage = usageGeneral(
      matiere([
        compte({ actifLes: [lundi, MERCREDI] }),
        compte({ actifLes: [jourPlus(lundi, -1)] }), // dimanche : pas cette semaine
        compte({ actifLes: [MERCREDI], isTest: true }), // un test ne compte pas
        compte({ activatedAt: null }), // une demande : pas encore un compte
      ]),
    );
    expect(usage.comptes).toBe(2);
    expect(usage.actifsSemaine).toBe(1);
    expect(usage.enAttente).toHaveLength(1);
    expect(usage.jours).toHaveLength(14);
    expect(usage.jours.at(-1)).toMatchObject({ jour: MERCREDI, actifs: 1 });
    expect(usage.jours.at(-4)).toMatchObject({ actifs: 1 }); // dimanche
  });

  it("additionne le relevé de chacun : la semaine depuis lundi, les tâches jour par jour", () => {
    const lundi = lundiDe(MERCREDI);
    const releve = (faitesLundi: number, faitesAvant: number) =>
      joursJusqua(MERCREDI, 14).map((j) => ({
        ...jourVide(j),
        tachesArrivees: j === MERCREDI ? 4 : 0,
        tachesFaites:
          j === lundi
            ? faitesLundi
            : j === jourPlus(lundi, -3)
              ? faitesAvant
              : 0,
        messagesLus: j === lundi ? 10 : 0,
        sujetsTermines: j === MERCREDI ? 1 : 0,
      }));
    const usage = usageGeneral(
      matiere([
        compte({ releve: releve(2, 5) }),
        compte({ releve: releve(3, 0) }),
      ]),
    );
    expect(usage.semaine).toEqual({
      messagesLus: 20,
      tachesFaites: 5,
      sujetsTermines: 2,
    });
    expect(usage.jours.at(-1)).toMatchObject({
      tachesArrivees: 8,
      tachesFaites: 0,
    });
    expect(usage.jours.find((j) => j.jour === lundi)?.tachesFaites).toBe(5);
  });
});

describe("les comptes et leur charge (M52.3)", () => {
  it("la charge : les sujets en cours et l'inférence depuis le 1er du mois", () => {
    const [c] = comptesEtLeurCharge(
      matiere([
        compte({
          sujetsEnCours: 14,
          sollicitations: [
            appel("2026-10-28", 3),
            appel("2026-11-02", 1.5),
            appel(MERCREDI, 0.5),
          ],
        }),
      ]),
    );
    expect(c.sujetsEnCours).toBe(14);
    expect(c.coutMoisEur).toBeCloseTo(2);
    expect(c.gestes).toHaveLength(14);
  });

  it("une demande n'est pas dans la liste, et la liste se trie de trois façons", () => {
    const liste = comptesEtLeurCharge(
      matiere([
        compte({ firstName: "Peu", sujetsEnCours: 2, actifLes: [MERCREDI] }),
        compte({
          firstName: "Lourd",
          sujetsEnCours: 20,
          sollicitations: [appel(MERCREDI, 1)],
        }),
        compte({
          firstName: "Cher",
          sujetsEnCours: 5,
          sollicitations: [appel(MERCREDI, 9)],
        }),
        compte({ activatedAt: null }),
      ]),
    );
    expect(liste).toHaveLength(3);
    const premier = (tri: "activite" | "sujets" | "cout") =>
      trierLesComptes(liste, tri)[0].compte.firstName;
    expect(premier("activite")).toBe("Peu");
    expect(premier("sujets")).toBe("Lourd");
    expect(premier("cout")).toBe("Cher");
    expect(plusChargeDesComptes(liste)).toEqual({ sujets: 20, coutEur: 9 });
    expect(plusChargeDesComptes([])).toEqual({ sujets: 0, coutEur: 0 });
  });

  it("les alertes sont celles de l'application, et « À regarder » ne garde que ce qui touche un compte", () => {
    const aRelier = compte({
      messageries: [messagerie({ status: "error", aReconnecter: true })],
    });
    const bloque = compte({
      messageries: [messagerie({ status: "error", bloquee: true })],
    });
    const nu = compte({ messageries: [], lectureArretee: true });
    const coupe = compte({ assistantEnabled: false });
    expect(alertesDuCompte(aRelier)).toEqual(["a-reconnecter"]);
    // Bloqué par WhatsApp : le dirigeant n'y peut rien, ce n'est pas « à reconnecter ».
    expect(alertesDuCompte(bloque)).toEqual([]);
    expect(alertesDuCompte(nu)).toEqual(["lecture-arretee", "sans-messagerie"]);
    expect(alertesDuCompte(coupe)).toEqual(["assistant-coupe"]);
    expect(
      alertesDuCompte(compte({ activatedAt: null, messageries: [] })),
    ).toEqual([]);

    const vu = aRegarder(
      comptesEtLeurCharge(matiere([aRelier, bloque, nu, compte()])),
    );
    expect(vu.map((a) => [a.alerte, a.comptes.length])).toEqual([
      ["a-reconnecter", 1],
      ["lecture-arretee", 1],
      ["sans-messagerie", 1],
    ]);
  });

  it("la présence : les jours où le dirigeant a agi", () => {
    expect(
      joursDePresence(compte({ actifLes: [MERCREDI, jourPlus(MERCREDI, -9)] })),
    ).toBe(2);
  });
});

describe("l'inférence (M52.5)", () => {
  it("le mois, chaque jour, et où il finira au rythme des sept derniers jours", () => {
    // Novembre a 30 jours ; on est le 18 : il en reste 12.
    const inference = inferenceDuMois(
      matiere([
        compte({
          sollicitations: [
            appel("2026-10-25", 4), // le mois d'avant : dans les trente jours, pas dans le mois
            appel("2026-11-03", 6),
            appel("2026-11-12", 3.5), // dans les sept derniers jours (12 → 18)
            appel(MERCREDI, 3.5, "echange"),
          ],
        }),
        compte({
          isTest: true,
          sollicitations: [appel(MERCREDI, 1, "dictee")],
        }),
      ]),
      100,
    );
    expect(inference.coutMoisEur).toBeCloseTo(14);
    expect(inference.appelsMois).toBe(4);
    expect(inference.jours).toHaveLength(30);
    expect(inference.jours.at(-1)).toEqual({ jour: MERCREDI, coutEur: 4.5 });
    expect(inference.jours.find((j) => j.jour === "2026-10-25")?.coutEur).toBe(
      4,
    );
    // 8 € sur sept jours → 8/7 par jour, douze jours encore.
    expect(inference.projectionEur).toBeCloseTo(14 + (8 / 7) * 12);
    expect(inference.parSollicitation.map((s) => s.sollicitation)).toEqual([
      "lecture",
      "echange",
      "dictee",
    ]);
    expect(inference.parSollicitation[0].coutEur).toBeCloseTo(9.5);
    // Un compte test coûte : il est compté.
    expect(inference.parCompte.map((c) => c.coutEur)).toEqual([13, 1]);
    expect(inference.appelsSeptJours).toBe(3);
  });

  it("un compte qui n'a rien coûté ce mois n'est pas dans la liste", () => {
    const inference = inferenceDuMois(matiere([compte()]), 100);
    expect(inference.parCompte).toEqual([]);
    expect(inference.projectionEur).toBe(0);
  });
});

describe("le serveur WhatsApp et le passage (M52.8)", () => {
  it("les messageries d'un fournisseur, nommées par leur compte et dites par leur état", () => {
    const m = matiere([
      compte({
        firstName: "Aline",
        lastName: "A",
        messageries: [messagerie({})],
      }),
      compte({
        firstName: "Bruno",
        lastName: "B",
        messageries: [messagerie({ status: "error", aReconnecter: true })],
      }),
      compte({
        firstName: "Chloé",
        lastName: "C",
        messageries: [messagerie({ status: "error", bloquee: true })],
      }),
      // En cours de liaison, ou chez l'agrégateur : pas une messagerie du serveur.
      compte({ messageries: [messagerie({ status: "pending" })] }),
      compte({ messageries: [messagerie({ provider: "unipile" })] }),
    ]);
    expect(messageriesDuFournisseur(m, "waha")).toEqual([
      { compte: "Aline A", etat: "reliee" },
      { compte: "Bruno B", etat: "a-reconnecter" },
      { compte: "Chloé C", etat: "bloquee" },
    ]);
  });

  it("le passage : ce que l'agrégateur sert encore", () => {
    const m = matiere([
      compte({
        messageries: [
          messagerie({}),
          messagerie({ type: "email", provider: "gmail" }),
        ],
      }),
      compte({
        messageries: [
          messagerie({ provider: "unipile", status: "error" }),
          messagerie({ type: "email", provider: "unipile" }),
          messagerie({
            type: "email",
            provider: "unipile",
            status: "disabled",
          }),
        ],
      }),
    ]);
    expect(passageHorsDeLAgregateur(m)).toEqual({
      whatsapp: { passes: 1, restants: 1 },
      boitesRestantes: 1,
    });
  });
});

describe("la matière, lue de la base (M52)", () => {
  async function decor(email: string, plus: Record<string, unknown> = {}) {
    const account = await prisma.account.create({
      data: {
        email,
        firstName: "Mam's",
        lastName: "Diallo",
        activatedAt: new Date(),
        ...plus,
      },
    });
    return { account, db: tenantDb(account.id) };
  }

  it("mesure un compte par les fonctions du produit : sujets, relevé, gestes, appels, messageries", async () => {
    const { account, db } = await decor("mesure@test.fr");
    const activite = await createActivity(db, {
      name: "Le Comptoir",
      color: "teal",
    });
    await createSubject(db, {
      title: "Ouvert",
      contactIds: [],
      createdByActor: "user",
      activityId: activite.id,
    });
    await prisma.task.create({
      data: {
        accountId: account.id,
        activityId: activite.id,
        title: "Rappeler",
        sourceActor: "user",
      },
    });
    await logAiSolicitation(db, {
      sollicitation: "lecture",
      tier: "extraction",
      modele: "m",
      niveau: "low",
      jetons: {
        entree: 1,
        cacheLecture: 0,
        cacheEcriture: 0,
        sortie: 1,
        raisonnement: 0,
      },
      dureeMs: 10,
      cout: { eur: 0.25, usd: 0.3, version: "v" },
    });
    const boite = await prisma.channel.create({
      data: {
        accountId: account.id,
        name: "Boîte",
        type: "email",
        identifier: "a@b.fr",
      },
    });
    await prisma.channelConfig.create({
      data: {
        accountId: account.id,
        channelId: boite.id,
        provider: "gmail",
        status: "error",
        externalAccountId: "ext-1",
      },
    });
    await decor("attente@test.fr", { activatedAt: null });

    const m = await matiereDuBackoffice();
    expect(m.comptes).toHaveLength(2);
    const c = m.comptes.find((x) => x.id === account.id)!;
    expect(c.sujetsEnCours).toBe(1);
    expect(c.releve).toHaveLength(14);
    expect(c.releve.at(-1)).toMatchObject({
      jour: jourParis(),
      tachesArrivees: 1,
    });
    expect(c.gestes).toHaveLength(30);
    expect(c.gestes.at(-1)).toBeGreaterThan(0); // le sujet qu'il vient de créer
    expect(c.lastActivityAt).not.toBeNull();
    expect(c.sollicitations.map((s) => s.coutEur)).toEqual([0.25]);
    expect(c.messageries).toMatchObject([
      {
        provider: "gmail",
        status: "error",
        aReconnecter: true,
        bloquee: false,
      },
    ]);
    expect(alertesDuCompte(c)).toEqual(["a-reconnecter"]);

    // Un seul compte se mesure de la même façon.
    const seul = await mesureDuCompte(account.id);
    expect(seul).toMatchObject({ sujetsEnCours: 1, gestes: c.gestes });
    expect(
      await mesureDuCompte("00000000-0000-4000-8000-000000000000"),
    ).toBeNull();
  });

  it("les échecs se comptent jour par jour, lecture et échange à part", async () => {
    const { account, db } = await decor("echecs@test.fr");
    await logAiFailure(db, {
      sollicitation: "echange",
      motif: "inconnu",
      detail: "…",
    });
    await prisma.eventLog.create({
      data: {
        accountId: account.id,
        actor: "system",
        eventType: "lecture_echouee",
        entityType: "system",
        title: "Lecture échouée",
        createdAt: new Date(Date.now() - 2 * 86_400_000),
      },
    });
    const jours = await echecsParJour({ jours: 7 });
    expect(jours).toHaveLength(7);
    expect(jours.at(-1)).toMatchObject({ lectures: 0, echanges: 1 });
    expect(jours.at(-3)).toMatchObject({ lectures: 1, echanges: 0 });
  });

  it("ce qui arrive se compte heure par heure, par messagerie, et se filtre par fournisseur", async () => {
    const { account } = await decor("reception@test.fr");
    const canal = async (type: "email" | "whatsapp", provider: string) => {
      const c = await prisma.channel.create({
        data: {
          accountId: account.id,
          name: type,
          type,
          identifier: `${type}-id`,
        },
      });
      await prisma.channelConfig.create({
        data: {
          accountId: account.id,
          channelId: c.id,
          provider,
          status: "connected",
        },
      });
      const conv = await prisma.conversation.create({
        data: {
          accountId: account.id,
          channelId: c.id,
          type: type === "email" ? "email_subject" : "whatsapp_direct",
          key: `k-${type}`,
          title: type,
        },
      });
      return (
        receivedAt: Date,
        direction: "incoming" | "outgoing" = "incoming",
      ) =>
        prisma.message.create({
          data: {
            accountId: account.id,
            conversationId: conv.id,
            channelId: c.id,
            direction,
            content: "Bonjour",
            receivedAt,
          },
        });
    };
    const mail = await canal("email", "gmail");
    const wa = await canal("whatsapp", "waha");
    const now = new Date("2026-11-18T10:30:00Z");
    await mail(new Date("2026-11-18T10:05:00Z"));
    await mail(new Date("2026-11-18T10:20:00Z"));
    await wa(new Date("2026-11-18T08:59:00Z"));
    await wa(new Date("2026-11-18T10:10:00Z"), "outgoing"); // un envoi n'arrive pas
    await mail(new Date("2026-11-10T10:00:00Z")); // hors de la fenêtre

    const r = await receptionParHeure({ now, heures: 48 });
    expect(r.heures).toHaveLength(48);
    expect(r.heures.at(-1)).toMatchObject({ email: 2, whatsapp: 0 });
    expect(r.heures.at(-3)).toMatchObject({ email: 0, whatsapp: 1 });
    expect(r.heures.reduce((s, h) => s + h.email + h.whatsapp, 0)).toBe(3);
    expect(r.dernierMessageAt).not.toBeNull();
    expect(receptionParJour(r, "2026-11-18", 2)).toEqual([
      { jour: "2026-11-17", n: 0 },
      { jour: "2026-11-18", n: 3 },
    ]);

    const duServeur = await receptionParHeure({
      now,
      heures: 48,
      fournisseur: "waha",
    });
    expect(duServeur.heures.reduce((s, h) => s + h.email + h.whatsapp, 0)).toBe(
      1,
    );
  });

  it("la base dit son poids", async () => {
    expect(await poidsDeLaBase()).toBeGreaterThan(0);
  });
});
