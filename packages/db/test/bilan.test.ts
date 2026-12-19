import { describe, expect, it } from "vitest";
import {
  ceQueRelvoAFait,
  closeSubject,
  completeTask,
  createActivity,
  createDraftReply,
  createSubject,
  createTask,
  dateNue,
  efficacite,
  efficaciteDeLaSemaine,
  elanDesSemaines,
  elanDuCompte,
  instantDebutJourParis,
  jourParis,
  jourPlus,
  jourVide,
  jugerLesSemaines,
  lireLeBilan,
  lundiDe,
  nettoyerLeCompte,
  noterAuReleve,
  performanceDuCompte,
  premierDuMois,
  pressionDuCompte,
  pressionEtReponse,
  prisma,
  rythmeFaceALHabitude,
  tenantDb,
  validateSubject,
  verdictDeLaPression,
  type JourDeReleve,
} from "../src/index";

// LE BILAN (M47, 04 §15) — chaque mesure fabrique sa matière et relit son
// chiffre. Un écran n'affiche pas un chiffre qui n'est pas ici.

async function decor(email: string) {
  const account = await prisma.account.create({
    data: { email, firstName: "Mam's", lastName: "Diallo" },
  });
  const db = tenantDb(account.id);
  const activite = await createActivity(db, {
    name: "Le Comptoir",
    color: "teal",
  });
  return { account, db, activite };
}
type Decor = Awaited<ReturnType<typeof decor>>;

const aujourdhui = () => jourParis(new Date());
/** Midi, heure de Paris, un jour donné. */
const midi = (jour: string) =>
  new Date(instantDebutJourParis(jour).getTime() + 12 * 3_600_000);

/** Une tâche née un jour donné — faite un autre, si on le dit. */
async function tache(
  c: Decor,
  plus: { neeLe?: string; faiteLe?: string; pourLe?: string | null } = {},
) {
  const t = await prisma.task.create({
    data: {
      accountId: c.account.id,
      activityId: c.activite.id,
      title: "Rappeler le traiteur",
      sourceActor: "user",
      createdAt: midi(plus.neeLe ?? aujourdhui()),
      startDate: plus.pourLe ? dateNue(plus.pourLe) : null,
    },
  });
  if (plus.faiteLe) {
    await prisma.task.update({
      where: { id: t.id },
      data: { status: "done", completedAt: midi(plus.faiteLe) },
    });
  }
  return t;
}

/** Un relevé écrit à la main : `faites[i]` tâches faites il y a `i` jours. */
function releveDe(
  jour: string,
  faites: (ilYA: number) => number,
  jours = 49,
): JourDeReleve[] {
  return Array.from({ length: jours }, (_, i) => {
    const ilYA = jours - 1 - i;
    return { ...jourVide(jourPlus(jour, -ilYA)), tachesFaites: faites(ilYA) };
  });
}

