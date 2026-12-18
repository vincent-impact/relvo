import { describe, expect, it } from "vitest";
import {
  ACTIVITE_PAR_DEFAUT,
  COULEURS_ACTIVITE,
  COULEURS_PROCHES,
  couleurLaPlusProche,
  rangerLeCompte,
  releveDuRangement,
  type InstantaneOrganisation,
} from "../src/index";

// LA RÈGLE DE RANGEMENT D'UN COMPTE (M37.2, M37.4), pure : de l'arbre des
// dossiers aux activités. Tenue sur les arbres que le dirigeant a décrits —
// un dossier par magasin avec ses sous-dossiers, sept boîtes pour sept
// entreprises, un seul dossier, aucun dossier — et sur ses ajustements.

/** Un instantané écrit à la main : chaque test n'y met que ce qu'il éprouve. */
function instantane(
  plus: Partial<Omit<InstantaneOrganisation, "version" | "dossiers">> & {
    /** « nom » sous Général, ou « Père › Fils › … » ; l'identifiant est le chemin. */
    dossiers?: (string | { chemin: string; couleur?: string })[];
  } = {},
): InstantaneOrganisation {
  const dossiers: InstantaneOrganisation["dossiers"] = [
    {
      id: "general",
      nom: "Général",
      slug: "general",
      pere: null,
      parDefaut: true,
      actif: true,
      couleur: null,
      icone: null,
      description: null,
      questions: 0,
    },
  ];
  for (const d of plus.dossiers ?? []) {
    const chemin = typeof d === "string" ? d : d.chemin;
    const segments = chemin.split(" › ");
    const nom = segments[segments.length - 1]!;
    dossiers.push({
      id: chemin,
      nom,
      slug: nom.toLowerCase(),
      pere: segments.length > 1 ? segments.slice(0, -1).join(" › ") : "general",
      parDefaut: false,
      actif: true,
      couleur: typeof d === "string" ? null : (d.couleur ?? null),
      icone: null,
      description: null,
      questions: 0,
    });
  }
  return {
    version: 1,
    dossiers,
    connaissances: plus.connaissances ?? [],
    boites: plus.boites ?? [],
    sujets: plus.sujets ?? [],
    taches: plus.taches ?? [],
    contacts: plus.contacts ?? [],
  };
}

const sujet = (
  id: string,
  dossier: string | null,
  boite: string | null = null,
  contacts: string[] = [],
) => ({ id, dossier, boite, contacts, etat: "open" });
const boite = (id: string, dossiers: string[] = []) => ({
  id,
  identifiant: `${id}@exemple.test`,
  nom: id,
  type: "email",
  active: true,
  dossiers,
});
const note = (id: string, dossier: string) => ({
  id,
  dossier,
  genre: "note" as const,
  nom: id,
  contenu: "…",
  etat: "read",
});

