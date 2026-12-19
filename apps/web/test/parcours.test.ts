import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EcranDeParcours, ParcoursSuivant } from "@/components/parcours/ecran";
import {
  adresseDuParcours,
  barreDAvancement,
  ecranDeDepart,
  enTeteDuParcours,
  type EtatDeParcours,
  type Parcours,
  PARCOURS,
  parcoursAOuvrir,
  parcoursDe,
  parcoursSuivant,
  retourSur,
} from "@/lib/parcours";

// LES PARCOURS (M46) : le moteur — où l'on reprend, ce que dit la barre, ce
// que Relvo ouvre de lui-même, ce qui suit — tenu sur un registre d'essai,
// puis le registre réel.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const ESSAI: readonly Parcours[] = [
  {
    cle: "premier",
    nom: "Le premier",
    icone: "decouvrir",
    ecrans: 6,
    taille: "6 écrans",
  },
  {
    cle: "second",
    nom: "Le second",
    icone: "activite",
    ecrans: 3,
    taille: "2 étapes",
  },
  {
    cle: "troisieme",
    nom: "Le troisième",
    icone: "boite",
    ecrans: 2,
    taille: "1 étape",
  },
  {
    cle: "nouveaute-de-mars",
    nom: "Ce qui change en mars",
    icone: "nouveaute",
    ecrans: 2,
    taille: "2 écrans",
    depuis: "2027-03-01",
  },
];

const etat = (
  cle: string,
  e: Partial<Omit<EtatDeParcours, "cle">> = {},
): EtatDeParcours => ({
  cle,
  etape: 0,
  proposeLe: null,
  faitLe: null,
  ...e,
});
const jour = (j: string) => new Date(`${j}T10:00:00Z`);

describe("le moteur d'un parcours (M46.1)", () => {
  it("un parcours quitté reprend où il en était", () => {
    const p = ESSAI[0];
    expect(ecranDeDepart(p, null)).toBe(0);
    expect(ecranDeDepart(p, etat("premier", { etape: 3 }))).toBe(3);
    expect(ecranDeDepart(p, etat("premier", { etape: 5 }))).toBe(5);
  });

  it("un écran qui n'existe plus ramène au premier", () => {
    const p = ESSAI[1];
    expect(ecranDeDepart(p, etat("second", { etape: 3 }))).toBe(0);
    expect(ecranDeDepart(p, etat("second", { etape: -1 }))).toBe(0);
    expect(ecranDeDepart(p, etat("second", { etape: 1.5 }))).toBe(0);
  });

  it("la barre a un trait par écran, pleins jusqu'à celui qu'on regarde", () => {
    expect(barreDAvancement(6, 0)).toEqual({
      pleins: [true, false, false, false, false, false],
      dire: "Étape 1 sur 6",
    });
    expect(barreDAvancement(3, 2).pleins).toEqual([true, true, true]);
    expect(barreDAvancement(3, 9).dire).toBe("Étape 3 sur 3");
  });

  it("son adresse garde où ramène la croix, et rien qui vienne d'ailleurs", () => {
    expect(adresseDuParcours("premier")).toBe("/parcours/premier");
    expect(adresseDuParcours("premier", "/activites/abc?onglet=dossiers")).toBe(
      "/parcours/premier?retour=%2Factivites%2Fabc%3Fonglet%3Ddossiers",
    );
    expect(retourSur("/parametres")).toBe("/parametres");
    expect(retourSur("/parcours")).toBe("/parcours");
    expect(retourSur(undefined)).toBe("/");
    expect(retourSur("https://ailleurs.example")).toBe("/");
    expect(retourSur("//ailleurs.example")).toBe("/");
    expect(retourSur("/\\ailleurs.example")).toBe("/");
    // Un parcours ne ramène pas à un parcours : on tournerait en rond.
    expect(retourSur("/parcours/second")).toBe("/");
  });

  it("son nom se lit en tête de chaque écran", () => {
    expect(enTeteDuParcours(ESSAI[0])).toBe("Parcours · Le premier");
  });
});

describe("ce que Relvo ouvre de lui-même", () => {
  const ancien = { creeLe: jour("2026-11-02") };
  const nouveau = { creeLe: jour("2027-04-10") };

  it("à la première connexion, le premier parcours de la chaîne", () => {
    expect(parcoursAOuvrir(nouveau, [], ESSAI)?.cle).toBe("premier");
  });

  it("une seule fois : proposé ou fait, il ne s'impose plus", () => {
    expect(
      parcoursAOuvrir(
        nouveau,
        [etat("premier", { proposeLe: jour("2027-04-10") })],
        ESSAI,
      ),
    ).toBeNull();
    expect(
      parcoursAOuvrir(
        nouveau,
        [etat("premier", { faitLe: jour("2027-04-10") })],
        ESSAI,
      ),
    ).toBeNull();
  });

  it("les autres parcours de la chaîne ne s'ouvrent jamais seuls", () => {
    const etats = [etat("premier", { faitLe: jour("2026-11-02") })];
    expect(parcoursAOuvrir(nouveau, etats, ESSAI.slice(0, 3))).toBeNull();
  });

  it("une mise à jour s'ouvre une fois à un compte qui existait avant elle", () => {
    const etats = [etat("premier", { faitLe: jour("2026-11-02") })];
    expect(parcoursAOuvrir(ancien, etats, ESSAI)?.cle).toBe(
      "nouveaute-de-mars",
    );
    expect(
      parcoursAOuvrir(
        ancien,
        [
          ...etats,
          etat("nouveaute-de-mars", { proposeLe: jour("2027-03-02") }),
        ],
        ESSAI,
      ),
    ).toBeNull();
  });

  it("un compte né après une mise à jour ne la voit pas", () => {
    const etats = [etat("premier", { proposeLe: jour("2027-04-10") })];
    expect(parcoursAOuvrir(nouveau, etats, ESSAI)).toBeNull();
  });

  it("la première connexion passe avant toute mise à jour", () => {
    expect(parcoursAOuvrir(ancien, [], ESSAI)?.cle).toBe("premier");
  });
});

