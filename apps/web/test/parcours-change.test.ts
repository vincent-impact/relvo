import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  ActivitesReprises,
  ArbreDUneActivite,
  Corrections,
  MiniatureDeLAccueil,
  MiniatureDuBilan,
  ReperesQuiOntBouge,
} from "@/components/parcours/change-ecrans";
import { barresDeLElan, BILAN } from "@/lib/bilan";
import { ENTREES_PARAMETRES } from "@/lib/parametres";
import {
  AU_PASSAGE,
  CE_QUI_CHANGE,
  concerne,
  type EtatDeParcours,
  PARCOURS,
  parcoursAOuvrir,
  passageAAnnoncer,
  parcoursSuivant,
} from "@/lib/parcours";
import {
  type ActiviteDuCompte,
  activitesReprises,
  apresLaVerification,
  boiteAVerifier,
  boitesPartagees,
  direDeLaBoiteAVerifier,
  direDeLaPartagee,
  ECRANS_DE_CE_QUI_CHANGE,
  elanDeLaMiniature,
  lireLeBrouillonDeChange,
  MOTS_DE_CE_QUI_CHANGE as MOTS,
  motDeLaVerification,
  rangDeLEcranDeChange,
  semaineDeLaMiniature,
} from "@/lib/parcours-change";
import { lignesDesParcours, parcoursDuCompte } from "@/lib/parcours-liste";

// « CE QUI CHANGE » (M46.9, planches `B-Change-1` à `-8`) — le parcours de la
// mise à jour : il s'ouvre une fois, à la première connexion d'un compte passé
// aux activités, montre ses vraies activités, fait vérifier ses boîtes
// partagées, et se rejoue depuis Paramètres.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");
const rendre = (noeud: React.ReactElement) => renderToStaticMarkup(noeud);

const NE = new Date("2026-06-01T08:00:00Z");
const PASSE = new Date("2027-01-12T09:00:00Z");
const etat = (
  cle: string,
  e: Partial<Omit<EtatDeParcours, "cle">> = {},
): EtatDeParcours => ({ cle, etape: 0, proposeLe: null, faitLe: null, ...e });
const RIEN = { activites: 0, boites: [], whatsapp: false };

const COMPTOIR: ActiviteDuCompte = {
  id: "a1",
  name: "Le Comptoir des Arènes",
  color: "teal",
  boites: [
    { id: "b1", nom: "contact@exemple.fr" },
    { id: "b2", nom: "commandes@exemple.fr" },
    { id: "b9", nom: "compta@exemple.fr" },
  ],
  whatsapp: false,
  dossiers: 5,
};
const COACHING: ActiviteDuCompte = {
  id: "a2",
  name: "VM Coaching",
  color: "pink",
  boites: [
    { id: "b3", nom: "julie@" },
    { id: "b9", nom: "compta@exemple.fr" },
  ],
  whatsapp: true,
  dossiers: 3,
};
const PERSONNEL: ActiviteDuCompte = {
  id: "a3",
  name: "Personnel",
  color: "blue",
  boites: [{ id: "b4", nom: "vincent.morin@" }],
  whatsapp: false,
  dossiers: 1,
};
const ACTIVITES = [COMPTOIR, COACHING, PERSONNEL];