describe("l'efficacité — le travail achevé (M47.2)", () => {
  it("la règle : les faites sur ce qui était à faire jusqu'à maintenant", () => {
    // Les planches : 9 faites sur 14, 12 sur 12, 6 sur 16.
    expect(
      efficacite({ faites: 9, restantes: 5, plusTard: 3, demain: 1 }),
    ).toEqual({
      faites: 9,
      total: 14,
      part: 64,
      plusTard: 3,
      plusTardDemain: false,
    });
    expect(
      efficacite({ faites: 12, restantes: 0, plusTard: 4, demain: 4 }),
    ).toMatchObject({ total: 12, part: 100, plusTardDemain: true });
    expect(
      efficacite({ faites: 6, restantes: 10, plusTard: 2, demain: 0 }).part,
    ).toBe(38);
  });

  it("rien à faire, rien de fait : aucun chiffre", () => {
    expect(
      efficacite({ faites: 0, restantes: 0, plusTard: 2, demain: 2 }),
    ).toMatchObject({ total: 0, part: null });
  });

  it("à jour avec des tâches demain : cent pour cent", async () => {
    const c = await decor("bilan-e1@relvo.test");
    const a = await createTask(c.db, { title: "Envoyer le devis" });
    const b = await createTask(c.db, {
      title: "Signer le bail",
      startDate: dateNue(aujourdhui()),
    });
    await completeTask(c.db, a.id);
    await completeTask(c.db, b.id);
    const demain = jourPlus(aujourdhui(), 1);
    for (let i = 0; i < 3; i++) await tache(c, { pourLe: demain });

    expect(await efficaciteDeLaSemaine(c.db)).toEqual({
      faites: 2,
      total: 2,
      part: 100,
      plusTard: 3,
      plusTardDemain: true,
    });
  });

  it("ce qui reste : en retard, du jour, et sans date — pas ce qui est daté plus tard", async () => {
    const c = await decor("bilan-e2@relvo.test");
    const faite = await createTask(c.db, { title: "Faite ce matin" });
    await completeTask(c.db, faite.id);
    await tache(c, { pourLe: jourPlus(aujourdhui(), -3) }); // en retard
    await tache(c, { pourLe: aujourdhui() }); // du jour
    await tache(c); // sans date
    await tache(c, { pourLe: jourPlus(aujourdhui(), 1) }); // demain
    await tache(c, { pourLe: jourPlus(aujourdhui(), 9) }); // plus tard

    expect(await efficaciteDeLaSemaine(c.db)).toEqual({
      faites: 1,
      total: 4,
      part: 25,
      plusTard: 2,
      plusTardDemain: false,
    });
  });

  it("ne compte que la semaine en cours : ce qui a été fait avant lundi n'y est pas", async () => {
    const c = await decor("bilan-e3@relvo.test");
    const jeudiDernier = jourPlus(lundiDe(aujourdhui()), -4);
    await tache(c, { neeLe: jeudiDernier, faiteLe: jeudiDernier });
    await tache(c);

    expect(await efficaciteDeLaSemaine(c.db)).toMatchObject({
      faites: 0,
      total: 1,
      part: 0,
    });
  });

  it("une tâche rouverte ou retirée ne pèse plus comme faite", async () => {
    const c = await decor("bilan-e4@relvo.test");
    const t = await createTask(c.db, { title: "Commander les fûts" });
    await completeTask(c.db, t.id);
    expect((await efficaciteDeLaSemaine(c.db)).part).toBe(100);

    await prisma.task.update({
      where: { id: t.id },
      data: { status: "open", completedAt: null },
    });
    expect(await efficaciteDeLaSemaine(c.db)).toMatchObject({
      faites: 0,
      total: 1,
      part: 0,
    });
  });

  it("un compte sans tâche n'a pas de chiffre", async () => {
    const c = await decor("bilan-e5@relvo.test");
    expect(await efficaciteDeLaSemaine(c.db)).toEqual({
      faites: 0,
      total: 0,
      part: null,
      plusTard: 0,
      plusTardDemain: false,
    });
  });
});

