import { describe, expect, it } from "vitest";
import {
  CASES_DE_SUJETS,
  activiteRegardee,
  adresseDesSujets,
  caseDemandee,
  compteursDesSujets,
  deLActivite,
  pastillesVisibles,
} from "@/lib/sujets";

// LA PAGE SUJETS (M39) — ses règles pures : les trois cases, ce qu'elles
// comptent, et la case qu'une adresse ouvre.

describe("les trois cases de la page Sujets", () => {
  it("En cours, Terminés, Corbeille — dans cet ordre, avec ces mots", () => {
    expect(CASES_DE_SUJETS.map((c) => c.mot)).toEqual([
      "En cours",
      "Terminés",
      "Corbeille",
    ]);
  });

  it("chaque case compte ce que sa liste montre", () => {
    expect(
      compteursDesSujets({
        encours: ["a", "b", "c"],
        termines: ["d"],
        corbeille: [],
      }),
    ).toEqual({ encours: 3, termines: 1, corbeille: 0 });
  });

  it("une adresse peut ouvrir les terminés ou la corbeille ; sinon, ce qui est en cours", () => {
    expect(caseDemandee("valide")).toBe("termines");
    expect(caseDemandee("ferme")).toBe("corbeille");
    expect(caseDemandee(null)).toBe("encours");
    expect(caseDemandee("n'importe quoi")).toBe("encours");
  });
});

describe("les pastilles d'activité", () => {
  const comptoir = { id: "a1", name: "Le Comptoir", color: "teal" };
  const coaching = { id: "a2", name: "VM Coaching", color: "pink" };
  const sujets = [
    { id: "s1", activityId: "a1" },
    { id: "s2", activityId: "a2" },
    { id: "s3", activityId: "a1" },
    { id: "s4", activityId: null },
  ];

  it("se montrent à partir de deux activités : avec une seule, il n'y a rien à choisir", () => {
    expect(pastillesVisibles([])).toBe(false);
    expect(pastillesVisibles([comptoir])).toBe(false);
    expect(pastillesVisibles([comptoir, coaching])).toBe(true);
  });

  it("une activité choisie ne garde que ses sujets ; « Toutes » les garde tous", () => {
    expect(deLActivite(sujets, "a1").map((s) => s.id)).toEqual(["s1", "s3"]);
    expect(deLActivite(sujets, null)).toHaveLength(4);
  });

  it("les trois compteurs suivent l'activité", () => {
    const de = (a: string | null) =>
      compteursDesSujets({
        encours: deLActivite(sujets, a),
        termines: deLActivite([{ id: "t1", activityId: "a2" }], a),
        corbeille: [],
      });
    expect(de(null)).toEqual({ encours: 4, termines: 1, corbeille: 0 });
    expect(de("a1")).toEqual({ encours: 2, termines: 0, corbeille: 0 });
    expect(de("a2")).toEqual({ encours: 1, termines: 1, corbeille: 0 });
  });

  it("l'adresse nomme l'activité regardée ; une activité inconnue, ou une seule activité, c'est « Toutes »", () => {
    const deux = [comptoir, coaching];
    expect(activiteRegardee("a2", deux)).toBe("a2");
    expect(activiteRegardee("disparue", deux)).toBeNull();
    expect(activiteRegardee(null, deux)).toBeNull();
    expect(activiteRegardee("a1", [comptoir])).toBeNull();
  });

  it("l'adresse garde ce qu'on regarde, et rien pour ce qui est par défaut", () => {
    expect(adresseDesSujets({ ouverte: "encours", activite: null })).toBe(
      "/fil",
    );
    expect(adresseDesSujets({ ouverte: "termines", activite: "a2" })).toBe(
      "/fil?activite=a2&statut=valide",
    );
    expect(adresseDesSujets({ ouverte: "corbeille", activite: null })).toBe(
      "/fil?statut=ferme",
    );
  });
});