describe("le parcours et quand il s'ouvre", () => {
  it("huit écrans, et la mise à jour du passage aux activités", () => {
    expect(ECRANS_DE_CE_QUI_CHANGE).toHaveLength(CE_QUI_CHANGE.ecrans);
    expect(CE_QUI_CHANGE).toMatchObject({
      cle: "ce-qui-change",
      nom: "Ce qui change",
      taille: "8 étapes",
      depuis: AU_PASSAGE,
    });
    expect(PARCOURS).toContain(CE_QUI_CHANGE);
    expect(lire("src/app/(shell)/parcours/[cle]/ecrans.tsx")).toContain(
      '"ce-qui-change": ceQuiChange',
    );
  });

  it("il ne concerne qu'un compte passé aux activités", () => {
    expect(concerne(CE_QUI_CHANGE, { creeLe: NE, passeLe: PASSE })).toBe(true);
    // Il attend son passage, ou il est né avec les activités.
    expect(concerne(CE_QUI_CHANGE, { creeLe: NE, passeLe: null })).toBe(false);
    expect(concerne(CE_QUI_CHANGE, { creeLe: NE })).toBe(false);
    expect(parcoursDuCompte({ creeLe: NE }).map((p) => p.cle)).not.toContain(
      "ce-qui-change",
    );
    expect(
      parcoursDuCompte({ creeLe: NE, passeLe: PASSE }).map((p) => p.cle),
    ).toContain("ce-qui-change");
  });

  it("Relvo l'ouvre à la première connexion qui suit le passage, une seule fois", () => {
    const passe = { creeLe: NE, passeLe: PASSE };
    const connu = [etat("decouvrir", { proposeLe: NE, faitLe: NE })];
    expect(parcoursAOuvrir(passe, connu)?.cle).toBe("ce-qui-change");
    // Avant tout le reste : ce passage-là s'annonce (`passageAAnnoncer`).
    expect(parcoursAOuvrir(passe, [])?.cle).toBe("ce-qui-change");
    // Ouvert une fois — fini ou remis à plus tard —, il ne revient pas de lui-même.
    expect(
      parcoursAOuvrir(passe, [
        ...connu,
        etat("ce-qui-change", { proposeLe: PASSE }),
      ]),
    ).toBeNull();
    // Un compte qui n'est pas passé ne le voit jamais s'ouvrir.
    expect(parcoursAOuvrir({ creeLe: NE, passeLe: null }, connu)).toBeNull();
    expect(parcoursAOuvrir({ creeLe: NE }, [])?.cle).toBe("decouvrir");
  });

  it("le passage ne s'annonce qu'à qui connaissait Relvo avant : un compte jamais entré découvre Relvo, et rien d'autre", () => {
    const AVANT = new Date("2026-09-01T08:00:00Z");
    const APRES = new Date("2027-02-01T08:00:00Z");
    // Il avait vu la présentation avant son passage : le passage s'annonce.
    expect(
      passageAAnnoncer(PASSE, [
        etat("decouvrir", { proposeLe: AVANT, faitLe: AVANT }),
      ]),
    ).toEqual(PASSE);
    // Ouverte puis quittée avant le passage : il était entré, cela suffit.
    expect(
      passageAAnnoncer(PASSE, [etat("decouvrir", { proposeLe: AVANT })]),
    ).toEqual(PASSE);
    // Jamais entré : rien ne s'annonce — ni avant d'avoir découvert Relvo…
    expect(passageAAnnoncer(PASSE, [])).toBeNull();
    const jamaisEntre = { creeLe: NE, passeLe: passageAAnnoncer(PASSE, []) };
    expect(parcoursAOuvrir(jamaisEntre, [])?.cle).toBe("decouvrir");
    // … ni après : la présentation vue après le passage ne change rien.
    const depuis = [etat("decouvrir", { proposeLe: APRES, faitLe: APRES })];
    expect(passageAAnnoncer(PASSE, depuis)).toBeNull();
    const entreDepuis = {
      creeLe: NE,
      passeLe: passageAAnnoncer(PASSE, depuis),
    };
    expect(parcoursAOuvrir(entreDepuis, depuis)).toBeNull();
    expect(parcoursDuCompte(entreDepuis).map((p) => p.cle)).not.toContain(
      "ce-qui-change",
    );
    // Un compte qui n'est pas passé n'a pas de passage du tout.
    expect(
      passageAAnnoncer(null, [etat("decouvrir", { proposeLe: AVANT })]),
    ).toBeNull();
  });

  it("il se rejoue depuis Paramètres, et rend la main à la chaîne", () => {
    const passe = { creeLe: NE, passeLe: PASSE };
    const ligne = (etats: EtatDeParcours[]) =>
      lignesDesParcours(passe, etats, RIEN).find(
        (l) => l.parcours.cle === "ce-qui-change",
      );
    expect(ligne([])).toMatchObject({
      fait: false,
      dire: "À faire · 8 étapes",
      href: "/parcours/ce-qui-change?retour=%2Fparcours",
      geste: null,
    });
    expect(ligne([etat("ce-qui-change", { faitLe: PASSE })])).toMatchObject({
      fait: true,
      dire: "Fait",
      geste: "Rejouer",
    });
    // Il n'est pas de la chaîne : après lui, elle reprend où le compte en est.
    expect(
      parcoursSuivant("ce-qui-change", [etat("decouvrir", { faitLe: NE })])
        ?.cle,
    ).toBe("activite");
  });
});

