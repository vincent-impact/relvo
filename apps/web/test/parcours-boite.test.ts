import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ActivitesServies,
  CarteDEchec,
  CeQueRelvoFera,
} from "@/components/parcours/boite-ecrans";
import { ParcoursSuivant } from "@/components/parcours/ecran";
import { BOITE, PARCOURS, parcoursSuivant } from "@/lib/parcours";
import {
  activitesCochees,
  adresseDUneAutreBoite,
  BROUILLON_DE_BOITE_VIDE,
  type BrouillonDeBoite,
  CAPTURES_DE_GOOGLE,
  echecDeLaBoite,
  ECRANS_DE_LA_BOITE,
  lireLeBrouillonDeBoite,
  MOTS_DE_LA_BOITE as MOTS,
  rangDeLEcranDeBoite,
  relierLAdresse,
  repriseDeLaBoite,
  titreDeLaBoiteReliee,
  titreDeLaLecture,
} from "@/lib/parcours-boite";
import {
  MOTIFS_DE_RETOUR,
  estUnRetour,
  pageDeRetour,
} from "@/server/courrier/retour";

// « RELIER UNE BOÎTE E-MAIL » (M46.5, planches `B-Email-*`) : ce que le
// parcours décide sans écran — où l'on reprend après le détour chez Google, ce
// qu'on coche au retour, ce qu'on dit d'un échec —, puis ce qui le branche.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const PARTIR = rangDeLEcranDeBoite("cases");
const ACTIVITES = rangDeLEcranDeBoite("activites");
const LECTURE = rangDeLEcranDeBoite("lecture");
const EN_ROUTE: BrouillonDeBoite = {
  channelId: "canal-1",
  activite: "a1",
  retour: "/activites/a1",
  relais: false,
};
const reprise = (
  e: Partial<Parameters<typeof repriseDeLaBoite>[0]>,
): ReturnType<typeof repriseDeLaBoite> =>
  repriseDeLaBoite({
    etape: 0,
    brouillon: BROUILLON_DE_BOITE_VIDE,
    reliee: false,
    aDesActivites: true,
    deGoogle: false,
    pourUneAutre: false,
    ...e,
  });

describe("le parcours et sa place", () => {
  it("sept écrans, six étapes : le dernier regarde Relvo lire ; il suit « Créer une activité »", () => {
    expect(ECRANS_DE_LA_BOITE).toEqual([
      "presentation",
      "adresse",
      "avertissement",
      "continuer",
      "cases",
      "activites",
      "lecture",
    ]);
    expect(BOITE.ecrans).toBe(ECRANS_DE_LA_BOITE.length);
    expect(BOITE.taille).toBe("6 étapes");
    expect(PARCOURS.map((p) => p.cle).slice(0, 3)).toEqual([
      "decouvrir",
      "activite",
      "boite",
    ]);
    expect(parcoursSuivant("activite", [])?.cle).toBe("boite");
    // Une boîte déjà reliée : il ne s'impose pas dans la chaîne.
    expect(
      parcoursSuivant("activite", [], PARCOURS, [BOITE.cle])?.cle,
    ).not.toBe("boite");
    expect(lire("src/app/(shell)/parcours/[cle]/ecrans.tsx")).toMatch(
      /^\s+boite,$/m,
    );
  });

  it("les quatre écrans de Google sont de vraies captures, dans l'application, chacune dite pour qui ne la voit pas", () => {
    const captures = Object.values(CAPTURES_DE_GOOGLE);
    expect(captures).toHaveLength(4);
    for (const c of captures) {
      expect(existsSync(join(ROOT, "public", c.image)), c.image).toBe(true);
      expect(c.dit).toMatch(/^Capture de Google : .+ désignée?$/);
    }
    expect(new Set(captures.map((c) => c.image)).size).toBe(4);
    // Les deux pas où l'on se perd.
    expect(CAPTURES_DE_GOOGLE.avertissement.dit).toContain(
      "Accéder à Relvo (non sécurisée)",
    );
    expect(CAPTURES_DE_GOOGLE.cases.dit).toContain("Tout sélectionner");
    const html = renderToStaticMarkup(createElement(CeQueRelvoFera));
    expect(html.split("<li")).toHaveLength(4);
    expect(html).toContain("Rien ne part sans votre accord.");
  });
});

