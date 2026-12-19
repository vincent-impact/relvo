import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Bilan, Elan, Pression } from "@relvo/db";
import {
  CarteEfficacite,
  CarteElan,
  CartePerformance,
} from "@/components/bilan/indicateurs";
import { PanneauxAGlisser } from "@/components/bilan/panneaux";
import { CarteDePression } from "@/components/bilan/pression";
import { CeQueRelvoAFaitPourVous } from "@/components/bilan/relvo-a-fait";
import {
  BILAN,
  COURBES,
  MOTS_DU_BILAN,
  SOUS_PRESSION,
  VERDICTS,
  aiguilleDeLaJauge,
  auDixieme,
  avecSigne,
  barresDeLElan,
  direDeLElan,
  direDeLHabitude,
  direDeLaPression,
  direDePlusTard,
  direDesFaites,
  direDuRythme,
  enClair,
  estAJour,
  fermerVers,
  jourEnCourt,
  matiereDuBilan,
  motDuCompte,
  tourDeLAnneau,
  tracerLaPression,
} from "@/lib/bilan";
import { DOCK_DROITE, DOCK_GAUCHE } from "@/lib/dock";

// LE BILAN (M47.7, M47.9) — ses mots, sa géométrie, ses cartes. Les chiffres
// sont tenus par les tests du domaine (`packages/db/test/bilan.test.ts`) ; ici,
// comment ils se disent et se tracent, contre les planches `M-Bilan*`.

const lire = (chemin: string) =>
  readFileSync(join(__dirname, "..", chemin), "utf8");
const rendre = (element: React.ReactElement) => renderToStaticMarkup(element);

/** Les six semaines des planches, le 19 décembre 2026. */
const ELAN: Elan = {
  moyenne: 12.6,
  semaines: [
    { lundi: "2026-11-09", faites: 11, enCours: false, etoile: false },
    { lundi: "2026-11-16", faites: 16, enCours: false, etoile: true },
    { lundi: "2026-11-23", faites: 9, enCours: false, etoile: false },
    { lundi: "2026-11-30", faites: 13, enCours: false, etoile: true },
    { lundi: "2026-12-07", faites: 14, enCours: false, etoile: true },
    { lundi: "2026-12-14", faites: 9, enCours: true, etoile: false },
  ],
};

/** Les quatorze jours de la planche `M-Bilan` : 64 arrivées, 57 résolues. */
const ARRIVEES = [3, 5, 4, 6, 2, 1, 4, 7, 5, 4, 6, 3, 8, 6];
const RESOLUES = [2, 4, 5, 5, 3, 1, 3, 5, 6, 5, 5, 4, 5, 4];
const PRESSION: Pression = {
  jours: ARRIVEES.map((arrivees, i) => ({
    jour: `2026-12-${String(6 + i).padStart(2, "0")}`,
    arrivees,
    resolues: RESOLUES[i]!,
  })),
  arrivees: 64,
  resolues: 57,
  solde: 7,
  verdict: "monte",
};

const VIDE: Pression = {
  jours: PRESSION.jours.map((j) => ({ ...j, arrivees: 0, resolues: 0 })),
  arrivees: 0,
  resolues: 0,
  solde: 0,
  verdict: "suit",
};

describe("les nombres", () => {
  it("le signe se dit, et le moins est un vrai moins", () => {
    expect(avecSigne(22)).toBe("+22");
    expect(avecSigne(-31)).toBe("−31");
    expect(avecSigne(0)).toBe("0");
  });

  it("un chiffre après la virgule, à la française", () => {
    expect(auDixieme(4.4286)).toBe("4,4");
    expect(auDixieme(3.595)).toBe("3,6");
    expect(auDixieme(2)).toBe("2,0");
    expect(enClair(1287)).toMatch(/^1\s287$/);
  });
});

