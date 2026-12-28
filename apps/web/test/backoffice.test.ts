import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  LE_RESTE,
  PAGES_DU_BACKOFFICE,
  anneau,
  barres,
  courbe,
  cronsManques,
  duree,
  dureeDuPassage,
  empilees,
  etatDeLaMessagerie,
  etatDeLInference,
  etatDeWhatsApp,
  etatDuServeur,
  etatDuStockage,
  euros,
  initialeDuJour,
  jourCourt,
  largeurDeRang,
  lireLeTri,
  moisDe,
  niveauxDePresence,
  partsDeLInference,
  premiersEtLeReste,
} from "@/lib/backoffice";

// LE BACKOFFICE (M52) — ses états, ses mots et la géométrie de ses
// graphiques. Les chiffres viennent du domaine ; ici, ce qu'on en dit et
// comment on les trace.

describe("les pages du backoffice", () => {
  it("chaque adresse nommée a sa page — un widget n'ouvre pas sur rien", () => {
    for (const adresse of Object.values(PAGES_DU_BACKOFFICE)) {
      const page = resolve(
        import.meta.dirname,
        `../src/app/(shell)${adresse}/page.tsx`,
      );
      expect(existsSync(page), adresse).toBe(true);
    }
  });
});

describe("le mot de l'écran", () => {
  it("le backoffice dit « IA », jamais « inférence » — hors des commentaires", () => {
    const racine = resolve(import.meta.dirname, "../src");
    const fichiers = (dossier: string): string[] =>
      readdirSync(resolve(racine, dossier), { withFileTypes: true }).flatMap(
        (e) =>
          e.isDirectory()
            ? fichiers(`${dossier}/${e.name}`)
            : /\.tsx?$/.test(e.name)
              ? [`${dossier}/${e.name}`]
              : [],
      );
    const ecrans = [
      ...fichiers("app/(shell)/admin"),
      ...fichiers("components/admin"),
    ];
    expect(ecrans.length).toBeGreaterThan(10);
    for (const fichier of ecrans) {
      const dit = readFileSync(resolve(racine, fichier), "utf8")
        .split("\n")
        .filter((ligne) => !/^\s*(\/\/|\/\*|\*)/.test(ligne))
        .join("\n");
      expect(dit, fichier).not.toMatch(/inférence/i);
    }
  });
});

describe("un état se dit en un mot et une couleur", () => {
  it("l'inférence : dans le plafond, près, dépassé — et un mois qui le dépassera", () => {
    const i = (coutMoisEur: number, projectionEur: number) =>
      etatDeLInference({ coutMoisEur, projectionEur, plafondEur: 100 });
    expect(i(41, 46)).toEqual({ mot: "Dans le plafond", ton: "fait" });
    expect(i(41, 120)).toEqual({ mot: "Dépassera le plafond", ton: "attente" });
    expect(i(80, 90)).toEqual({ mot: "Près du plafond", ton: "attente" });
    expect(i(100, 100)).toEqual({ mot: "Plafond dépassé", ton: "urgent" });
    expect(
      etatDeLInference({ coutMoisEur: 5, projectionEur: 5, plafondEur: 0 }).ton,
    ).toBe("neutre");
  });

  it("le stockage : à l'aise, près du repère, dépassé", () => {
    expect(etatDuStockage(3.4, 10)).toEqual({ mot: "À l'aise", ton: "fait" });
    expect(etatDuStockage(8, 10).ton).toBe("attente");
    expect(etatDuStockage(10, 10).ton).toBe("urgent");
    expect(etatDuStockage(5, 0).ton).toBe("fait");
  });

  it("le serveur : tout tourne, sauf un silence de douze heures ou un échec du jour", () => {
    const now = new Date("2026-12-28T12:00:00Z");
    const ilYA = (h: number) => new Date(now.getTime() - h * 3_600_000);
    expect(
      etatDuServeur({ dernierMessageAt: ilYA(0.1), echecsDuJour: 0, now }),
    ).toEqual({ mot: "Tout tourne", ton: "fait" });
    expect(
      etatDuServeur({ dernierMessageAt: ilYA(1), echecsDuJour: 2, now }),
    ).toEqual({ mot: "2 échecs aujourd'hui", ton: "attente" });
    // Le silence passe devant : rien n'échoue quand rien n'arrive.
    expect(
      etatDuServeur({ dernierMessageAt: ilYA(14.5), echecsDuJour: 1, now }),
    ).toEqual({ mot: "Rien depuis 15 h", ton: "attente" });
    expect(
      etatDuServeur({ dernierMessageAt: null, echecsDuJour: 0, now }).mot,
    ).toBe("Rien reçu");
  });

  it("le serveur WhatsApp : ne répond pas passe devant tout", () => {
    expect(
      etatDeWhatsApp({ repond: true, aReconnecter: 0, bloquees: 0 }),
    ).toEqual({ mot: "Répond", ton: "fait" });
    expect(
      etatDeWhatsApp({ repond: true, aReconnecter: 2, bloquees: 1 }),
    ).toEqual({ mot: "2 à reconnecter", ton: "attente" });
    expect(
      etatDeWhatsApp({ repond: true, aReconnecter: 0, bloquees: 1 }).mot,
    ).toBe("1 bloquée");
    expect(
      etatDeWhatsApp({ repond: false, aReconnecter: 3, bloquees: 0 }),
    ).toEqual({ mot: "Ne répond pas", ton: "urgent" });
  });

  it("une messagerie : bloquée n'est pas « à reconnecter »", () => {
    const e = (status: string | null, aReconnecter = false, bloquee = false) =>
      etatDeLaMessagerie({ status, aReconnecter, bloquee }).mot;
    expect(e("connected")).toBe("Reliée");
    expect(e("error", true)).toBe("À reconnecter");
    expect(e("error", false, true)).toBe("Bloquée par WhatsApp");
    expect(e("pending")).toBe("En cours de liaison");
    expect(e(null)).toBe("Non reliée");
  });
});

