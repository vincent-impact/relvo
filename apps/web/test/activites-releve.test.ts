import type { ReleveDuRangement } from "@relvo/db";
import { describe, expect, it } from "vitest";
import {
  compteDemande,
  lignesDuReleve,
  lireAjustements,
} from "../scripts/activites/releve";

// LE RELEVÉ D'UN RANGEMENT, tel que la simulation l'imprime (M37.3) : c'est
// sur ces lignes que le dirigeant décide des ajustements d'un compte. Ce qui
// demande son regard — une boîte partagée, une boîte sans activité, ce qui se
// range par défaut — doit s'y lire sans calcul.

const releve: ReleveDuRangement = {
  activites: [
    {
      nom: "Le Comptoir des Arènes",
      couleur: "ochre",
      origine: "dossier principal",
      dossiers: ["Fournisseurs", "RH"],
      sujets: 21,
      enCours: 12,
      instructions: 3,
      boites: ["contact@comptoir.test"],
      contacts: 8,
    },
    {
      nom: "Coaching",
      couleur: "slate",
      origine: "ajustement",
      dossiers: [],
      sujets: 2,
      enCours: 1,
      instructions: 0,
      boites: ["contact@comptoir.test"],
      contacts: 1,
    },
  ],
  boites: [
    {
      identifiant: "contact@comptoir.test",
      preuve: "sujets",
      partagee: true,
      sansActivite: false,
      parts: [
        { activite: "Le Comptoir des Arènes", sujets: 19 },
        { activite: "Coaching", sujets: 1 },
      ],
    },
    {
      identifiant: "+33600000000",
      preuve: "aucune",
      partagee: false,
      sansActivite: true,
      parts: [],
    },
  ],
  sujets: { total: 23, dossier: 20, boite: 0, contact: 1, defaut: 2 },
  taches: { total: 3, dossier: 0, boite: 1, contact: 0, defaut: 2 },
  contacts: { total: 9, sansActivite: 1 },
  dossiers: { gardes: 2, remontes: 1 },
  instructionsPartout: 4,
  perdu: {
    fichiersDeGeneral: 1,
    descriptions: 2,
    questions: 0,
  },
};

describe("lignesDuReleve", () => {
  const texte = lignesDuReleve(releve).join("\n");

  it("nomme chaque activité, sa couleur en clair et d'où elle naît", () => {
    expect(texte).toContain(
      "1. Le Comptoir des Arènes (ocre, dossier principal) — 21 sujet(s) dont 12 en cours, 3 instruction(s), 8 contact(s)",
    );
    expect(texte).toContain("dossiers : Fournisseurs, RH");
    expect(texte).toContain("2. Coaching (ardoise, ajustement)");
  });

  it("donne les parts d'une boîte partagée : de quoi décider de la rassembler", () => {
    expect(texte).toContain(
      "contact@comptoir.test — d'après ses sujets — sujets rangés : Le Comptoir des Arènes 19 (95 %) · Coaching 1 (5 %) → PARTAGÉE",
    );
  });

  it("signale la boîte sans activité, ce qui se range par défaut et ce qui ne passe pas", () => {
    expect(texte).toContain(
      "+33600000000 — rien ne le dit → AUCUNE ACTIVITÉ, à relier après le passage",
    );
    expect(texte).toContain(
      "Sujets : 23 — 20 par leur dossier, 0 par leur boîte, 1 par leur contact, 2 PAR DÉFAUT",
    );
    expect(texte).toContain(
      "Tâches sans sujet : 3 — 1 par leur boîte, 0 par leur contact, 2 PAR DÉFAUT",
    );
    expect(texte).toContain(
      "Ce qui vaut partout : 4 instruction(s) de « Général », gardée(s) hors de tout dossier",
    );
    expect(texte).toContain(
      "Ce qui ne passe pas : 1 fichier(s) de « Général », 2 description(s) de dossier, 0 question(s) de Relvo",
    );
  });
});

describe("les arguments des commandes", () => {
  it("le compte est le premier argument qui n'est ni une option ni sa valeur", () => {
    expect(
      compteDemande(["--ajustements", "a.json", "Demo@Exemple.test"]),
    ).toBe("demo@exemple.test");
    expect(compteDemande(["demo@exemple.test", "--production"])).toBe(
      "demo@exemple.test",
    );
    expect(compteDemande(["--production"])).toBeNull();
  });

  it("sans fichier d'ajustements, aucun ajustement ; un fichier illisible est refusé", () => {
    expect(lireAjustements(["demo@exemple.test"])).toEqual({});
    expect(() => lireAjustements(["--ajustements"])).toThrow(/attend/);
    expect(() =>
      lireAjustements(["--ajustements", "/nulle/part/ajustements.json"]),
    ).toThrow(/ne se lit pas/);
  });
});