describe("l'efficacité", () => {
  it("« 9 faites sur 14 », accordé", () => {
    expect(direDesFaites({ faites: 9, total: 14 })).toBe("9 faites sur 14");
    expect(direDesFaites({ faites: 1, total: 3 })).toBe("1 faite sur 3");
    expect(direDesFaites({ faites: 0, total: 4 })).toBe("0 faite sur 4");
  });

  it("ce qui est prévu plus tard se dit à part — « demain » quand tout l'est", () => {
    expect(direDePlusTard({ plusTard: 3, plusTardDemain: false })).toBe(
      "3 prévues plus tard ne comptent pas",
    );
    expect(direDePlusTard({ plusTard: 4, plusTardDemain: true })).toBe(
      "4 prévues demain ne comptent pas",
    );
    expect(direDePlusTard({ plusTard: 1, plusTardDemain: true })).toBe(
      "1 prévue demain ne compte pas",
    );
    expect(direDePlusTard({ plusTard: 0, plusTardDemain: false })).toBeNull();
  });

  it("l'anneau trace la part faite — celui de la planche à 64 %", () => {
    const { trace, tour } = tourDeLAnneau(64);
    expect(tour).toBeCloseTo(251.3, 1);
    expect(trace).toBeCloseTo(160.8, 1);
    expect(tourDeLAnneau(100).trace).toBeCloseTo(251.3, 1);
    expect(tourDeLAnneau(0).trace).toBe(0);
    expect(estAJour(100)).toBe(true);
    expect(estAJour(99)).toBe(false);
  });

  it("la carte : la part, les faites, ce qui ne compte pas — verte à cent pour cent", () => {
    const courant = rendre(
      createElement(CarteEfficacite, {
        efficacite: {
          faites: 9,
          total: 14,
          part: 64,
          plusTard: 3,
          plusTardDemain: false,
        },
      }),
    );
    expect(courant).toContain("Efficacité : 64 % du travail achevé");
    expect(courant).toContain("9 faites sur 14");
    expect(courant).toContain("3 prévues plus tard ne comptent pas");
    expect(courant).toContain("var(--relvo)");
    expect(courant).not.toContain("var(--bilan-avance)");

    const aJour = rendre(
      createElement(CarteEfficacite, {
        efficacite: {
          faites: 12,
          total: 12,
          part: 100,
          plusTard: 4,
          plusTardDemain: true,
        },
      }),
    );
    expect(aJour).toContain("var(--bilan-avance)");
    expect(aJour).toContain("4 prévues demain ne comptent pas");
  });
});

describe("la performance", () => {
  it("le rythme et l'habitude, au dixième", () => {
    expect(direDuRythme({ rythme: 4.43 })).toBe("4,4 tâches par jour");
    expect(direDuRythme({ rythme: 1.29 })).toBe("1,3 tâche par jour");
    expect(direDeLHabitude({ habitude: 3.6 })).toBe("d’habitude 3,6");
  });

  it("l'aiguille de la jauge, aux points des planches", () => {
    expect(aiguilleDeLaJauge(22)).toEqual({ x: 91.3, y: 25.1, sens: 1 });
    expect(aiguilleDeLaJauge(35)).toEqual({ x: 104.4, y: 37.9, sens: 1 });
    expect(aiguilleDeLaJauge(-31)).toEqual({ x: 23.1, y: 33.4, sens: 0 });
    // À la moyenne, elle est sur le repère ; au-delà de la jauge, elle s'arrête.
    expect(aiguilleDeLaJauge(0)).toEqual({ x: 62, y: 16, sens: 1 });
    expect(aiguilleDeLaJauge(400)).toEqual(aiguilleDeLaJauge(55));
    expect(aiguilleDeLaJauge(-100)).toEqual(aiguilleDeLaJauge(-55));
    expect(aiguilleDeLaJauge(55).y).toBeLessThan(68);
  });

  it("la carte : l'écart signé, orangé quand on est en deçà de sa moyenne", () => {
    const devance = rendre(
      createElement(CartePerformance, {
        performance: { rythme: 4.4, habitude: 3.6, ecart: 22 },
      }),
    );
    expect(devance).toContain(
      "Performance : +22 % par rapport à votre moyenne",
    );
    expect(devance).toContain("4,4 tâches par jour");
    expect(devance).toContain("d’habitude 3,6");
    expect(devance).not.toContain("var(--bilan-pression)");

    const enDeca = rendre(
      createElement(CartePerformance, {
        performance: { rythme: 2.1, habitude: 3.1, ecart: -31 },
      }),
    );
    expect(enDeca).toContain("−31");
    expect(enDeca).toContain("var(--bilan-pression)");
  });
});