describe("la performance — le rythme, face à sa propre moyenne (M47.3)", () => {
  const J = "2026-12-19";

  it("la règle : les sept derniers jours contre les six semaines d'avant", () => {
    // Deux par jour cette semaine, une par jour d'habitude : le double.
    const p = rythmeFaceALHabitude(
      releveDe(J, (ilYA) => (ilYA < 7 ? 2 : 1)),
      J,
      "2026-01-05",
    );
    expect(p).toEqual({ rythme: 2, habitude: 1, ecart: 100 });

    // Une par jour quand on en fait deux d'habitude : moitié moins.
    expect(
      rythmeFaceALHabitude(
        releveDe(J, (ilYA) => (ilYA < 7 ? 1 : 2)),
        J,
        "2026-01-05",
      ),
    ).toEqual({ rythme: 1, habitude: 2, ecart: -50 });
  });

  it("tous les jours comptent, ceux où rien n'a été fait aussi", () => {
    // Sept tâches un seul jour de la semaine : une par jour. Quarante-deux
    // tâches un seul jour des six semaines d'avant : une par jour aussi.
    const p = rythmeFaceALHabitude(
      releveDe(J, (ilYA) => (ilYA === 3 ? 7 : ilYA === 20 ? 42 : 0)),
      J,
      "2026-01-05",
    );
    expect(p).toEqual({ rythme: 1, habitude: 1, ecart: 0 });
  });

  it("un compte plus jeune se compare à ce qu'il a", () => {
    // Né il y a vingt jours : son habitude tient en quatorze jours, pas quarante-deux.
    const p = rythmeFaceALHabitude(
      releveDe(J, (ilYA) => (ilYA < 7 ? 3 : ilYA <= 20 ? 2 : 0)),
      J,
      jourPlus(J, -20),
    );
    expect(p).toEqual({ rythme: 3, habitude: 2, ecart: 50 });
  });

  it("avant deux semaines de relevé, ou sans habitude, il n'y a rien à dire", () => {
    const plein = releveDe(J, () => 2);
    expect(rythmeFaceALHabitude(plein, J, jourPlus(J, -13))).toBeNull();
    expect(rythmeFaceALHabitude(plein, J, null)).toBeNull();
    expect(rythmeFaceALHabitude(plein, J, jourPlus(J, -14))).not.toBeNull();
    // Rien de fait avant cette semaine : aucun écart ne se dit sur zéro.
    expect(
      rythmeFaceALHabitude(
        releveDe(J, (ilYA) => (ilYA < 7 ? 4 : 0)),
        J,
        "2026-01-05",
      ),
    ).toBeNull();
  });

  it("se lit d'un journal construit : le relevé que la base a tenu", async () => {
    const c = await decor("bilan-p1@relvo.test");
    const j = aujourdhui();
    // D'habitude : une tâche par jour, sur les six semaines d'avant.
    for (let ilYA = 7; ilYA <= 48; ilYA++) {
      await tache(c, {
        neeLe: jourPlus(j, -ilYA),
        faiteLe: jourPlus(j, -ilYA),
      });
    }
    // Ces sept derniers jours : quatorze tâches, deux par jour.
    for (let ilYA = 0; ilYA < 7; ilYA++) {
      for (let k = 0; k < 2; k++) {
        await tache(c, {
          neeLe: jourPlus(j, -ilYA),
          faiteLe: jourPlus(j, -ilYA),
        });
      }
    }
    expect(await performanceDuCompte(c.db)).toEqual({
      rythme: 2,
      habitude: 1,
      ecart: 100,
    });
  });

  it("un compte qui vient de naître n'a pas de performance", async () => {
    const c = await decor("bilan-p2@relvo.test");
    const t = await createTask(c.db, { title: "La première" });
    await completeTask(c.db, t.id);
    expect(await performanceDuCompte(c.db)).toBeNull();
  });
});