describe("les crons (M52.9)", () => {
  const cron = (...etats: string[]) => ({
    jours: etats.map((etat) => ({ etat })),
  });

  it("un passage manqué hier ou avant-hier se compte ; aujourd'hui et plus loin, non", () => {
    expect(cronsManques([cron("manque", "passe", "manque", "inconnu")])).toBe(
      1,
    );
    expect(
      cronsManques([
        cron("passe", "manque", "manque", "manque"),
        cron("passe", "passe", "manque", "inconnu"),
      ]),
    ).toBe(3);
    expect(
      cronsManques([cron("manque", "passe", "interrompu", "manque")]),
    ).toBe(0);
  });

  it("un cron manqué passe devant tout le reste de l'état du serveur", () => {
    const now = new Date("2026-12-28T12:00:00Z");
    expect(
      etatDuServeur({
        dernierMessageAt: now,
        echecsDuJour: 0,
        cronsManques: 1,
        now,
      }),
    ).toEqual({ mot: "Un cron manqué", ton: "urgent" });
    expect(
      etatDuServeur({
        dernierMessageAt: null,
        echecsDuJour: 3,
        cronsManques: 2,
        now,
      }).mot,
    ).toBe("2 crons manqués");
  });

  it("l'initiale d'un jour, la durée d'un passage", () => {
    expect(initialeDuJour("2026-12-28")).toBe("L");
    expect(initialeDuJour("2026-12-27")).toBe("D");
    expect(dureeDuPassage(48_200)).toBe("48 s");
    expect(dureeDuPassage(125_000)).toBe("2 min 05");
  });
});

describe("les mots", () => {
  it("un montant, un jour, un mois, une durée", () => {
    expect(euros(6.4)).toBe("6,40 €");
    expect(euros(100, true)).toBe("100 €");
    expect(jourCourt("2026-12-15")).toBe("15 déc.");
    expect(jourCourt("2026-12-01")).toBe("1ᵉʳ déc.");
    expect(moisDe("2026-12-28")).toBe("décembre");
    const now = new Date("2026-12-28T12:00:00Z");
    expect(duree(new Date("2026-12-28T11:56:00Z"), now)).toEqual(["4", "min"]);
    expect(duree(new Date("2026-12-28T09:00:00Z"), now)).toEqual(["3", "h"]);
    expect(duree(new Date("2026-12-25T12:00:00Z"), now)).toEqual(["3", "j"]);
    expect(duree(null, now)).toBeNull();
  });

  it("où part l'argent : des noms du dirigeant, les mêmes additionnés, le reste à la fin", () => {
    const parts = partsDeLInference([
      { sollicitation: "lecture", coutEur: 24 },
      { sollicitation: "resume-piece-jointe", coutEur: 1 },
      { sollicitation: "analyse-piece-jointe", coutEur: 2 },
      { sollicitation: "inconnue", coutEur: 30 },
      { sollicitation: "dictee", coutEur: 0 },
    ]);
    expect(parts).toEqual([
      { nom: "Lire les messages", valeur: 24 },
      { nom: "Lire les pièces jointes", valeur: 3 },
      { nom: LE_RESTE, valeur: 30 },
    ]);
  });

  it("où part l'argent : cinq parts au plus, la dernière rassemble", () => {
    const parts = partsDeLInference(
      [
        { sollicitation: "lecture", coutEur: 6 },
        { sollicitation: "echange", coutEur: 5 },
        { sollicitation: "brouillon", coutEur: 4 },
        { sollicitation: "dictee", coutEur: 3 },
        { sollicitation: "analyse-de-lecture", coutEur: 2 },
        { sollicitation: "ingestion-connaissances", coutEur: 1 },
      ],
      5,
    );
    expect(parts).toHaveLength(5);
    expect(parts.at(-1)).toEqual({ nom: LE_RESTE, valeur: 3 });
    expect(parts.reduce((s, p) => s + p.valeur, 0)).toBe(21);
  });

  it("les premiers d'une liste, et le reste sous un nom", () => {
    const lignes = [5, 4, 3, 2, 1].map((valeur) => ({
      nom: `c${valeur}`,
      valeur,
    }));
    const reste = (n: number, valeur: number) => ({
      nom: `${n} autres`,
      valeur,
    });
    expect(premiersEtLeReste(lignes, 5, reste)).toHaveLength(5);
    expect(premiersEtLeReste(lignes, 3, reste)).toEqual([
      { nom: "c5", valeur: 5 },
      { nom: "c4", valeur: 4 },
      { nom: "3 autres", valeur: 6 },
    ]);
  });

  it("un tri inconnu retombe sur la dernière activité", () => {
    expect(lireLeTri("cout")).toBe("cout");
    expect(lireLeTri("n'importe")).toBe("activite");
    expect(lireLeTri(undefined)).toBe("activite");
  });
});