describe("l'élan", () => {
  it("six barres à l'échelle de la plus haute, et le trait de la moyenne — les hauteurs de la planche", () => {
    const { barres, bas, moyenne } = barresDeLElan(ELAN);
    expect(barres.map((b) => b.hauteur)).toEqual([34, 50, 28, 41, 44, 28]);
    expect(barres.map((b) => b.dire)).toEqual([
      "9 nov.",
      "16 nov.",
      "23 nov.",
      "30 nov.",
      "7 déc.",
      "cette sem.",
    ]);
    expect(barres.at(-1)).toMatchObject({ enCours: true, etoile: false });
    expect(bas).toBe(56);
    expect(moyenne).toBe(13);
    expect(jourEnCourt("2026-12-01")).toBe("1 déc.");
  });

  it("une semaine sans rien n'a pas de barre, une semaine maigre en garde une", () => {
    const maigre: Elan = {
      moyenne: 20,
      semaines: ELAN.semaines.map((s, i) => ({
        ...s,
        faites: i === 0 ? 0 : i === 1 ? 1 : 40,
      })),
    };
    const { barres } = barresDeLElan(maigre);
    expect(barres[0]!.hauteur).toBe(0);
    expect(barres[1]!.hauteur).toBe(3);
    expect(barres[2]!.hauteur).toBe(50);
  });

  it("la carte : les étoiles, la semaine en cours, la légende — et ce qu'on en entend", () => {
    const html = rendre(createElement(CarteElan, { elan: ELAN }));
    expect(direDeLElan(ELAN)).toBe(
      "Tâches résolues par semaine : 9 nov. 11, 16 nov. 16 avec une étoile, 23 nov. 9, 30 nov. 13 avec une étoile, 7 déc. 14 avec une étoile, cette sem. 9. Moyenne : 13",
    );
    expect(html).toContain("Votre élan");
    expect(html).toContain("tâches résolues, par semaine");
    expect(html).toContain("semaine finie sans retard");
    expect(html).toContain("votre moyenne");
    // Trois étoiles sur les barres, une dans la légende.
    expect(html.split("var(--bilan-etoile)").length - 1).toBe(4 * 2);
  });
});