describe("un dossier par magasin, avec ses sous-dossiers", () => {
  const i = instantane({
    dossiers: [
      { chemin: "Épinay", couleur: "red" },
      "Épinay › RH",
      "Épinay › Compta",
      "Épinay › RH › Recrutement",
      { chemin: "Saint-Denis", couleur: "blue" },
      "Saint-Denis › RH",
    ],
    connaissances: [
      note("k-general", "general"),
      note("k-epinay", "Épinay"),
      note("k-rh", "Épinay › RH"),
      note("k-recrutement", "Épinay › RH › Recrutement"),
    ],
    boites: [boite("epinay"), boite("saint-denis")],
    sujets: [
      sujet("s1", "Épinay", "epinay"),
      sujet("s2", "Épinay › RH", "epinay"),
      sujet("s3", "Épinay › RH › Recrutement", "epinay"),
      sujet("s4", "Saint-Denis › RH", "saint-denis"),
      sujet("s5", null, "saint-denis"),
    ],
  });
  const plan = rangerLeCompte(i);

  it("chaque dossier principal devient une activité, à la couleur la plus proche — la plus chargée d'abord", () => {
    expect(plan.activites).toEqual([
      { cle: "Épinay", nom: "Épinay", couleur: "pink", origine: "Épinay" },
      {
        cle: "Saint-Denis",
        nom: "Saint-Denis",
        couleur: "blue",
        origine: "Saint-Denis",
      },
    ]);
  });

  it("les sous-dossiers deviennent ses dossiers ; ce qui est plus profond y remonte", () => {
    expect(plan.dossiers).toEqual([
      {
        id: "Épinay › Compta",
        activite: "Épinay",
        nom: "Compta",
        absorbes: [],
      },
      {
        id: "Épinay › RH",
        activite: "Épinay",
        nom: "RH",
        absorbes: ["Épinay › RH › Recrutement"],
      },
      {
        id: "Saint-Denis › RH",
        activite: "Saint-Denis",
        nom: "RH",
        absorbes: [],
      },
    ]);
    // Le plus profond d'abord, « Général » en dernier.
    expect(plan.supprimes).toEqual([
      "Épinay › RH › Recrutement",
      "Épinay",
      "Saint-Denis",
      "general",
    ]);
  });

  it("un sujet garde sa place : sans dossier dans l'activité, dans son dossier, ou remonté", () => {
    expect(plan.sujets).toEqual([
      { id: "s1", activite: "Épinay", dossier: null, preuve: "dossier" },
      {
        id: "s2",
        activite: "Épinay",
        dossier: "Épinay › RH",
        preuve: "dossier",
      },
      {
        id: "s3",
        activite: "Épinay",
        dossier: "Épinay › RH",
        preuve: "dossier",
      },
      {
        id: "s4",
        activite: "Saint-Denis",
        dossier: "Saint-Denis › RH",
        preuve: "dossier",
      },
      // Sans dossier : l'activité de sa boîte.
      { id: "s5", activite: "Saint-Denis", dossier: null, preuve: "boite" },
    ]);
  });

  it("les instructions de tout niveau rejoignent l'activité ; celles de « Général » restent, et valent partout", () => {
    expect(plan.connaissances).toEqual([
      { id: "k-epinay", activite: "Épinay" },
      { id: "k-rh", activite: "Épinay" },
      { id: "k-recrutement", activite: "Épinay" },
    ]);
    expect(plan.instructionsPartout).toEqual(["k-general"]);
    expect(plan.connaissancesPerdues).toEqual([]);
  });

  it("une boîte sert l'activité de ses sujets", () => {
    expect(plan.boites.map((b) => [b.id, b.activites, b.preuve])).toEqual([
      ["epinay", ["Épinay"], "sujets"],
      ["saint-denis", ["Saint-Denis"], "sujets"],
    ]);
  });

  it("le même instantané donne le même plan", () => {
    expect(rangerLeCompte(i)).toEqual(plan);
  });
});

describe("sept boîtes pour sept entreprises, un dossier chacune", () => {
  const noms = [
    "Alpha",
    "Bravo",
    "Charlie",
    "Delta",
    "Echo",
    "Foxtrot",
    "Golf",
  ];
  const i = instantane({
    dossiers: noms.map((n) => ({ chemin: n, couleur: "red" })),
    boites: noms.map((n) => boite(n.toLowerCase())),
    sujets: noms.flatMap((n, k) =>
      Array.from({ length: 7 - k }, (_, j) =>
        sujet(`${n}-${j}`, n, n.toLowerCase()),
      ),
    ),
  });
  const plan = rangerLeCompte(i);

  it("sept activités, chacune avec sa boîte, aucune partagée", () => {
    expect(plan.activites.map((a) => a.nom)).toEqual(noms);
    expect(plan.dossiers).toEqual([]);
    expect(plan.boites.every((b) => b.activites.length === 1)).toBe(true);
  });

  it("la même couleur de départ ne donne pas sept fois la même : la plus proche encore libre", () => {
    const couleurs = plan.activites.map((a) => a.couleur);
    expect(couleurs[0]).toBe("pink");
    expect(new Set(couleurs).size).toBe(7);
    expect(couleurs).toEqual(COULEURS_PROCHES.red!.slice(0, 7));
  });
});