describe("une boîte qui n'est pas chez Google", () => {
  it("Relvo le dit avant qu'on parte, propose ce qui se relie d'autre, et ne tient pas la boîte pour reliée", () => {
    const { ailleurs } = MOTS;
    expect(ailleurs.lien).toBe("Ma boîte n’est pas chez Google");
    expect(ailleurs.titre).toBe("Je ne lis que les boîtes Google.");
    expect(ailleurs.texte).toContain("Gmail");
    expect(ailleurs.texte).toContain("pour l’instant");
    // Un écran à côté : il ne compte pas dans les rangs que le compte garde.
    expect(ECRANS_DE_LA_BOITE).not.toContain("ailleurs");

    const ecrans = lire("src/components/parcours/relier-une-boite.tsx");
    // Il s'ouvre de la présentation, par le second geste.
    expect(ecrans).toMatch(
      /second=\{\{\s+mot: MOTS\.ailleurs\.lien,\s+onClick: \(\) => setAilleurs\(true\),/,
    );
    const ecran = ecrans.slice(
      ecrans.indexOf("if (ailleurs) {"),
      ecrans.indexOf("switch (ecran) {"),
    );
    // Le parcours suivant se propose ; celui-ci n'est pas joué pour autant.
    expect(ecran).toContain("annonce={MOTS.ailleurs.enAttendant}");
    expect(ecran).toContain("adresseDuParcours(suivant.cle, retour)");
    expect(ecran).not.toContain("terminer");
    // « J'ai une boîte Google » reprend aux captures.
    expect(ecran).toContain("mot: MOTS.ailleurs.revenir");
    expect(ecran).toContain("p.suivant();");
  });
});

describe("le détour chez Google", () => {
  it("avant de partir, le compte garde la boîte, l'activité et la page de retour — et rien d'autre", () => {
    expect(lireLeBrouillonDeBoite(null)).toEqual(BROUILLON_DE_BOITE_VIDE);
    expect(lireLeBrouillonDeBoite("n'importe quoi")).toEqual(
      BROUILLON_DE_BOITE_VIDE,
    );
    expect(lireLeBrouillonDeBoite({ channelId: 12 })).toEqual(
      BROUILLON_DE_BOITE_VIDE,
    );
    expect(lireLeBrouillonDeBoite({ ...EN_ROUTE, jeton: "x" })).toEqual(
      EN_ROUTE,
    );
    const action = lire("src/server/actions/parcours.ts");
    expect(action).toMatch(
      /relierUneBoiteGmail\("parcours", input\.activite\)/,
    );
    expect(action).toMatch(/etape: rangDeLEcranDeBoite\("cases"\)/);
    // La page de retour ne vient jamais d'ailleurs que de l'application.
    expect(action).toMatch(/retourSur\(input\.retour\)/);
    // Pas de trace gardée : on ne part pas.
    expect(action).toMatch(/if \(!garde\.ok\) return garde;/);
    expect(action).not.toMatch(/from "next\/navigation"/);
  });

  it("Google ramène au parcours, qui dit le résultat", () => {
    expect(estUnRetour("parcours")).toBe(true);
    expect(pageDeRetour("parcours", { connected: true })).toBe(
      "/parcours/boite?connected=1",
    );
    expect(pageDeRetour("parcours", { erreur: "perimetres" })).toBe(
      "/parcours/boite?erreur=perimetres",
    );
    // Le retour honore ce qu'une activité avait noté, et ne ferme plus d'étape.
    const route = lire("src/app/api/gmail/retour/route.ts");
    expect(route).toMatch(/await honorerLesNotes\(db, etat\.channelId\)/);
    expect(route).not.toMatch(/resolveMailboxStep|ensureOnboardingQuestions/);
  });

  it("pas encore reliée : on reprend où l'on était, au plus tard sur l'écran qui part", () => {
    expect(reprise({}).ecran).toBe(0);
    expect(reprise({ etape: 2 }).ecran).toBe(2);
    expect(reprise({ etape: PARTIR, brouillon: EN_ROUTE })).toEqual({
      ecran: PARTIR,
      brouillon: EN_ROUTE,
    });
    // Revenu en arrière de chez Google, ou la boîte retirée depuis.
    expect(reprise({ etape: LECTURE, brouillon: EN_ROUTE }).ecran).toBe(PARTIR);
    expect(reprise({ etape: 99 }).ecran).toBe(PARTIR);
    expect(reprise({ etape: -3 }).ecran).toBe(0);
    // Une autre boîte demandée alors que rien n'est relié : le même passage.
    expect(
      reprise({ etape: 3, brouillon: EN_ROUTE, pourUneAutre: true }),
    ).toEqual({ ecran: 3, brouillon: EN_ROUTE });
  });

  it("reliée : ses activités, puis sa lecture — jamais en arrière", () => {
    const reliee = { brouillon: EN_ROUTE, reliee: true };
    expect(reprise({ ...reliee, etape: PARTIR, deGoogle: true }).ecran).toBe(
      ACTIVITES,
    );
    expect(reprise({ ...reliee, etape: 1 }).ecran).toBe(ACTIVITES);
    expect(reprise({ ...reliee, etape: ACTIVITES }).ecran).toBe(ACTIVITES);
    expect(reprise({ ...reliee, etape: LECTURE }).ecran).toBe(LECTURE);
    // Un compte sans activité n'a rien à cocher.
    expect(
      reprise({ ...reliee, etape: PARTIR, aDesActivites: false }).ecran,
    ).toBe(LECTURE);
  });

  it("une autre boîte ouvre un passage neuf — sauf en revenant de Google", () => {
    const reliee = { brouillon: EN_ROUTE, reliee: true, etape: LECTURE };
    expect(reprise({ ...reliee, pourUneAutre: true })).toEqual({
      ecran: 0,
      brouillon: BROUILLON_DE_BOITE_VIDE,
    });
    expect(reprise({ ...reliee, pourUneAutre: true, deGoogle: true })).toEqual({
      ecran: LECTURE,
      brouillon: EN_ROUTE,
    });
    // Les adresses qui en demandent une autre.
    const base = "/parcours/boite?retour=%2Factivites";
    expect(adresseDUneAutreBoite(base, { activite: "a1" })).toBe(
      `${base}&activite=a1`,
    );
    expect(
      adresseDUneAutreBoite("/parcours/boite", {
        activite: "a1",
        adresse: "contact@comptoir.fr",
      }),
    ).toBe("/parcours/boite?activite=a1&adresse=contact%40comptoir.fr");
    expect(adresseDUneAutreBoite("/parcours/boite", {})).toBe(
      "/parcours/boite?nouvelle=1",
    );
    const ecrans = lire("src/app/(shell)/parcours/[cle]/ecrans.tsx");
    for (const cle of ["activite", "adresse", "nouvelle"]) {
      expect(ecrans, cle).toContain(`query.${cle}`);
    }
  });
});

describe("au retour", () => {
  it("une seule case cochée, le plus souvent : ce qu'elle sert déjà, sinon d'où l'on vient, sinon la première", () => {
    const toutes = [{ id: "a1" }, { id: "a2" }, { id: "a3" }];
    expect(activitesCochees({ servies: ["a2"], voulue: "a1", toutes })).toEqual(
      ["a2"],
    );
    expect(
      activitesCochees({ servies: ["a2", "a3"], voulue: null, toutes }),
    ).toEqual(["a2", "a3"]);
    expect(activitesCochees({ servies: [], voulue: "a3", toutes })).toEqual([
      "a3",
    ]);
    expect(activitesCochees({ servies: [], voulue: null, toutes })).toEqual([
      "a1",
    ]);
    // Une activité supprimée entre-temps ne se coche pas.
    expect(
      activitesCochees({ servies: ["partie"], voulue: "partie", toutes }),
    ).toEqual(["a1"]);
    expect(activitesCochees({ servies: [], voulue: null, toutes: [] })).toEqual(
      [],
    );
  });

  it("ses activités sont des cases, à leur couleur ; la boîte qui lit se nomme en court", () => {
    expect(titreDeLaBoiteReliee("contact@exemple.fr")).toBe(
      "contact@exemple.fr est reliée.",
    );
    expect(titreDeLaLecture("contact@exemple.fr", true)).toBe(
      "Je lis contact@exemple.fr.",
    );
    expect(titreDeLaLecture("contact@exemple.fr", false)).toBe(
      "J’ai lu contact@exemple.fr.",
    );
    const html = renderToStaticMarkup(
      createElement(ActivitesServies, {
        activites: [
          { id: "a1", name: "Le Comptoir des Arènes", color: "teal" },
          { id: "a2", name: "VM Coaching", color: "pink" },
        ],
        cochees: new Set(["a1"]),
        onBascule: () => {},
      }),
    );
    expect(html.split('role="checkbox"')).toHaveLength(3);
    expect(html.split('aria-checked="true"')).toHaveLength(2);
    expect(html).toContain("var(--activite-sarcelle)");
    expect(html).toContain(MOTS.activites.note);
    const parcours = lire("src/components/parcours/relier-une-boite.tsx");
    // Le jeu part en entier, par le geste de la feuille d'une boîte.
    expect(parcours).toMatch(
      /servirLesActivitesAction\(boite\.id, \[\.\.\.cochees\]\)/,
    );
    // Une boîte qui ne sert rien ne se valide pas.
    expect(parcours).toMatch(/eteint: cochees\.size === 0/);
  });

  it("sans les deux autorisations : « Il manque une case » ; tout autre échec dit sa phrase", () => {
    const case_ = echecDeLaBoite("perimetres", MOTIFS_DE_RETOUR.perimetres);
    expect(case_.titre).toBe("Il manque une case.");
    expect(case_.message).toContain("Tout sélectionner");
    expect(echecDeLaBoite("refus", MOTIFS_DE_RETOUR.refus)).toEqual({
      titre: "Ce n’est pas fait.",
      message: MOTIFS_DE_RETOUR.refus,
    });
    const html = renderToStaticMarkup(
      createElement(CarteDEchec, { echec: case_ }),
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain(MOTS.echec.cadre);
    const parcours = lire("src/components/parcours/relier-une-boite.tsx");
    // L'échec tient la place de l'écran qui part : on réessaie, ou on revoit.
    expect(parcours).toMatch(/mot: MOTS\.echec\.reessayer/);
    expect(parcours).toMatch(
      /mot: MOTS\.echec\.revoir,\s+onClick: \(\) => revoir\(rangDeLEcranDeBoite\("adresse"\)\)/,
    );
    // Une boîte reliée ne montre plus d'échec.
    expect(lire("src/app/(shell)/parcours/[cle]/ecrans.tsx")).toMatch(
      /estUnMotifDeRetour\(erreur\) && !laBoite/,
    );
  });

  it("la lecture se regarde, les chiffres montent, et la croix termine", () => {
    const parcours = lire("src/components/parcours/relier-une-boite.tsx");
    expect(parcours).toMatch(/tourne \? <PollRefresh intervalMs=\{5_000\} \/>/);
    expect(parcours).toMatch(/onQuitter=\{\(\) => p\.terminer\(\)\}/);
    // La carte est celle de l'échange de lecture, les tâches celles de partout.
    const ecrans = lire("src/components/parcours/boite-lecture.tsx");
    expect(ecrans).toMatch(/<LectureVivante /);
    expect(ecrans).toMatch(/<TaskItem /);
    // Un canal préparé puis laissé en route n'est pas une boîte (PITFALLS #70).
    expect(lire("src/server/parcours-boite.ts")).toMatch(
      /isNeverConnected\(canal\)\) return null/,
    );
  });
});

describe("d'où il se lance", () => {
  it("après « Créer une activité », pour l'adresse qu'elle a notée — même si une autre boîte est déjà reliée", () => {
    expect(relierLAdresse("contact@comptoir-arenes.fr")).toBe(
      "Relier contact@comptoir-arenes.fr",
    );
    const html = renderToStaticMarkup(
      createElement(ParcoursSuivant, {
        parcours: BOITE,
        annonce: "La suite",
        nom: relierLAdresse("contact@comptoir-arenes.fr"),
      }),
    );
    expect(html).toContain("La suite");
    expect(html).toContain("Relier contact@comptoir-arenes.fr");
    expect(html).toContain("6 étapes");
    const activite = lire("src/components/parcours/creer-une-activite.tsx");
    expect(activite).toMatch(/const suite = aRelier \? BOITE : suivant;/);
    expect(activite).toMatch(/adresse: aRelier,/);
  });

  it("le script de prise en main ne demande plus la boîte", () => {
    const questions = lire("src/components/relvo-chat/questions-relvo.tsx");
    expect(questions).not.toMatch(/connecteBoite|connecterBoiteDepuisEchange/);
    expect(lire("src/server/actions/relvo.ts")).not.toMatch(
      /connecterBoiteDepuisEchangeAction/,
    );
    for (const page of [
      "src/app/(shell)/relvo/page.tsx",
      "src/app/(shell)/relvo/echanges/[cle]/page.tsx",
    ]) {
      expect(lire(page), page).toMatch(/ensureFolderProposalQuestions\(db\)/);
    }
  });
});
