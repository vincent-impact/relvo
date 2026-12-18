import { describe, expect, it } from "vitest";
import {
  CASES_DE_SUJETS,
  caseDemandee,
  compteursDesSujets,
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