describe("ses activités, telles que le passage les a reprises", () => {
  it("une boîte partagée sert plus d'une activité ; elle a sa ligne à elle", () => {
    expect(boitesPartagees(ACTIVITES)).toEqual([
      { id: "b9", nom: "compta@exemple.fr", activites: ["a1", "a2"] },
    ]);
    expect(direDeLaPartagee({ activites: ["a1", "a2"] })).toBe(
      "Partagée entre deux activités",
    );
    expect(activitesReprises(ACTIVITES)).toEqual([
      {
        id: "a1",
        name: "Le Comptoir des Arènes",
        color: "teal",
        dire: "contact@exemple.fr · commandes@exemple.fr · 5 dossiers",
      },
      {
        id: "a2",
        name: "VM Coaching",
        color: "pink",
        dire: "julie@ · WhatsApp · 3 dossiers",
      },
      {
        id: "a3",
        name: "Personnel",
        color: "blue",
        dire: "vincent.morin@ · 1 dossier",
      },
    ]);
  });

  it("la liste montre chaque activité, et « À vérifier » sur une boîte partagée tant qu'on n'y est pas passé", () => {
    const partagees = boitesPartagees(ACTIVITES);
    const html = rendre(
      createElement(ActivitesReprises, {
        activites: activitesReprises(ACTIVITES),
        partagees,
        verifiees: [],
      }),
    );
    for (const a of ACTIVITES) expect(html).toContain(a.name);
    expect(html).toContain("var(--activite-sarcelle)");
    expect(html).toContain("compta@exemple.fr");
    expect(html).toContain("Partagée entre deux activités");
    expect(html).toContain(MOTS.activites.aVerifier);

    const vue = rendre(
      createElement(ActivitesReprises, {
        activites: activitesReprises(ACTIVITES),
        partagees,
        verifiees: ["b9"],
      }),
    );
    expect(vue).not.toContain(MOTS.activites.aVerifier);
    expect(vue).toContain(MOTS.activites.verifiee);
  });

  it("on vérifie les boîtes partagées une à une ; vérifiée, on ne la redemande pas", () => {
    const partagees = boitesPartagees(ACTIVITES);
    expect(boiteAVerifier(partagees, { verifiees: [] })?.nom).toBe(
      "compta@exemple.fr",
    );
    expect(motDeLaVerification("compta@exemple.fr")).toBe(
      "Vérifier compta@exemple.fr",
    );
    expect(boiteAVerifier(partagees, { verifiees: ["b9"] })).toBeNull();
    expect(boiteAVerifier([], { verifiees: [] })).toBeNull();
    // Ce que le compte avait gardé, quoi qu'il porte.
    expect(lireLeBrouillonDeChange({ verifiees: ["b9", 3] })).toEqual({
      verifiees: ["b9"],
    });
    expect(lireLeBrouillonDeChange(null)).toEqual({ verifiees: [] });
    expect(lireLeBrouillonDeChange("n'importe quoi")).toEqual({
      verifiees: [],
    });
  });

  it("l'écran d'une boîte dit ce que ses cases valent", () => {
    expect(direDeLaBoiteAVerifier("compta@exemple.fr", 2)).toEqual({
      titre: "compta@exemple.fr sert deux activités.",
      texte:
        "Elle reste partagée : je range chaque message dans l’activité qu’il concerne.",
    });
    expect(direDeLaBoiteAVerifier("compta@exemple.fr", 1).titre).toBe(
      "compta@exemple.fr sert une activité.",
    );
    expect(direDeLaBoiteAVerifier("compta@exemple.fr", 1).texte).toContain(
      "n’est plus partagée",
    );
    expect(direDeLaBoiteAVerifier("compta@exemple.fr", 0).titre).toBe(
      "compta@exemple.fr ne sert aucune activité.",
    );
  });

  it("une boîte qu'on ramène à une activité n'est plus partagée : elle rejoint sa ligne", () => {
    const apres = apresLaVerification(
      ACTIVITES,
      { id: "b9", nom: "compta@exemple.fr" },
      new Set(["a2"]),
    );
    expect(boitesPartagees(apres)).toEqual([]);
    expect(activitesReprises(apres).map((a) => a.dire)).toEqual([
      "contact@exemple.fr · commandes@exemple.fr · 5 dossiers",
      "julie@ · compta@exemple.fr · WhatsApp · 3 dossiers",
      "vincent.morin@ · 1 dossier",
    ]);
    // Cochée sur une activité de plus, elle la sert aussi.
    const plus = apresLaVerification(
      ACTIVITES,
      { id: "b9", nom: "compta@exemple.fr" },
      new Set(["a1", "a2", "a3"]),
    );
    expect(boitesPartagees(plus)[0]?.activites).toEqual(["a1", "a2", "a3"]);
  });

  it("vérifier une boîte, c'est le geste de sa feuille — et rien ne part si rien n'a changé", () => {
    const source = lire("src/components/parcours/ce-qui-change.tsx");
    expect(source).toContain("servirLesActivitesAction(b.id, [...cochees])");
    expect(source).toContain("aChangeDActivites(b.activites, cochees)");
    expect(source).toContain("<ActivitesServies");
    // Sans activité cochée, on ne continue pas.
    expect(source).toContain("eteint: cochees.size === 0");
  });
});