describe("la pression, et la réponse", () => {
  it("les quatre verdicts ont leur mot et leur ton", () => {
    expect(VERDICTS.avance).toEqual({
      mot: "Vous prenez de l’avance",
      ton: "avance",
    });
    expect(VERDICTS.suit).toEqual({ mot: "Vous suivez", ton: "avance" });
    expect(VERDICTS.monte).toEqual({
      mot: "La pression monte",
      ton: "attente",
    });
    expect(VERDICTS.depasse).toEqual({
      mot: "La pression vous dépasse",
      ton: "depasse",
    });
  });

  it("les mots s'accordent au nombre, et à ce qu'on compte", () => {
    expect(motDuCompte("taches", "arrivees", 64)).toBe("arrivées");
    expect(motDuCompte("taches", "resolues", 1)).toBe("résolue");
    expect(motDuCompte("sujets", "arrivees", 23)).toBe("ouverts");
    expect(motDuCompte("sujets", "resolues", 0)).toBe("terminé");
    expect(direDeLaPression("taches", PRESSION)).toBe(
      "Tâches sur quatorze jours : 64 arrivées, 57 résolues. La pression monte.",
    );
  });

  it("les deux courbes, à la même échelle : celles de la planche", () => {
    const t = tracerLaPression(PRESSION);
    const nombres = (d: string) => d.match(/-?\d+\.\d/g)!.map(Number);
    // « M4.0 60.2C7.7 57.2 18.9 43.3 26.3 41.8… » sur la planche.
    const debut = [4.0, 60.2, 7.7, 57.2, 18.9, 43.3, 26.3, 41.8];
    nombres(t.arrivees)
      .slice(0, debut.length)
      .forEach((n, i) => expect(n).toBeCloseTo(debut[i]!, 0.5));
    // Quatorze points : un départ, treize tronçons.
    expect(t.arrivees.split("C")).toHaveLength(14);
    expect(t.resolues.split("C")).toHaveLength(14);
    // Aujourd'hui : le jour le plus chargé (8) touche le sommet, les autres sont dessous.
    expect(t.dernier.arrivees.x).toBe(COURBES.droite);
    expect(t.dernier.arrivees.y).toBeCloseTo(32.5, 1);
    expect(t.dernier.resolues.y).toBeCloseTo(51.0, 1);
    // Le jour le plus chargé (le treizième, 8 arrivées) touche le sommet.
    const treizieme = nombres(t.arrivees.split("C")[12]!).slice(-2);
    expect(treizieme[1]).toBe(COURBES.sommet);
  });

  it("sans rien, deux traits sur l'axe — et une surface se referme d'un bord à l'autre", () => {
    const t = tracerLaPression(VIDE);
    expect(t.dernier.arrivees).toEqual({ x: COURBES.droite, y: COURBES.axe });
    expect(t.arrivees).toBe(t.resolues);
    expect(fermerVers("M4.0 60.2", 0)).toBe("M4.0 60.2L294.0 0L4.0 0Z");
  });

  it("la carte : le nom, le verdict, les deux légendes, les trois nombres", () => {
    const taches = rendre(
      createElement(CarteDePression, { quoi: "taches", pression: PRESSION }),
    );
    expect(taches).toContain("La pression monte");
    expect(taches).toContain("bg-attente-fond");
    expect(taches).toContain("pression : arrivées");
    expect(taches).toContain("réponse : résolues");
    expect(taches).toContain("il y a 14 jours");
    expect(taches).toMatch(/<b[^>]*>64<\/b> arrivées/);
    expect(taches).toMatch(/<b[^>]*>57<\/b> résolues/);
    expect(taches).toMatch(/<b[^>]*>\+7<\/b> en attente/);

    const sujets = rendre(
      createElement(CarteDePression, {
        quoi: "sujets",
        pression: {
          ...PRESSION,
          arrivees: 39,
          resolues: 49,
          solde: -10,
          verdict: "avance",
        },
      }),
    );
    expect(sujets).toContain("Vous prenez de l’avance");
    expect(sujets).toContain("bg-fait-fond");
    expect(sujets).toContain("pression : ouverts");
    expect(sujets).toMatch(/<b[^>]*>−10<\/b> en attente/);
    // Deux cartes sur la même page : leurs découpes ne se marchent pas dessus.
    expect(taches).toContain('id="bilan-sur-reponse-taches"');
    expect(sujets).toContain('id="bilan-sur-reponse-sujets"');

    const depasse = rendre(
      createElement(CarteDePression, {
        quoi: "taches",
        pression: { ...PRESSION, verdict: "depasse" },
      }),
    );
    expect(depasse).toContain("La pression vous dépasse");
    expect(depasse).toContain("text-urgent-texte");
  });

  it("les panneaux se font glisser, et disent lequel on regarde", () => {
    const html = rendre(
      createElement(PanneauxAGlisser, {
        libelle: MOTS_DU_BILAN.pression.glisser,
        noms: [SOUS_PRESSION.taches.nom, SOUS_PRESSION.sujets.nom],
        children: createElement("span", null, "panneau"),
      }),
    );
    expect(html).toContain('aria-label="Tâches et Sujets : faites glisser"');
    expect(html).toContain('aria-label="Tâches, 1 sur 2"');
    expect(html).toContain("snap-x");
  });
});

describe("ce que Relvo a fait pour vous", () => {
  const fait = {
    mois: { lus: 412, sansTache: 301, preparees: 19 },
    tout: { lus: 1699, sansTache: 1265, preparees: 77 },
  };

  it("trois lignes, ce mois-ci d'abord, et le segment qui choisit", () => {
    const html = rendre(createElement(CeQueRelvoAFaitPourVous, { fait }));
    expect(html).toContain("Ce que Relvo a fait pour vous");
    expect(html).toMatch(/aria-pressed="true"[^>]*>Ce mois</);
    expect(html).toMatch(/aria-pressed="false"[^>]*>Tout</);
    expect(html).toContain("messages lus à votre place");
    expect(html).toContain("ne demandaient rien de vous");
    expect(html).toContain("réponses préparées");
    expect(html).toContain(">412<");
    expect(html).toContain(">301<");
    expect(html).toContain(">19<");
    expect(html).not.toContain("1 699");
  });

  it("deux familles de chiffres, jamais mêlées, et aucun temps gagné (invariant n° 37)", () => {
    const mots = JSON.stringify(MOTS_DU_BILAN).toLowerCase();
    for (const interdit of ["gagn", "heure", "minute", "économis"]) {
      expect(mots, interdit).not.toContain(interdit);
    }
    // La zone de Relvo ne lit que ce que Relvo a fait.
    const zone = lire("src/components/bilan/relvo-a-fait.tsx");
    expect(zone).not.toMatch(/efficacite|performance|pression\b|elan/i);
    // Et les indicateurs ne lisent rien de Relvo.
    expect(lire("src/components/bilan/indicateurs.tsx")).not.toMatch(
      /relvo\.|FaitParRelvo/,
    );
  });
});

