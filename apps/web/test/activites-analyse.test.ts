import type {
  InstantaneOrganisation,
  MatiereDeLaCarte,
  ReleveDuRangement,
} from "@relvo/db";
import { describe, expect, it } from "vitest";
import {
  ENSEIGNES_RELEVEES,
  dossierDAnalyse,
} from "../scripts/activites/analyse";

// LE DOSSIER D'ANALYSE D'UN COMPTE (M37.9) — ce qui se lit de son organisation
// pour proposer la carte de ses activités. Il doit dire l'arbre, ce que le
// dirigeant a écrit, où vont les sujets de chaque boîte ; les titres des
// sujets n'y entrent que sur demande. Il met en tête ce qui nomme des
// entreprises : la carte se construit par jugement, pas par la règle.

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
  sujets: { total: 4, carte: 0, dossier: 3, boite: 0, contact: 0, defaut: 1 },
  taches: { total: 0, carte: 0, dossier: 0, boite: 0, contact: 0, defaut: 0 },
  contacts: { total: 1, sansActivite: 0 },
  dossiers: { gardes: 1, crees: 0, remontes: 0 },
  horsDuCompte: { sujets: 0, taches: 0 },
  instructionsPartout: 1,
  perdu: {
    fichiersDeGeneral: 0,
    descriptions: 1,
    questions: 0,
  },
};

const matiere: MatiereDeLaCarte = {
  sujets: [
    {
      id: "s1",
      titre: "Commande de bar",
      etat: "open",
      creeLe: new Date(3),
      avec: ["Metro", "sysco.test"],
    },
    {
      id: "s4",
      titre: "Séance d'essai",
      etat: "open",
      creeLe: new Date(2),
      avec: ["Metro"],
    },
  ],
  taches: [
    {
      id: "t1",
      titre: "Rappeler le notaire",
      etat: "open",
      boite: null,
      avec: [],
    },
    {
      id: "t2",
      titre: "Signer le devis",
      etat: "done",
      boite: "b1",
      avec: ["sysco.test"],
    },
  ],
};

const base = {
  email: "demo@exemple.test",
  secteurs: ["food"],
  instantane,
  releve,
  domaineQuiNomme: (adresse: string | null) =>
    adresse?.endsWith("@gmail.com") ? null : (adresse?.split("@")[1] ?? null),
};

describe("dossierDAnalyse", () => {
  const texte = dossierDAnalyse({ ...base, matiere: null });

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
    // La règle n'est donnée qu'à la fin, pour mémoire : elle n'est pas une carte.
    expect(texte).toContain("## Pour mémoire — ce que la règle ferait seule");
    expect(texte).toContain("4 — 3 par leur dossier");
    expect(texte.indexOf("## Pour mémoire")).toBeGreaterThan(
      texte.indexOf("## Les boîtes"),
    );
  });

  it("met en tête ce qui nomme des entreprises : le domaine des boîtes, puis ceux qui écrivent", () => {
    expect(texte.indexOf("## Ce qui nomme des entreprises")).toBeLessThan(
      texte.indexOf("## L'arbre des dossiers"),
    );
    expect(texte).toContain("- contact@comptoir.test (email) → comptoir.test");
    // Une adresse de tout le monde ne nomme rien ; une messagerie non plus.
    const perso = dossierDAnalyse({
      ...base,
      matiere: null,
      instantane: {
        ...instantane,
        boites: [
          { ...instantane.boites[0]!, identifiant: "mams@gmail.com" },
          {
            ...instantane.boites[0]!,
            id: "b2",
            identifiant: "+33600000000",
            type: "whatsapp",
          },
        ],
      },
    });
    expect(perso).toContain("- mams@gmail.com (email)\n");
    expect(perso).toContain("- +33600000000 (whatsapp)\n");

    const avec = dossierDAnalyse({ ...base, matiere });
    expect(avec).toContain("Ceux qui écrivent, par nombre de sujets :");
    expect(avec).toContain("Metro 2 · sysco.test 1");
  });

  it("sans les titres, aucun sujet n'est nommé ; avec, chacun l'est — sa boîte, qui y écrit, et de quoi le désigner", () => {
    expect(texte).not.toContain("De quoi parlent les sujets");
    expect(texte).not.toContain("Commande de bar");
    expect(texte).not.toContain("Ceux qui écrivent");
    expect(texte).not.toContain("Les tâches sans sujet");

    const avec = dossierDAnalyse({ ...base, matiere });
    expect(avec).toContain("### Comptoir › Fournisseurs (1)");
    expect(avec).toContain(
      "- [en cours] Commande de bar — contact@comptoir.test — avec : Metro, sysco.test — #s1",
    );
    expect(avec).toContain("### Sans dossier (1)");
    expect(avec).toContain(
      "- [en cours] Séance d'essai — contact@comptoir.test — avec : Metro — #s4",
    );
  });

  it("dit les tâches sans sujet, celle écrite à la main comme celle venue d'une boîte", () => {
    const avec = dossierDAnalyse({ ...base, matiere });
    expect(avec).toContain("## Les tâches sans sujet (2)");
    expect(avec).toContain("- [en cours] Rappeler le notaire — #t1");
    expect(avec).toContain(
      "- [faite] Signer le devis — contact@comptoir.test — avec : sysco.test — #t2",
    );
  });

  it("nomme TOUS les sujets d'un dossier : une carte dit où va chacun", () => {
    const n = 60;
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
      matiere: {
        taches: [],
        sujets: Array.from({ length: n }, (_, k) => ({
          id: `n${k}`,
          titre: `Sujet ${k}`,
          etat: "open",
          creeLe: new Date(k),
          avec: [`enseigne-${String(k).padStart(2, "0")}`],
        })),
      },
    });
    expect(nombreux).toContain(
      "- [en cours] Sujet 0 — avec : enseigne-00 — #n0",
    );
    expect(nombreux).toContain(`- [en cours] Sujet ${n - 1} `);
    // Le relevé des enseignes, lui, se borne — et le dit.
    expect(nombreux).toContain(`… et ${n - ENSEIGNES_RELEVEES} autre(s)`);
  });
});