describe("un seul dossier, aucun dossier", () => {
  it("un seul dossier principal : une activité, et tout y va — la boîte sans sujet rangé aussi", () => {
    const plan = rangerLeCompte(
      instantane({
        dossiers: ["Tasty Crousty"],
        boites: [boite("contact")],
        sujets: [sujet("s1", null, "contact"), sujet("s2", null, null)],
        taches: [{ id: "t1", boite: "contact", contact: null }],
      }),
    );
    expect(plan.activites.map((a) => a.nom)).toEqual(["Tasty Crousty"]);
    expect(plan.boites[0]).toMatchObject({
      activites: ["Tasty Crousty"],
      preuve: "seule",
    });
    expect(plan.sujets.map((s) => [s.activite, s.preuve])).toEqual([
      ["Tasty Crousty", "boite"],
      // Aucune boîte connue : par défaut, et le plan le dit.
      ["Tasty Crousty", "defaut"],
    ]);
    expect(plan.taches).toEqual([
      { id: "t1", activite: "Tasty Crousty", preuve: "boite" },
    ]);
  });

  it("aucun dossier : une activité naît quand même, à nommer", () => {
    const i = instantane({
      boites: [boite("contact")],
      sujets: [sujet("s1", null, "contact")],
    });

    expect(rangerLeCompte(i).activites).toEqual([
      {
        cle: "defaut",
        nom: ACTIVITE_PAR_DEFAUT,
        couleur: "slate",
        origine: null,
      },
    ]);
    const nommee = rangerLeCompte(i, { activiteParDefaut: "Tasty Crousty" });
    expect(nommee.activites[0]?.nom).toBe("Tasty Crousty");
    expect(nommee.sujets[0]).toMatchObject({
      activite: "defaut",
      preuve: "boite",
    });
    expect(nommee.supprimes).toEqual(["general"]);
  });
});