describe("l'élan — six semaines, leur moyenne, l'étoile (M47.4)", () => {
  // Le samedi 19 décembre 2026 : la semaine en cours commence le lundi 14.
  const J = "2026-12-19";
  const LUNDIS = [
    "2026-11-09",
    "2026-11-16",
    "2026-11-23",
    "2026-11-30",
    "2026-12-07",
    "2026-12-14",
  ];
  /** Le relevé des planches : 11, 16, 9, 13, 14, puis 9 cette semaine. */
  function planche(retards: Record<string, number>): JourDeReleve[] {
    const faites = [11, 16, 9, 13, 14, 9];
    return releveDe(J, () => 0).map((j) => {
      const semaine = LUNDIS.indexOf(j.jour);
      return {
        ...j,
        tachesFaites: semaine >= 0 ? faites[semaine]! : 0,
        retardEnFinDeSemaine: retards[j.jour] ?? null,
      };
    });
  }

  it("la règle : six semaines du lundi au dimanche, celle en cours la dernière", () => {
    const e = elanDesSemaines(planche({}), J, "2026-01-05")!;
    expect(e.semaines.map((s) => s.lundi)).toEqual(LUNDIS);
    expect(e.semaines.map((s) => s.faites)).toEqual([11, 16, 9, 13, 14, 9]);
    expect(e.semaines.map((s) => s.enCours)).toEqual([
      false,
      false,
      false,
      false,
      false,
      true,
    ]);
    // La moyenne est celle des semaines finies : la semaine en cours ne la tire pas.
    expect(e.moyenne).toBeCloseTo(12.6);
  });

  it("l'étoile : une semaine jugée sans retard — et la dernière, pas encore jugée, se lit à l'instant", () => {
    const e = elanDesSemaines(
      planche({ "2026-11-15": 0, "2026-11-22": 0, "2026-11-29": 2 }),
      J,
      "2026-01-05",
      0,
    )!;
    expect(e.semaines.map((s) => s.etoile)).toEqual([
      true, // jugée sans retard
      true,
      false, // deux tâches étaient en retard
      false, // jamais jugée : on n'invente pas
      true, // la dernière finie, lue à l'instant
      false, // en cours : jamais d'étoile
    ]);
    // Encore en retard à l'instant : pas d'étoile pour la dernière.
    expect(
      elanDesSemaines(planche({}), J, "2026-01-05", 1)!.semaines[4]!.etoile,
    ).toBe(false);
    // Le jugement gardé l'emporte sur ce qu'on lirait à l'instant.
    expect(
      elanDesSemaines(planche({ "2026-12-13": 3 }), J, "2026-01-05", 0)!
        .semaines[4]!.etoile,
    ).toBe(false);
  });

  it("une semaine sans rien de fait n'a pas d'étoile, même sans retard", () => {
    const vide = releveDe(J, () => 0).map((j) => ({
      ...j,
      retardEnFinDeSemaine: j.jour === "2026-12-13" ? 0 : null,
    }));
    expect(
      elanDesSemaines(vide, J, "2026-01-05")!.semaines.some((s) => s.etoile),
    ).toBe(false);
  });

  it("la moyenne ne compte que les semaines que le compte a vécues", () => {
    // Né le mercredi 25 novembre : les deux premières semaines ne sont pas les siennes.
    const e = elanDesSemaines(planche({}), J, "2026-11-25")!;
    expect(e.moyenne).toBeCloseTo((9 + 13 + 14) / 3);
    // Avant deux semaines de relevé : pas d'élan.
    expect(elanDesSemaines(planche({}), J, "2026-12-10")).toBeNull();
    expect(elanDesSemaines(planche({}), J, null)).toBeNull();
  });

  it("se lit d'un journal construit, étoiles comprises", async () => {
    const c = await decor("bilan-l1@relvo.test");
    const j = aujourdhui();
    const lundi = lundiDe(j);
    // Il y a deux semaines : une tâche faite, une autre restée en retard — jugée.
    await tache(c, {
      neeLe: jourPlus(lundi, -21),
      faiteLe: jourPlus(lundi, -12),
    });
    const enRetard = await tache(c, {
      neeLe: jourPlus(lundi, -13),
      pourLe: jourPlus(lundi, -10),
    });
    // La semaine dernière : deux tâches faites dans les temps, rien en retard…
    await tache(c, {
      neeLe: jourPlus(lundi, -6),
      faiteLe: jourPlus(lundi, -5),
      pourLe: jourPlus(lundi, -5),
    });
    await tache(c, {
      neeLe: jourPlus(lundi, -4),
      faiteLe: jourPlus(lundi, -3),
    });
    // … sauf celle d'il y a deux semaines : elle l'était encore dimanche.
    expect((await elanDuCompte(c.db))!.semaines.map((s) => s.etoile)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
    ]);

    // Elle est retirée : elle n'a jamais compté. La semaine dernière a son étoile.
    await prisma.task.update({
      where: { id: enRetard.id },
      data: { status: "deleted" },
    });
    const e = (await elanDuCompte(c.db))!;
    expect(e.semaines.map((s) => s.faites)).toEqual([0, 0, 0, 1, 2, 0]);
    expect(e.semaines.map((s) => s.etoile)).toEqual([
      false,
      false,
      false,
      false, // pas encore jugée, et ce n'est pas la dernière
      true,
      false,
    ]);

    // Le cron du matin juge : les deux semaines gardent leur étoile.
    expect(await jugerLesSemaines(c.db)).toBe(2);
    expect((await elanDuCompte(c.db))!.semaines.map((s) => s.etoile)).toEqual([
      false,
      false,
      false,
      true,
      true,
      false,
    ]);
    // Trois semaines finies depuis son premier jour : zéro, une, deux tâches.
    expect(e.moyenne).toBeCloseTo(1);
  });

  it("un compte qui vient de naître n'a pas d'élan", async () => {
    const c = await decor("bilan-l2@relvo.test");
    const t = await createTask(c.db, { title: "La première" });
    await completeTask(c.db, t.id);
    expect(await elanDuCompte(c.db)).toBeNull();
  });
});

