import { describe, expect, it } from "vitest";
import {
  grilleDuMois,
  heureProposee,
  jourEnClair,
  minutesDeMolette,
  moisVoisin,
  nomDuMois,
} from "../src/lib/tache-date";

// LE CALENDRIER ET LES MOLETTES D'UNE TÂCHE (M38.3) — leurs calculs.
// Mardi 15 décembre 2026, 10 h 10 à Paris.
const now = new Date("2026-12-15T09:10:00.000Z");

describe("la grille d'un mois", () => {
  it("couvre le mois en semaines entières, du lundi au dimanche — décembre 2026 : du 30 novembre au 3 janvier", () => {
    const grille = grilleDuMois("2026-12");
    expect(grille).toHaveLength(35);
    expect(grille[0]).toEqual({
      jour: "2026-11-30",
      numero: 30,
      duMois: false,
      libelle: "30 novembre",
    });
    expect(grille[1]).toMatchObject({ jour: "2026-12-01", duMois: true });
    expect(grille[34]).toMatchObject({ jour: "2027-01-03", duMois: false });
  });

  it("un mois qui commence un lundi n'a pas de jour d'avant ; un mois long sur six semaines les a toutes", () => {
    expect(grilleDuMois("2027-02")[0]).toMatchObject({
      jour: "2027-02-01",
      duMois: true,
    });
    expect(grilleDuMois("2027-02")).toHaveLength(28);
    expect(grilleDuMois("2027-05")).toHaveLength(42);
  });

  it("passe d'un mois à l'autre, d'une année à l'autre, et dit son nom", () => {
    expect(moisVoisin("2026-12", 1)).toBe("2027-01");
    expect(moisVoisin("2027-01", -1)).toBe("2026-12");
    expect(nomDuMois("2026-12")).toBe("Décembre 2026");
  });
});

describe("le jour en clair", () => {
  it("un jour proche se dit d'un mot, avec la date entière à côté", () => {
    expect(jourEnClair("2026-12-15", now)).toEqual({
      mot: "Aujourd'hui",
      detail: "mardi 15 décembre",
    });
    expect(jourEnClair("2026-12-16", now).mot).toBe("Demain");
    expect(jourEnClair("2026-12-14", now).mot).toBe("Hier");
  });

  it("sinon le jour de la semaine, et la date sans le redire ; l'année quand ce n'est pas la nôtre", () => {
    expect(jourEnClair("2026-12-18", now)).toEqual({
      mot: "Vendredi",
      detail: "18 décembre",
    });
    expect(jourEnClair("2027-01-04", now)).toEqual({
      mot: "Lundi",
      detail: "4 janvier 2027",
    });
  });
});

describe("les molettes", () => {
  it("propose la prochaine demi-heure, à l'heure de Paris", () => {
    expect(heureProposee(now)).toBe("10:30");
    expect(heureProposee(new Date("2026-12-15T09:30:00.000Z"))).toBe("11:00");
    expect(heureProposee(new Date("2026-12-15T22:45:00.000Z"))).toBe("00:00");
  });

  it("compte les minutes de cinq en cinq, sans perdre une minute posée entre deux", () => {
    expect(minutesDeMolette("30")).toHaveLength(12);
    expect(minutesDeMolette("32")).toEqual([
      "00",
      "05",
      "10",
      "15",
      "20",
      "25",
      "30",
      "32",
      "35",
      "40",
      "45",
      "50",
      "55",
    ]);
  });
});