describe("les boîtes et ce qui n'a pas de dossier", () => {
  const i = instantane({
    dossiers: ["Restaurant", "Coaching", "Restaurant › Fournisseurs"],
    boites: [boite("commune"), boite("neuve", ["Coaching"]), boite("vide")],
    sujets: [
      ...Array.from({ length: 19 }, (_, k) =>
        sujet(`r${k}`, "Restaurant", "commune"),
      ),
      sujet("c1", "Coaching", "commune"),
      sujet("sans-1", null, "commune", ["karim"]),
      sujet("sans-2", null, "commune", ["inconnu"]),
      sujet("sans-3", null, "vide"),
    ],
    contacts: [
      { id: "karim", dossier: "Coaching", boites: ["commune"] },
      { id: "lea", dossier: null, boites: ["neuve"] },
      { id: "inconnu", dossier: null, boites: ["commune"] },
    ],
  });
  const plan = rangerLeCompte(i);
  const boiteDe = (id: string) => plan.boites.find((b) => b.id === id)!;
  const sujetDe = (id: string) => plan.sujets.find((s) => s.id === id)!;

  it("des sujets dans deux dossiers principaux : la boîte est partagée, sans seuil — et ses parts se lisent", () => {
    expect(boiteDe("commune")).toEqual({
      id: "commune",
      activites: ["Restaurant", "Coaching"],
      preuve: "sujets",
      parts: [
        { activite: "Restaurant", sujets: 19 },
        { activite: "Coaching", sujets: 1 },
      ],
    });
  });

  it("une boîte sans sujet rangé sert les dossiers que le dirigeant lui avait donnés ; sinon aucune", () => {
    expect(boiteDe("neuve")).toMatchObject({
      activites: ["Coaching"],
      preuve: "dossiers",
    });
    expect(boiteDe("vide")).toMatchObject({ activites: [], preuve: "aucune" });
  });

  it("un contact prend l'activité de son dossier habituel, sinon celle de la boîte qui le dit seule", () => {
    expect(plan.contacts).toEqual([
      { id: "karim", activites: ["Coaching"] },
      { id: "lea", activites: ["Coaching"] },
      { id: "inconnu", activites: [] },
    ]);
  });

  it("sur une boîte partagée, le contact tranche ; sans lui, l'activité où la boîte a le plus de sujets, par défaut", () => {
    expect(sujetDe("sans-1")).toMatchObject({
      activite: "Coaching",
      preuve: "contact",
    });
    expect(sujetDe("sans-2")).toMatchObject({
      activite: "Restaurant",
      preuve: "defaut",
    });
    // Une boîte sans activité : la première du compte, par défaut.
    expect(sujetDe("sans-3")).toMatchObject({
      activite: "Restaurant",
      preuve: "defaut",
    });
  });

  it("le relevé dit ce qui s'est rangé par défaut, sans nommer ni sujet ni contact", () => {
    const releve = releveDuRangement(i, plan);
    expect(releve.sujets).toEqual({
      total: 23,
      dossier: 20,
      boite: 0,
      contact: 1,
      defaut: 2,
    });
    expect(releve.contacts).toEqual({ total: 3, sansActivite: 1 });
    expect(
      releve.boites.map((b) => [b.identifiant, b.partagee, b.sansActivite]),
    ).toEqual([
      ["commune@exemple.test", true, false],
      ["neuve@exemple.test", false, false],
      ["vide@exemple.test", false, true],
    ]);
    expect(releve.activites[0]).toMatchObject({
      nom: "Restaurant",
      origine: "dossier principal",
      dossiers: ["Fournisseurs"],
      sujets: 21,
      boites: ["commune@exemple.test"],
    });
    const texte = JSON.stringify(releve);
    expect(texte).not.toContain("karim");
    expect(texte).not.toContain("sans-1");
  });
});