describe("la pression, et la réponse — quatorze jours (M47.5)", () => {
  it("les quatre verdicts des tâches, par les chiffres des planches", () => {
    // 39 arrivées, 49 résolues : on résout plus qu'il n'arrive.
    expect(verdictDeLaPression(39, 49, "taches")).toBe("avance");
    // À l'équilibre, ou presque.
    expect(verdictDeLaPression(40, 38, "taches")).toBe("suit");
    // 64 arrivées, 57 résolues : sept en attente.
    expect(verdictDeLaPression(64, 57, "taches")).toBe("monte");
    // 74 arrivées, 34 résolues : quarante en attente.
    expect(verdictDeLaPression(74, 34, "taches")).toBe("depasse");
  });

  it("les quatre verdicts des sujets : ils se terminent plus lentement, leurs seuils sont plus larges", () => {
    expect(verdictDeLaPression(10, 15, "sujets")).toBe("avance");
    // 23 ouverts, 17 terminés : les tâches diraient que la pression monte.
    expect(verdictDeLaPression(23, 17, "sujets")).toBe("suit");
    expect(verdictDeLaPression(23, 17, "taches")).toBe("monte");
    // 29 ouverts, 9 terminés.
    expect(verdictDeLaPression(29, 9, "sujets")).toBe("monte");
    expect(verdictDeLaPression(30, 5, "sujets")).toBe("depasse");
  });

  it("aux seuils, et sans rien d'arrivé", () => {
    // Dix pour cent tout juste : on suit encore. Un de plus : la pression monte.
    expect(verdictDeLaPression(100, 90, "taches")).toBe("suit");
    expect(verdictDeLaPression(100, 89, "taches")).toBe("monte");
    expect(verdictDeLaPression(100, 60, "taches")).toBe("monte");
    expect(verdictDeLaPression(100, 59, "taches")).toBe("depasse");
    expect(verdictDeLaPression(100, 110, "taches")).toBe("suit");
    expect(verdictDeLaPression(100, 111, "taches")).toBe("avance");
    // Rien n'est arrivé : on suit ; ce qu'on résout est de l'avance.
    expect(verdictDeLaPression(0, 0, "taches")).toBe("suit");
    expect(verdictDeLaPression(0, 3, "sujets")).toBe("avance");
  });

  it("la règle : quatorze jours, un point par jour, le solde", () => {
    const J = "2026-12-19";
    const releve = releveDe(J, () => 0).map((j, i, tous) => {
      const ilYA = tous.length - 1 - i;
      return {
        ...j,
        tachesArrivees: ilYA < 14 ? 5 : 100,
        tachesFaites: ilYA < 14 ? 4 : 100,
        sujetsOuverts: ilYA === 0 ? 3 : 0,
        sujetsTermines: ilYA === 13 ? 1 : 0,
      };
    });
    const t = pressionEtReponse(releve, J, "taches");
    expect(t.jours).toHaveLength(14);
    expect(t.jours[0]!.jour).toBe("2026-12-06");
    expect(t.jours[13]).toEqual({ jour: J, arrivees: 5, resolues: 4 });
    // Ce qui est plus vieux que quatorze jours n'y est pas.
    expect(t).toMatchObject({ arrivees: 70, resolues: 56, solde: 14 });
    expect(t.verdict).toBe("monte");

    const s = pressionEtReponse(releve, J, "sujets");
    expect(s).toMatchObject({ arrivees: 3, resolues: 1, solde: 2 });
    // Deux en attente sur trois ouverts : sous le second seuil des sujets.
    expect(s.verdict).toBe("monte");
  });

  it("se lit d'un journal construit : tâches et sujets, jour par jour", async () => {
    const c = await decor("bilan-r1@relvo.test");
    const j = aujourdhui();
    // Il y a trois jours : quatre tâches arrivent, une est faite le lendemain.
    for (let i = 0; i < 3; i++) await tache(c, { neeLe: jourPlus(j, -3) });
    await tache(c, { neeLe: jourPlus(j, -3), faiteLe: jourPlus(j, -2) });
    // Il y a vingt jours : hors de la période.
    await tache(c, { neeLe: jourPlus(j, -20), faiteLe: jourPlus(j, -20) });
    // Aujourd'hui : deux sujets s'ouvrent, l'un est terminé, un troisième part à la corbeille.
    const a = await createSubject(c.db, {
      title: "Mariage Lefèvre",
      activityId: c.activite.id,
    });
    await createSubject(c.db, {
      title: "Devis terrasse",
      activityId: c.activite.id,
    });
    const jete = await createSubject(c.db, {
      title: "Publicité",
      activityId: c.activite.id,
    });
    await validateSubject(c.db, a.id);
    await closeSubject(c.db, jete.id);

    const p = await pressionDuCompte(c.db);
    expect(p.taches).toMatchObject({
      arrivees: 4,
      resolues: 1,
      solde: 3,
      verdict: "depasse",
    });
    expect(p.taches.jours.at(-4)).toMatchObject({ arrivees: 4, resolues: 0 });
    expect(p.taches.jours.at(-3)).toMatchObject({ arrivees: 0, resolues: 1 });
    // Ce qui est écarté n'est pas arrivé : le sujet jeté ne pèse pas.
    expect(p.sujets).toMatchObject({
      arrivees: 2,
      resolues: 1,
      solde: 1,
      verdict: "monte",
    });
  });

  it("un compte sans rien suit : il n'y a aucune pression", async () => {
    const c = await decor("bilan-r2@relvo.test");
    const p = await pressionDuCompte(c.db);
    expect(p.taches).toMatchObject({ arrivees: 0, solde: 0, verdict: "suit" });
    expect(p.taches.jours).toHaveLength(14);
  });
});

