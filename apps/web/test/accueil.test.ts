import { describe, expect, it } from "vitest";
import {
  compteursDesCases,
  motDesRestantes,
  renvoiVersAFaire,
  salutation,
} from "../src/lib/accueil";

// L'ACCUEIL EN TROIS CASES (M38.5) — chaque case compte ce que sa liste montre.

const ouverte = { status: "open" };
const faite = { status: "done" };

describe("les compteurs des trois cases", () => {
  it("viennent des trois listes que l'accueil montre", () => {
    expect(
      compteursDesCases({
        duJour: [ouverte, ouverte],
        aFaire: Array.from({ length: 12 }, () => ouverte),
        enRetard: [ouverte],
      }),
    ).toEqual({ aujourdhui: 2, afaire: 12, retard: 1 });
  });

  it("« Aujourd'hui » compte ce qui reste : une tâche cochée reste dans la liste, pas dans le compte", () => {
    expect(
      compteursDesCases({
        duJour: [ouverte, faite, faite],
        aFaire: [],
        enRetard: [],
      }),
    ).toEqual({ aujourdhui: 1, afaire: 0, retard: 0 });
  });
});

describe("les mots de l'accueil", () => {
  it("accorde ce qui reste", () => {
    expect(motDesRestantes(1)).toBe("1 restante");
    expect(motDesRestantes(8)).toBe("8 restantes");
  });

  it("salue selon l'heure", () => {
    expect(salutation(9)).toBe("Bonjour");
    expect(salutation(17)).toBe("Bonjour");
    expect(salutation(18)).toBe("Bonsoir");
  });

  it("sous une journée vide, renvoie vers « À faire » quand quelque chose y attend", () => {
    expect(renvoiVersAFaire(12)).toBe(
      "12 tâches vous attendent dans « À faire ».",
    );
    expect(renvoiVersAFaire(1)).toBe("1 tâche vous attend dans « À faire ».");
    expect(renvoiVersAFaire(0)).toBeNull();
  });
});