describe("ce que ses écrans disent", () => {
  it("chaque écran a son rang, dans l'ordre des planches", () => {
    expect(rangDeLEcranDeChange("change")).toBe(0);
    expect(rangDeLEcranDeChange("activites")).toBe(4);
    expect(rangDeLEcranDeChange("corrections")).toBe(7);
  });

  it("le premier se remet à plus tard ; le dernier mène aux tâches, ou à « Découvrir Relvo »", () => {
    expect(MOTS.change.titre).toBe("Relvo a changé.");
    expect(MOTS.change.plusTard).toBe("Plus tard");
    const source = lire("src/components/parcours/ce-qui-change.tsx");
    expect(source).toContain(
      "second={{ mot: MOTS.change.plusTard, onClick: p.quitter }}",
    );
    expect(source).toContain('onClick: () => p.terminer("/")');
    expect(source).toContain("adresseDuParcours(DECOUVRIR.cle, retour)");
    expect(MOTS.corrections.action).toBe("Voir mes tâches");
    expect(MOTS.corrections.revoir).toBe("Revoir la présentation");
  });

  it("la miniature de l'accueil porte le prénom et la semaine d'aujourd'hui", () => {
    const s = semaineDeLaMiniature("2026-12-15");
    expect(s.date).toBe("Mardi 15 décembre");
    expect(s.mois).toBe("Décembre 2026");
    expect(s.jours.map((j) => `${j.court} ${j.numero}`)).toEqual([
      "Lun 14",
      "Mar 15",
      "Mer 16",
      "Jeu 17",
      "Ven 18",
      "Sam 19",
      "Dim 20",
    ]);
    expect(s.jours.filter((j) => j.aujourdhui).map((j) => j.numero)).toEqual([
      15,
    ]);
    const html = rendre(
      createElement(MiniatureDeLAccueil, {
        prenom: "Chloé",
        aujourdhui: "2026-12-15",
      }),
    );
    expect(html).toContain("Bonjour Chloé");
    expect(html).toContain("Mardi 15 décembre");
    // On ajoute par le « + » de l'en-tête : plus de ligne d'ajout dans la liste.
    expect(html).not.toContain("Ajouter une tâche");
    // Un dessin : rien ne s'y touche.
    expect(html).not.toMatch(/<(button|a) /);
    expect(html).toContain('role="img"');
  });

  it("la miniature du Bilan montre ses trois lectures, les semaines comptées d'aujourd'hui", () => {
    const elan = elanDeLaMiniature("2026-12-15");
    expect(barresDeLElan(elan).barres.map((b) => b.dire)).toEqual([
      "9 nov.",
      "16 nov.",
      "23 nov.",
      "30 nov.",
      "7 déc.",
      "cette sem.",
    ]);
    const html = rendre(
      createElement(MiniatureDuBilan, { aujourdhui: "2026-12-15" }),
    );
    for (const mot of [
      "Bilan",
      "Efficacité",
      "Performance",
      "Votre élan",
      // Les cartes de l'écran lui-même, sur des chiffres d'exemple.
      "9 faites sur 14",
      "4,4 tâches par jour",
      "semaine finie sans retard",
    ]) {
      expect(html).toContain(mot);
    }
    expect(html).toContain("var(--bilan-etoile)");
    // Un seul dessin de ces cartes dans l'application : celui du Bilan.
    const source = readFileSync(
      join(__dirname, "../src/components/parcours/change-ecrans.tsx"),
      "utf8",
    );
    expect(source).toContain("@/components/bilan/indicateurs");
    expect(source).not.toMatch(
      /strokeDasharray|function Etoile|function Tirets/,
    );
    expect(html).not.toMatch(/<(button|a) /);
  });

  it("l'arbre d'une activité : sa bande, ses dossiers, des sujets dans un dossier", () => {
    const html = rendre(createElement(ArbreDUneActivite));
    for (const mot of [
      "Une activité",
      "Fournisseurs",
      "Équipe",
      "Comptabilité",
      "Fuite en cuisine",
    ]) {
      expect(html).toContain(mot);
    }
  });

  it("les repères : chaque ancien nom, puis où il est — des endroits qui existent", () => {
    const html = rendre(createElement(ReperesQuiOntBouge));
    for (const l of MOTS.reperes.lignes) {
      expect(html).toContain(l.avant);
      expect(html).toContain(l.maintenant);
    }
    // « Paramètres › Activités », « Paramètres › Assistant » : deux lignes de la page.
    const pages = ENTREES_PARAMETRES.map((e) => e.label);
    expect(pages).toContain("Activités");
    expect(pages).toContain("Assistant");
    expect(MOTS.reperes.lignes.map((l) => l.maintenant)).toEqual(
      expect.arrayContaining([
        "Dans Paramètres › Activités",
        "Paramètres › Assistant",
      ]),
    );
  });

  it("« Dans Paramètres › Bilan » : la ligne existe dans Paramètres (M47.8)", () => {
    expect(JSON.stringify(MOTS)).toContain("Paramètres › Bilan");
    expect(ENTREES_PARAMETRES.map((e) => e.label)).toContain("Bilan");
    expect(ENTREES_PARAMETRES.find((e) => e.label === "Bilan")?.href).toBe(
      BILAN,
    );
  });

  it("les corrections annoncées sont celles qui sont livrées", () => {
    expect(MOTS.corrections.lignes).toEqual([
      "Les contacts en double sont réunis.",
      "Je comprends mieux vos messages.",
      "Chaque e-mail affiche le bon expéditeur.",
      "Je cherche mieux : un message, un contact, un sujet.",
    ]);
    const html = rendre(createElement(Corrections));
    for (const phrase of MOTS.corrections.lignes) {
      expect(html).toContain(phrase);
    }
  });
});