describe("ce que Relvo a fait — ce mois-ci, ou depuis toujours (M47.6)", () => {
  it("le mois commence le premier, à Paris", () => {
    expect(premierDuMois("2026-12-19")).toBe("2026-12-01");
    expect(premierDuMois("2027-01-01")).toBe("2027-01-01");
  });

  it("ce mois, et tout : ce qui a été lu avant le premier ne compte que dans « tout »", async () => {
    const c = await decor("bilan-f1@relvo.test");
    const j = aujourdhui();
    const leMoisDernier = midi(jourPlus(premierDuMois(j), -3));
    await noterAuReleve(
      c.db,
      { messagesLus: 40, messagesSansTache: 31, reponsesPreparees: 2 },
      leMoisDernier,
    );
    await noterAuReleve(
      c.db,
      { messagesLus: 12, messagesSansTache: 9 },
      midi(premierDuMois(j)),
    );
    await noterAuReleve(c.db, { messagesLus: 3, messagesSansTache: 1 });
    // Une réponse préparée aujourd'hui, par le geste de Relvo.
    await createDraftReply(c.db, {
      to: "laurent@froid.fr",
      channel: "email",
      content: "Bonjour Laurent, le créneau me convient.",
    });

    expect(await ceQueRelvoAFait(c.db)).toEqual({
      mois: { lus: 15, sansTache: 10, preparees: 1 },
      tout: { lus: 55, sansTache: 41, preparees: 3 },
    });
  });

  it("le nettoyage n'y touche pas", async () => {
    const c = await decor("bilan-f2@relvo.test");
    await noterAuReleve(
      c.db,
      { messagesLus: 8, messagesSansTache: 6, reponsesPreparees: 1 },
      midi(jourPlus(aujourdhui(), -90)),
    );
    await nettoyerLeCompte(c.db, c.account.id);
    expect((await ceQueRelvoAFait(c.db)).tout).toEqual({
      lus: 8,
      sansTache: 6,
      preparees: 1,
    });
  });

  it("un compte où Relvo n'a rien lu compte zéro", async () => {
    const c = await decor("bilan-f3@relvo.test");
    const zero = { lus: 0, sansTache: 0, preparees: 0 };
    expect(await ceQueRelvoAFait(c.db)).toEqual({ mois: zero, tout: zero });
  });
});