describe("les ajustements du dirigeant", () => {
  const i = instantane({
    dossiers: [
      { chemin: "Fournisseurs", couleur: "amber" },
      "Fournisseurs › Sauces du Sud",
      "RH",
      "Personnel",
      "Coaching",
      "Coaching › Fournisseurs",
    ],
    connaissances: [note("k-sauces", "Fournisseurs › Sauces du Sud")],
    boites: [boite("commune")],
    sujets: [
      sujet("f1", "Fournisseurs", "commune"),
      sujet("f2", "Fournisseurs › Sauces du Sud", "commune"),
      sujet("rh1", "RH", "commune"),
      sujet("p1", "Personnel", "commune"),
      sujet("c1", "Coaching", "commune"),
    ],
  });

  it("des dossiers principaux qui ne sont pas des entreprises entrent dans une activité, qui naît de son nom", () => {
    const plan = rangerLeCompte(i, {
      fondre: { Fournisseurs: "Tasty Crousty", rh: "Tasty Crousty" },
    });

    expect(plan.activites.map((a) => [a.nom, a.origine, a.couleur])).toEqual([
      // La couleur de ce qui y entre, la plus proche.
      ["Tasty Crousty", null, "ochre"],
      ["Coaching", "Coaching", "slate"],
      ["Personnel", "Personnel", "cyan"],
    ]);
    const cle = plan.activites[0]!.cle;
    // Le dossier principal devient un dossier ; ses sous-dossiers y remontent.
    expect(plan.dossiers.filter((d) => d.activite === cle)).toEqual([
      {
        id: "Fournisseurs",
        activite: cle,
        nom: "Fournisseurs",
        absorbes: ["Fournisseurs › Sauces du Sud"],
      },
      { id: "RH", activite: cle, nom: "RH", absorbes: [] },
    ]);
    expect(plan.sujets.find((s) => s.id === "f2")).toEqual({
      id: "f2",
      activite: cle,
      dossier: "Fournisseurs",
      preuve: "dossier",
    });
    expect(plan.connaissances).toEqual([{ id: "k-sauces", activite: cle }]);
    expect(plan.supprimes).not.toContain("Fournisseurs");
  });

  it("un dossier principal entre dans l'activité d'un autre ; un dossier du même nom l'accueille", () => {
    const plan = rangerLeCompte(i, { fondre: { Fournisseurs: "Coaching" } });

    expect(plan.dossiers.filter((d) => d.activite === "Coaching")).toEqual([
      {
        id: "Coaching › Fournisseurs",
        activite: "Coaching",
        nom: "Fournisseurs",
        absorbes: ["Fournisseurs › Sauces du Sud", "Fournisseurs"],
      },
    ]);
    expect(plan.sujets.find((s) => s.id === "f1")).toMatchObject({
      activite: "Coaching",
      dossier: "Coaching › Fournisseurs",
    });
    expect(plan.supprimes).toContain("Fournisseurs");
  });

  it("une activité prend un autre nom, et se désigne encore par celui de son dossier", () => {
    const plan = rangerLeCompte(i, {
      noms: { Personnel: "Vie personnelle" },
      fondre: { RH: "Personnel" },
    });
    expect(plan.activites.find((a) => a.cle === "Personnel")?.nom).toBe(
      "Vie personnelle",
    );
    expect(plan.dossiers.find((d) => d.id === "RH")?.activite).toBe(
      "Personnel",
    );
  });

  it("une boîte ne sert que les activités dites, quoi que disent ses sujets", () => {
    const plan = rangerLeCompte(i, {
      boites: { "COMMUNE@exemple.test": ["Coaching"] },
    });
    expect(plan.boites[0]).toMatchObject({
      activites: ["Coaching"],
      preuve: "ajustement",
    });
    // Les parts restent lisibles : c'est d'elles que le dirigeant a jugé.
    expect(plan.boites[0]?.parts).toHaveLength(4);
  });

  it("un ajustement qui ne désigne rien est refusé : rien ne se devine", () => {
    expect(() =>
      rangerLeCompte(i, { fondre: { Inconnu: "Coaching" } }),
    ).toThrow(/aucun dossier principal ne s'appelle « Inconnu »/);
    expect(() =>
      rangerLeCompte(i, { boites: { "autre@exemple.test": ["Coaching"] } }),
    ).toThrow(/aucune boîte/);
    expect(() =>
      rangerLeCompte(i, { boites: { "commune@exemple.test": ["Inconnue"] } }),
    ).toThrow(/aucune activité « Inconnue »/);
    expect(() => rangerLeCompte(i, { noms: { RH: "Coaching" } })).toThrow(
      /Deux activités s'appelleraient « Coaching »/,
    );
    expect(() =>
      rangerLeCompte(i, { autre: true } as unknown as Record<string, never>),
    ).toThrow();
  });
});

describe("la couleur la plus proche", () => {
  it("chaque couleur de l'ancien arbre range toute la palette des activités", () => {
    for (const proches of Object.values(COULEURS_PROCHES)) {
      expect([...proches].sort()).toEqual([...COULEURS_ACTIVITE].sort());
    }
  });

  it("un dossier sans couleur prend celle que son nom montrait, sinon le neutre ; la palette épuisée se répète", () => {
    const libre = new Set<string>();
    expect(couleurLaPlusProche({ couleur: null, slug: "rh" }, libre)).toBe(
      "teal",
    );
    expect(couleurLaPlusProche({ couleur: null, slug: "autre" }, libre)).toBe(
      "slate",
    );
    expect(couleurLaPlusProche({ couleur: "inconnue", slug: "x" }, libre)).toBe(
      "slate",
    );
    expect(
      couleurLaPlusProche(
        { couleur: "red", slug: "x" },
        new Set(COULEURS_ACTIVITE),
      ),
    ).toBe("pink");
  });
});
