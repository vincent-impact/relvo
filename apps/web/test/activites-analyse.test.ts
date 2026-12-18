import type {
  InstantaneOrganisation,
  ReleveDuRangement,
  TitreDeSujet,
} from "@relvo/db";
import { describe, expect, it } from "vitest";
import {
  TITRES_PAR_DOSSIER,
  dossierDAnalyse,
} from "../scripts/activites/analyse";

// LE DOSSIER D'ANALYSE D'UN COMPTE (M37.9) — ce qui se lit de son organisation
// pour proposer la carte de ses activités. Il doit dire l'arbre, ce que le
// dirigeant a écrit, où vont les sujets de chaque boîte ; les titres des
// sujets n'y entrent que sur demande.

const dossier = (
  id: string,
  pere: string | null,
  plus: Partial<InstantaneOrganisation["dossiers"][number]> = {},
): InstantaneOrganisation["dossiers"][number] => ({
  id,
  nom: id,
  slug: id.toLowerCase(),
  pere,
  parDefaut: false,
  actif: true,
  couleur: null,
  icone: null,
  description: null,
  questions: 0,
  ...plus,
});

const instantane: InstantaneOrganisation = {
  version: 1,
  dossiers: [
    dossier("general", null, { nom: "Général", parDefaut: true }),
    dossier("Comptoir", "general", {
      couleur: "red",
      description: "Le restaurant des Arènes.",
    }),
    dossier("Fournisseurs", "Comptoir"),
    dossier("Coaching", "general"),
  ],
  connaissances: [
    {
      id: "k1",
      dossier: "general",
      genre: "note",
      nom: "Urgences",
      contenu: "Le froid\npresse toujours.",
      etat: "read",
    },
    {
      id: "k2",
      dossier: "Fournisseurs",
      genre: "note",
      nom: "Marée",
      contenu: "La marée se commande le mardi.",
      etat: "read",
    },
  ],
  boites: [
    {
      id: "b1",
      identifiant: "contact@comptoir.test",
      nom: "contact",
      type: "email",
      active: true,
      dossiers: ["Fournisseurs"],
    },
  ],
  sujets: [
    {
      id: "s1",
      dossier: "Fournisseurs",
      boite: "b1",
      contacts: [],
      etat: "open",
    },
    {
      id: "s2",
      dossier: "Comptoir",
      boite: "b1",
      contacts: [],
      etat: "closed",
    },
    { id: "s3", dossier: "Coaching", boite: "b1", contacts: [], etat: "open" },
    { id: "s4", dossier: null, boite: "b1", contacts: [], etat: "open" },
  ],
  taches: [],
  contacts: [{ id: "c1", dossier: "Fournisseurs", boites: ["b1"] }],
};

const releve: ReleveDuRangement = {
  activites: [],
  boites: [],
  sujets: { total: 4, dossier: 3, boite: 0, contact: 0, defaut: 1 },
  taches: { total: 0, dossier: 0, boite: 0, contact: 0, defaut: 0 },
  contacts: { total: 1, sansActivite: 0 },
  dossiers: { gardes: 1, remontes: 0 },
  instructionsPartout: 1,
  perdu: {
    fichiersDeGeneral: 0,
    descriptions: 1,
    questions: 0,
  },
};

const titres: TitreDeSujet[] = [
  { id: "s1", titre: "Commande de bar", etat: "open", creeLe: new Date(3) },
  { id: "s4", titre: "Séance d'essai", etat: "open", creeLe: new Date(2) },
];

const base = {
  email: "demo@exemple.test",
  secteurs: ["food"],
  instantane,
  releve,
};

describe("dossierDAnalyse", () => {
  const texte = dossierDAnalyse({ ...base, titres: null });

  it("dit l'arbre, ce que chaque dossier porte, et ce que le dirigeant en a écrit", () => {
    expect(texte).toContain("Secteurs déclarés : food");
    expect(texte).toContain(
      "- **Comptoir** (red) — 2 sujet(s) dont 1 en cours, 1 directement · 0 instruction(s), 0 fichier(s) · 0 contact(s) habituel(s)",
    );
    expect(texte).toContain("  description : Le restaurant des Arènes.");
    expect(texte).toContain(
      "  - **Fournisseurs** — 1 sujet(s) dont 1 en cours, 1 directement · 1 instruction(s), 0 fichier(s) · 1 contact(s) habituel(s)",
    );
    expect(texte).toContain("Sans dossier : 1 sujet(s) dont 1 en cours.");
    expect(texte).toContain("### Comptoir › Fournisseurs");
    expect(texte).toContain("- « Marée » : La marée se commande le mardi.");
    // Ce qui vaut partout est montré, et dit gardé ; un retour à la ligne ne casse pas la liste.
    expect(texte).toContain(
      "### Général — vaut partout, reste hors de tout dossier",
    );
    expect(texte.split("### Général").length - 1).toBe(1);
    expect(texte).toContain("- « Urgences » : Le froid presse toujours.");
  });

  it("dit où vont les sujets de chaque boîte, par dossier principal", () => {
    expect(texte).toContain(
      "- contact@comptoir.test (email) — 4 sujet(s) : Comptoir 2 · Coaching 1 · sans dossier 1 ; dossiers donnés : Comptoir › Fournisseurs",
    );
    expect(texte).toContain("## Ce que la règle ferait sans ajustement");
    expect(texte).toContain("4 — 3 par leur dossier");
  });

  it("sans les titres, aucun sujet n'est nommé ; avec, dossier par dossier", () => {
    expect(texte).not.toContain("De quoi parlent les sujets");
    expect(texte).not.toContain("Commande de bar");

    const avec = dossierDAnalyse({ ...base, titres });
    expect(avec).toContain("### Comptoir › Fournisseurs (1)");
    expect(avec).toContain(
      "- [en cours] Commande de bar — contact@comptoir.test",
    );
    expect(avec).toContain("### Sans dossier (1)");
    expect(avec).toContain(
      "- [en cours] Séance d'essai — contact@comptoir.test",
    );
  });

  it("borne les titres d'un dossier aux plus récents, et dit ce qu'il tait", () => {
    const n = TITRES_PAR_DOSSIER + 3;
    const nombreux = dossierDAnalyse({
      ...base,
      instantane: {
        ...instantane,
        sujets: Array.from({ length: n }, (_, k) => ({
          id: `n${k}`,
          dossier: "Coaching",
          boite: null,
          contacts: [],
          etat: "open",
        })),
      },
      titres: Array.from({ length: n }, (_, k) => ({
        id: `n${k}`,
        titre: `Sujet ${k}`,
        etat: "open",
        creeLe: new Date(k),
      })),
    });
    expect(nombreux).toContain(`- [en cours] Sujet ${n - 1}\n`);
    expect(nombreux).not.toContain("- [en cours] Sujet 0\n");
    expect(nombreux).toContain("- … et 3 autre(s), plus ancien(s).");
  });
});