describe("sans matière, une carte le dit (M47.9)", () => {
  const neuf: Pick<Bilan, "efficacite" | "performance" | "elan" | "pression"> =
    {
      efficacite: {
        faites: 0,
        total: 0,
        part: null,
        plusTard: 0,
        plusTardDemain: false,
      },
      performance: null,
      elan: null,
      pression: { taches: VIDE, sujets: VIDE },
    };

  it("un compte neuf : rien n'a de matière", () => {
    expect(matiereDuBilan(neuf, false)).toEqual({
      efficacite: false,
      performance: false,
      elan: false,
      pression: false,
    });
  });

  it("chaque carte attend ce qui lui manque, et rien d'autre", () => {
    // Une première tâche : l'efficacité se montre, le reste attend.
    const premiere = {
      ...neuf,
      efficacite: { ...neuf.efficacite, total: 1, part: 0 },
    };
    expect(matiereDuBilan(premiere, false)).toMatchObject({
      efficacite: true,
      performance: false,
      elan: false,
    });
    // Une messagerie reliée : la pression se montre, même à plat.
    expect(matiereDuBilan(neuf, true).pression).toBe(true);
    // Sans messagerie, mais des tâches posées à la main : elle se montre aussi.
    expect(
      matiereDuBilan(
        { ...neuf, pression: { taches: PRESSION, sujets: VIDE } },
        false,
      ).pression,
    ).toBe(true);
    // Deux semaines de relevé : la performance et l'élan.
    expect(
      matiereDuBilan(
        {
          ...neuf,
          performance: { rythme: 1, habitude: 1, ecart: 0 },
          elan: ELAN,
        },
        false,
      ),
    ).toMatchObject({ performance: true, elan: true });
  });

  it("une carte sans matière dit ce qui lui manque, et ne montre aucun chiffre", () => {
    const cartes = [
      rendre(createElement(CarteEfficacite, { efficacite: neuf.efficacite })),
      rendre(createElement(CartePerformance, { performance: null })),
      rendre(createElement(CarteElan, { elan: null })),
    ];
    expect(cartes[0]).toContain(MOTS_DU_BILAN.efficacite.manque);
    expect(cartes[1]).toContain(MOTS_DU_BILAN.performance.manque);
    expect(cartes[2]).toContain(MOTS_DU_BILAN.elan.manque);
    for (const carte of cartes) {
      expect(carte).not.toContain("<svg");
      expect(carte.replace(/<[^>]+>/g, "")).not.toMatch(/\d/);
    }
  });

  it("l'écran s'ouvre toujours : sans messagerie, la pression mène à en relier une", () => {
    const page = lire("src/app/(shell)/(app)/bilan/page.tsx");
    expect(page).toContain("matiere.pression ?");
    expect(page).toContain("m.pression.manque");
    expect(page).toContain("adresseDuParcours(BOITE.cle, BILAN)");
    expect(page).not.toMatch(/redirect\(|notFound\(/);
  });
});

describe("l'écran", () => {
  it("lit tout d'une lecture du domaine, et ne compte rien lui-même", () => {
    const page = lire("src/app/(shell)/(app)/bilan/page.tsx");
    expect(page).toContain("lireLeBilan(db)");
    expect(page).not.toMatch(/\.count\(|\.findMany\(|eventLog|dailyTally/);
    // Ni liste de sujets, ni ligne de sujet.
    expect(page).not.toMatch(/SubjectRow|subject-row|listSubjects/);
  });

  it("vit à son adresse, et allume Paramètres dans le dock", () => {
    expect(BILAN).toBe("/bilan");
    expect(
      [...DOCK_GAUCHE, ...DOCK_DROITE]
        .filter((p) => p.ouvre("/bilan"))
        .map((p) => p.label),
    ).toEqual(["Paramètres"]);
    expect(lire("next.config.ts")).not.toContain('source: "/bilan"');
  });
});