describe("le dernier écran propose le suivant", () => {
  it("le premier parcours de la chaîne, après celui-ci, qui n'est pas fait", () => {
    expect(parcoursSuivant("premier", [], ESSAI)?.cle).toBe("second");
    expect(
      parcoursSuivant(
        "premier",
        [etat("second", { faitLe: jour("2027-01-01") })],
        ESSAI,
      )?.cle,
    ).toBe("troisieme");
  });

  it("ce que les faits du compte disent déjà fait ne se propose pas", () => {
    expect(parcoursSuivant("premier", [], ESSAI, ["second"])?.cle).toBe(
      "troisieme",
    );
  });

  it("rien quand tout est joué, et jamais une mise à jour", () => {
    expect(parcoursSuivant("troisieme", [], ESSAI)).toBeNull();
    expect(parcoursSuivant("second", [], ESSAI, ["troisieme"])).toBeNull();
  });

  it("après une mise à jour, la chaîne reprend où le compte en est", () => {
    expect(
      parcoursSuivant(
        "nouveaute-de-mars",
        [etat("premier", { faitLe: jour("2026-11-02") })],
        ESSAI,
      )?.cle,
    ).toBe("second");
  });
});

describe("l'écran d'un parcours", () => {
  const rendre = (props: Record<string, unknown>) =>
    renderToStaticMarkup(
      createElement(EcranDeParcours, {
        parcours: ESSAI[0],
        courant: 0,
        onQuitter: () => undefined,
        titre: "Bonjour Nora.",
        action: { mot: "Continuer", onClick: () => undefined },
        ...props,
      } as Parameters<typeof EcranDeParcours>[0]),
    );

  it("nomme le parcours, dit où l'on en est, et porte une action", () => {
    const html = rendre({ texte: "Je suis Relvo." });
    expect(html).toContain("Parcours · Le premier");
    expect(html).toContain('aria-label="Étape 1 sur 6"');
    expect(html).toContain("Bonjour Nora.");
    expect(html).toContain("Je suis Relvo.");
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).toContain("Continuer");
  });

  it("le premier écran se quitte, les suivants reculent", () => {
    expect(rendre({})).toContain('aria-label="Quitter le parcours"');
    const suivant = rendre({ courant: 2, onRetour: () => undefined });
    expect(suivant).toContain('aria-label="Écran précédent"');
    expect(suivant).not.toContain('aria-label="Quitter le parcours"');
    expect(suivant).toContain('aria-label="Étape 3 sur 6"');
  });

  it("un second geste n'engage rien : un lien sous l'action", () => {
    const html = rendre({
      second: { mot: "Plus tard", onClick: () => undefined },
    });
    expect(html).toContain("Plus tard");
    expect(html.match(/<button/g)).toHaveLength(3);
  });

  it("le dernier écran nomme le parcours suivant et dit sa taille", () => {
    const html = renderToStaticMarkup(
      createElement(ParcoursSuivant, { parcours: ESSAI[1] }),
    );
    expect(html).toContain('aria-label="Parcours suivant"');
    expect(html).toContain("Ensuite");
    expect(html).toContain("Le second");
    expect(html).toContain("2 étapes");
  });
});

describe("le registre des parcours", () => {
  it("chaque parcours a une clé d'adresse, unique, et ses écrans", () => {
    const cles = PARCOURS.map((p) => p.cle);
    expect(new Set(cles).size).toBe(cles.length);
    for (const p of PARCOURS) {
      expect(p.cle, p.cle).toMatch(/^[a-z][a-z0-9-]{1,39}$/);
      expect(p.ecrans, p.cle).toBeGreaterThan(0);
      expect(parcoursDe(p.cle)).toBe(p);
    }
    expect(parcoursDe("inconnu")).toBeNull();
  });

  it("chaque parcours du registre a ses écrans dans la table de la route", () => {
    const table = lire("src/app/(shell)/parcours/[cle]/ecrans.tsx");
    for (const p of PARCOURS) {
      expect(table, p.cle).toMatch(new RegExp(`\\b["']?${p.cle}["']?\\s*:`));
    }
  });

  it("un parcours vit hors du groupe (app) : il n'a pas de dock", () => {
    const page = lire("src/app/(shell)/parcours/[cle]/page.tsx");
    expect(page).toContain("MobileFrame");
    expect(page).not.toContain("AppDock");
  });

  it("sortir d'un parcours est une navigation complète, jamais une redirection d'action", () => {
    expect(lire("src/server/actions/parcours.ts")).not.toMatch(
      /from "next\/navigation"/,
    );
    expect(lire("src/hooks/use-parcours.ts")).toContain(
      "window.location.assign",
    );
  });
});