describe("la géométrie des graphiques", () => {
  it("des barres : la plus haute touche le haut, zéro garde un trait, la moyenne se place", () => {
    const g = barres([0, 5, 10], { largeur: 96, hauteur: 44, ecart: 3 });
    expect(g.barres.map((b) => b.h)).toEqual([2, 20, 40]);
    expect(g.barres.map((b) => b.x)).toEqual([0, 33, 66]);
    expect(g.barres[2].y).toBe(4);
    expect(g.barres[0].l).toBe(30);
    // Moyenne 5 sur un maximum de 10 : à mi-hauteur utile.
    expect(g.moyenne).toBe(24);
  });

  it("des barres toutes nulles ne divisent pas par zéro", () => {
    const g = barres([0, 0], { largeur: 10, hauteur: 20 });
    expect(g.barres.every((b) => b.h === 2)).toBe(true);
    expect(g.moyenne).toBe(20);
  });

  it("deux séries empilées partagent l'échelle de leur somme", () => {
    const pas = empilees([4, 0, 0], [4, 2, 0], {
      largeur: 30,
      hauteur: 44,
      ecart: 0,
    });
    expect(pas[0].bas.h + pas[0].haut.h).toBe(40);
    expect(pas[1].bas.h).toBe(0);
    expect(pas[1].haut.h).toBe(10);
    expect(pas.map((p) => p.vide)).toEqual([false, false, true]);
  });

  it("une courbe va d'un bord à l'autre, à l'échelle qu'on lui donne", () => {
    const c = courbe([0, 10], 10, { largeur: 110, hauteur: 60, marge: 5 });
    expect(c.trace).toBe("M5 55L105 5");
    expect(c.fin).toEqual({ x: 105, y: 5 });
    // Sans échelle, tout reste en bas.
    expect(courbe([0, 0], 0, { largeur: 110, hauteur: 60 }).fin.y).toBe(55);
  });

  it("un anneau : son arc suit la part, bornée entre rien et tout", () => {
    const moitie = anneau(0.5, 104, 12);
    expect(moitie.rayon).toBe(44);
    expect(moitie.plein).toBeCloseTo(moitie.tour / 2, 0);
    expect(anneau(3, 104, 12).plein).toBe(anneau(1, 104, 12).tour);
    expect(anneau(-1, 104, 12).plein).toBe(0);
  });

  it("une barre de rang n'est jamais invisible quand il y a quelque chose", () => {
    expect(largeurDeRang(0, 24)).toBe(0);
    expect(largeurDeRang(0.1, 24)).toBe(4);
    expect(largeurDeRang(12, 24)).toBe(50);
    expect(largeurDeRang(30, 24)).toBe(100);
    expect(largeurDeRang(5, 0)).toBe(0);
  });

  it("la présence : rien, un peu, beaucoup — face à ses propres jours actifs", () => {
    expect(niveauxDePresence([0, 1, 4, 9, 0])).toEqual([0, 1, 2, 2, 0]);
    expect(niveauxDePresence([0, 0])).toEqual([0, 0]);
  });
});