describe("le Bilan, d'une lecture (M47.7)", () => {
  it("rend ce que chaque mesure rend seule, sur un journal construit", async () => {
    const c = await decor("bilan-b1@relvo.test");
    const j = aujourdhui();
    for (let ilYA = 3; ilYA <= 30; ilYA += 3) {
      await tache(c, {
        neeLe: jourPlus(j, -ilYA),
        faiteLe: jourPlus(j, -ilYA + 1),
      });
    }
    await tache(c, { pourLe: jourPlus(j, -1) });
    await tache(c, { pourLe: jourPlus(j, 1) });
    const sujet = await createSubject(c.db, {
      title: "Mariage Lefèvre",
      activityId: c.activite.id,
    });
    await validateSubject(c.db, sujet.id);
    await noterAuReleve(c.db, { messagesLus: 9, messagesSansTache: 7 });
    await createDraftReply(c.db, {
      to: "laurent@froid.fr",
      channel: "email",
      content: "Bonjour Laurent, le créneau me convient.",
    });

    const b = await lireLeBilan(c.db);
    expect(b.aujourdhui).toBe(j);
    expect(b.efficacite).toEqual(await efficaciteDeLaSemaine(c.db));
    expect(b.performance).toEqual(await performanceDuCompte(c.db));
    expect(b.performance).not.toBeNull();
    expect(b.elan).toEqual(await elanDuCompte(c.db));
    expect(b.elan).not.toBeNull();
    expect(b.pression).toEqual(await pressionDuCompte(c.db));
    expect(b.relvo).toEqual(await ceQueRelvoAFait(c.db));
    expect(b.relvo.tout).toEqual({ lus: 9, sansTache: 7, preparees: 1 });
    expect(b.efficacite.plusTard).toBe(1);
  });

  it("un compte neuf : aucun chiffre qui ne tienne à rien", async () => {
    const c = await decor("bilan-b2@relvo.test");
    const b = await lireLeBilan(c.db);
    expect(b.efficacite.part).toBeNull();
    expect(b.performance).toBeNull();
    expect(b.elan).toBeNull();
    expect(b.pression.taches).toMatchObject({ arrivees: 0, resolues: 0 });
    expect(b.relvo.tout).toEqual({ lus: 0, sansTache: 0, preparees: 0 });
  });
});
