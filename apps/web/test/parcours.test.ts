import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EcranDeParcours, ParcoursSuivant } from "@/components/parcours/ecran";
import * as DESSINS from "@/components/parcours/dessins/decouvrir";
import { DessinALaMain } from "@/components/parcours/dessins/dessin";
import {
  adresseDeReprise,
  adresseDuParcours,
  barreDAvancement,
  chaineJouee,
  DECOUVRIR,
  ecranDeDepart,
  enTeteDuParcours,
  estUneReprise,
  type EtatDeParcours,
  GLISSE,
  glisseDeCote,
  MOTS_DU_PARCOURS,
  ouvertureDuParcours,
  REPRISE,
  sensDuGlisse,
  sensDuToucher,
  type Parcours,
  PARCOURS,
  parcoursAOuvrir,
  parcoursDe,
  parcoursSuivant,
  retourSur,
} from "@/lib/parcours";
import { ECRANS_DE_DECOUVRIR } from "@/lib/parcours-decouvrir";
import {
  bilanDesParcours,
  lignesDesParcours,
  prochainParcours,
} from "@/lib/parcours-liste";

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
  it("un parcours déjà joué se rejoue depuis son premier écran ; une reprise continue ce qui est en route", () => {
    const p = ESSAI[0];
    const laisse = etat("premier", { etape: 3, brouillon: { nom: "Nîmes" } });
    // Jamais joué : il reprend où il en était, avec ce qu'il gardait.
    expect(
      ouvertureDuParcours(p, laisse, { joue: false, reprise: false }),
    ).toEqual({ depart: 3, brouillon: { nom: "Nîmes" } });
    // Déjà joué : du début, à vide — où qu'on l'ait laissé.
    expect(
      ouvertureDuParcours(p, laisse, { joue: true, reprise: false }),
    ).toEqual({ depart: 0, brouillon: null });
    // On revient de Google, même pour une boîte de plus : on continue.
    expect(
      ouvertureDuParcours(p, laisse, { joue: true, reprise: true }),
    ).toEqual({ depart: 3, brouillon: { nom: "Nîmes" } });
    expect(
      ouvertureDuParcours(p, null, { joue: false, reprise: false }),
    ).toEqual({ depart: 0, brouillon: null });
    expect(estUneReprise({})).toBe(false);
    expect(estUneReprise({ retour: "/parcours", activite: "a1" })).toBe(false);
    expect(estUneReprise({ connected: "1" })).toBe(true);
    expect(estUneReprise({ erreur: "perimetres" })).toBe(true);
    expect(estUneReprise({ [REPRISE]: "1" })).toBe(true);
    expect(estUneReprise({ erreur: "" })).toBe(false);
    expect(adresseDeReprise("installer")).toBe("/parcours/installer?reprise=1");
    // La page le décide, une fois, pour tous les parcours.
    const page = lire("src/app/(shell)/parcours/[cle]/page.tsx");
    expect(page).toMatch(/await dejaJoue\(db, parcours\.cle, etat\)/);
    expect(page).toMatch(/<CadreDeParcours joue=\{joue\}>/);
    expect(page).toMatch(/reprise: estUneReprise\(query\)/);
  });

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

  it("la croix quitte, sur tous les écrans — et n'existe que pour un parcours déjà joué", () => {
    expect(rendre({})).toContain('aria-label="Quitter le parcours"');
    // Plus loin : toujours la croix, jamais une flèche à sa place.
    const plusLoin = rendre({ courant: 2, onRetour: () => undefined });
    expect(plusLoin).toContain('aria-label="Quitter le parcours"');
    expect(plusLoin).toContain('aria-label="Étape 3 sur 6"');
    // L'écran d'avant reste atteignable sans le doigt.
    expect(plusLoin).toMatch(/class="sr-only"[^>]*>Écran précédent</);
    // Jamais joué : il se parcourt, rien ne le quitte.
    const premiereFois = rendre({ onQuitter: undefined });
    expect(premiereFois).not.toContain("Quitter le parcours");
    expect(premiereFois).toContain('aria-label="Étape 1 sur 6"');
  });

  it("on avance au doigt : sans action, une ligne rappelle le geste — jamais un bouton plein", () => {
    const html = rendre({ action: undefined, onSuivant: () => undefined });
    expect(html).toContain('data-slot="rappel-du-geste"');
    expect(html).toContain(MOTS_DU_PARCOURS.glisser);
    expect(html).not.toContain('data-slot="button"');
    // Un écran qui agit garde son bouton, et ne se glisse pas.
    const agit = rendre({});
    expect(agit).not.toContain('data-slot="rappel-du-geste"');
    expect(agit).toContain('data-slot="button"');
    // Le dernier écran d'un parcours déjà lu : rien à faire, rien à rappeler.
    expect(rendre({ action: undefined })).not.toContain(
      'data-slot="rappel-du-geste"',
    );
  });

  it("un écran de formulaire ne se glisse pas : son bouton valide, une flèche ramène à l'écran d'avant, la croix passe à droite", () => {
    const html = rendre({
      formulaire: true,
      courant: 2,
      onRetour: () => undefined,
      onSuivant: () => undefined,
    });
    // Une flèche visible — pas un bouton caché pour qui n'a pas de doigt.
    expect(html).toMatch(
      /<button[^>]*aria-label="Écran précédent"[^>]*>\s*<svg/,
    );
    expect(html).not.toContain('class="sr-only"');
    // La flèche à gauche de la barre, la croix à sa droite.
    const fleche = html.indexOf('aria-label="Écran précédent"');
    const barre = html.indexOf('aria-label="Étape 3 sur 6"');
    const croix = html.indexOf('aria-label="Quitter le parcours"');
    expect(fleche).toBeLessThan(barre);
    expect(barre).toBeLessThan(croix);
    // Aucun rappel du geste : on ne glisse pas un formulaire.
    const sansAction = rendre({
      formulaire: true,
      action: undefined,
      onSuivant: () => undefined,
    });
    expect(sansAction).not.toContain('data-slot="rappel-du-geste"');
    // Et rien n'y écoute le doigt.
    const source = lire("src/components/parcours/ecran.tsx");
    expect(source).toMatch(/if \(!el \|\| !auDoigt\) return;/);
    expect(source).toContain("!formulaire,");
  });

  it("le doigt de côté est au parcours, de haut en bas à la page", () => {
    // Sur le cadre ET sur le corps qui défile : ce que dit un parent ne
    // traverse pas une zone qui défile.
    expect(rendre({}).match(/touch-pan-y/g)).toHaveLength(2);
    const source = lire("src/components/parcours/ecran.tsx");
    for (const ecoute of ["pointerdown", "pointerup", "pointercancel"]) {
      expect(source, ecoute).toContain(`addEventListener("${ecoute}"`);
    }
    // Un champ de saisie ne tourne pas la page ; un écran de réglages ne se
    // tourne qu'en glissant.
    expect(source).toMatch(/closest\(`\$\{SAISIE\}, \[data-sans-glisser\]`\)/);
    expect(source).toMatch(/querySelector\(`\$\{SAISIE\}, button/);
  });

  it("un glissé vers la gauche tire l'écran suivant, vers la droite ramène celui d'avant", () => {
    expect(sensDuGlisse(-GLISSE.seuil, 400)).toBe("suivant");
    expect(sensDuGlisse(GLISSE.seuil, 400)).toBe("precedent");
    // Trop court, et lent : le doigt s'est repris.
    expect(sensDuGlisse(-(GLISSE.seuil - 1), 400)).toBeNull();
    // Court mais vif : il passe.
    expect(sensDuGlisse(-GLISSE.court, 40)).toBe("suivant");
    expect(sensDuGlisse(-(GLISSE.court - 1), 10)).toBeNull();
    // De côté, ou de haut en bas — et rien tant que le doigt n'a pas bougé.
    expect(glisseDeCote(3, 2)).toBeNull();
    expect(glisseDeCote(-30, 6)).toBe(true);
    expect(glisseDeCote(12, 40)).toBe(false);
    expect(glisseDeCote(20, 20)).toBe(false);
  });

  it("un toucher à droite avance, à gauche recule", () => {
    expect(sensDuToucher(300, 0, 390)).toBe("suivant");
    expect(sensDuToucher(90, 0, 390)).toBe("precedent");
    // Le cadre n'est pas toujours au bord de la fenêtre.
    expect(sensDuToucher(300, 200, 390)).toBe("precedent");
  });

  it("aucun bouton ne sert à passer à l'écran suivant, et la croix ne vient que de l'état du parcours", () => {
    for (const fichier of [
      "decouvrir",
      "creer-une-activite",
      "relier-une-boite",
      "relier-a-nouveau",
      "relier-whatsapp",
      "installer-relvo",
      "ce-qui-change",
    ]) {
      const source = lire(`src/components/parcours/${fichier}.tsx`);
      expect(source, fichier).not.toMatch(
        /onClick: \(\) => (p\.suivant\(\)|aller\(")/,
      );
      expect(source, fichier).not.toContain(
        'mot: "Continuer", onClick: () => p',
      );
      const croix = source.match(/onQuitter[:=]\s*\{?[^,}\n]+/g) ?? [];
      expect(croix.length, fichier).toBeGreaterThan(0);
      for (const c of croix) {
        expect(c, fichier).toMatch(/p\.croix(QuiTermine)?$/);
      }
    }
    expect(lire("src/hooks/use-parcours.ts")).toMatch(
      /croix: joue \? quitter : undefined/,
    );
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

describe("« Découvrir Relvo » (M46.3)", () => {
  it("six écrans, un dessin chacun, autant que sa barre en compte", () => {
    expect(ECRANS_DE_DECOUVRIR).toHaveLength(DECOUVRIR.ecrans);
    expect(DECOUVRIR.taille).toBe("6 écrans");
    const dessins = ECRANS_DE_DECOUVRIR.map((e) => e.dessin);
    expect(new Set(dessins).size).toBe(6);
    for (const nom of dessins) {
      const d = DESSINS[nom];
      expect(d.dire.length, nom).toBeGreaterThan(20);
      expect(d.cadre, nom).toMatch(/^-?\d+ -?\d+ \d+ \d+$/);
      expect(d.trace, nom).toContain("<path");
    }
  });

  it("salue par le prénom, et dit ce que Relvo fait — les titres de la planche", () => {
    expect(ECRANS_DE_DECOUVRIR.map((e) => e.titre("Nora"))).toEqual([
      "Bonjour Nora.",
      "Je range vos tâches dans des sujets.",
      "Et je classe ces sujets dans vos dossiers.",
      "Une activité est connectée.",
      "Je prépare vos réponses.",
      "Et vous me parlez quand vous voulez.",
    ]);
    expect(ECRANS_DE_DECOUVRIR[0].titre("")).toBe("Bonjour.");
    expect(ECRANS_DE_DECOUVRIR[4].texte).toContain(
      "Rien ne part sans votre accord.",
    );
  });

  it("un dessin se nomme pour qui ne le voit pas, et porte le logo par-dessus", () => {
    const html = renderToStaticMarkup(
      createElement(DessinALaMain, { dessin: DESSINS.DECOUVRIR_1 }),
    );
    expect(html).toContain('role="img"');
    expect(html).toContain(
      'aria-label="Des messages arrivent, Relvo les lit, des tâches en sortent."',
    );
    expect(html).toContain('viewBox="0 0 342 376"');
    expect(html).toContain("Rappeler M. Roux");
    // Le logo vient de son composant : aucun tracé ne le redessine.
    expect(html).toContain('<g transform="translate(135 140)">');
    expect(DESSINS.DECOUVRIR_1.trace).not.toContain("M38 76V31");
  });

  it("les dessins ne portent aucune couleur en dur, ni le mot « brouillon »", () => {
    for (const d of Object.values(DESSINS)) {
      expect(d.trace).not.toMatch(/#[0-9a-fA-F]{6}\b/);
      expect(d.trace).not.toMatch(/fill="var|stroke="var/);
      expect(`${d.trace} ${d.dire}`.toLowerCase()).not.toContain("brouillon");
    }
    const css = lire("src/app/globals.css");
    const tokens = new Set(
      Object.values(DESSINS).flatMap((d) =>
        [...d.trace.matchAll(/var\((--[a-z-]+)\)/g)].map((m) => m[1]),
      ),
    );
    expect(tokens.size).toBeGreaterThan(5);
    for (const t of tokens) expect(css, t).toMatch(new RegExp(`${t}:`));
  });

  it("s'ouvre à la première connexion : la garde du cadre le demande au moteur", () => {
    const layout = lire("src/app/(shell)/(app)/layout.tsx");
    expect(layout).toContain("parcoursAOuvrir(");
    expect(layout).not.toContain("welcomeSeenAt");
    expect(parcoursAOuvrir({ creeLe: jour("2026-12-19") }, [])?.cle).toBe(
      "decouvrir",
    );
  });

  it("les diapositives n'existent plus : leur adresse mène au parcours", () => {
    expect(existsSync(join(ROOT, "src/app/(shell)/bienvenue"))).toBe(false);
    expect(existsSync(join(ROOT, "src/components/bienvenue"))).toBe(false);
    expect(lire("next.config.ts")).toMatch(
      /source: "\/bienvenue",\s+destination: "\/parcours\/decouvrir"/,
    );
  });
});

// TOUTE MISE À JOUR EST UN PARCOURS (M46.10) — la preuve par une mise à jour
// FACTICE : une entrée de plus au registre réel, et rien d'autre. Le moteur la
// propose une fois à chaque compte qui existait, la liste, la reprend, la
// rejoue — sans qu'une ligne de lui la connaisse.
describe("une mise à jour factice, de bout en bout (M46.10)", () => {
  const FACTICE: Parcours = {
    cle: "nouveaute-factice",
    nom: "Ce qui change au printemps",
    icone: "nouveaute",
    ecrans: 3,
    taille: "3 écrans",
    depuis: "2027-04-01",
  };
  const REGISTRE = [...PARCOURS, FACTICE];
  const ancien = { creeLe: jour("2026-11-01") };
  const nouveau = { creeLe: jour("2027-04-02") };
  const RIEN = { activites: 0, boites: [], whatsapp: false };
  const connu = [etat("decouvrir", { proposeLe: jour("2026-11-01") })];
  const laLigne = (etats: EtatDeParcours[]) =>
    lignesDesParcours(ancien, etats, RIEN, REGISTRE).find(
      (l) => l.parcours === FACTICE,
    );

  it("Relvo l'ouvre une fois à chaque compte qui existait le jour où elle s'annonce", () => {
    expect(parcoursAOuvrir(ancien, connu, REGISTRE)).toBe(FACTICE);
    // Ouverte — la page le note —, elle ne s'impose plus : ni quittée, ni finie.
    const ouverte = [
      ...connu,
      etat(FACTICE.cle, { proposeLe: jour("2027-04-03"), etape: 1 }),
    ];
    expect(parcoursAOuvrir(ancien, ouverte, REGISTRE)).toBeNull();
    // Un compte né après elle n'a rien à en apprendre.
    expect(
      parcoursAOuvrir(
        nouveau,
        [etat("decouvrir", { proposeLe: jour("2027-04-02") })],
        REGISTRE,
      ),
    ).toBeNull();
    expect(
      lignesDesParcours(nouveau, [], RIEN, REGISTRE).map((l) => l.parcours),
    ).not.toContain(FACTICE);
  });

  it("quittée, elle reprend où on en était et reste proposée : dans la liste, dans le compte de Paramètres, chez Relvo", () => {
    const quittee = etat(FACTICE.cle, {
      proposeLe: jour("2027-04-03"),
      etape: 2,
    });
    expect(ecranDeDepart(FACTICE, quittee)).toBe(2);
    expect(barreDAvancement(FACTICE.ecrans, 2).dire).toBe("Étape 3 sur 3");
    expect(laLigne([quittee])).toMatchObject({
      fait: false,
      dire: "À faire · 3 écrans",
      href: "/parcours/nouveaute-factice?retour=%2Fparcours",
    });
    // Tout le reste joué, c'est elle que Relvo propose.
    const chaine = PARCOURS.filter((p) => !p.depuis).map((p) =>
      etat(p.cle, { faitLe: jour("2026-11-02") }),
    );
    const lignes = lignesDesParcours(
      ancien,
      [...chaine, quittee],
      RIEN,
      REGISTRE,
    );
    expect(bilanDesParcours(lignes).direReste).toBe("1 à faire");
    expect(prochainParcours(lignes, "/relvo")).toMatchObject({
      parcours: FACTICE,
      href: "/parcours/nouveaute-factice?retour=%2Frelvo",
      dire: "Parcours · 3 écrans",
    });
  });

  it("faite, elle le dit et se rejoue ; elle n'entre pas dans la chaîne", () => {
    const faite = etat(FACTICE.cle, { faitLe: jour("2027-04-04") });
    expect(laLigne([faite])).toMatchObject({
      fait: true,
      dire: "Fait",
      geste: "Rejouer",
    });
    // La chaîne se compte sans elle, et reprend après elle où le compte en est.
    const chaine = PARCOURS.filter((p) => !p.depuis);
    expect(
      chaineJouee(
        chaine.map((p) => etat(p.cle, { faitLe: jour("2026-11-02") })),
        [],
        undefined,
        REGISTRE,
      ),
    ).toBe(chaine.length);
    expect(parcoursSuivant(FACTICE.cle, connu, REGISTRE)).toBe(chaine[0]);
    expect(parcoursSuivant(DECOUVRIR.cle, [], REGISTRE)).toBe(chaine[1]);
  });

  it("le moteur ne connaît aucun parcours : ni ses écrans, ni sa clé", () => {
    const moteur = [
      "src/hooks/use-parcours.ts",
      "src/components/parcours/ecran.tsx",
      "src/app/(shell)/parcours/[cle]/page.tsx",
      "../../packages/db/src/domain/parcours.ts",
    ];
    for (const fichier of moteur) {
      const source = lire(fichier);
      // Aucun import d'un parcours précis…
      expect(source, fichier).not.toMatch(/from "@\/lib\/parcours-[a-z]+"/);
      // … et aucune de leurs clés écrite en dur.
      for (const p of PARCOURS) {
        expect(source, `${fichier} · ${p.cle}`).not.toMatch(
          new RegExp(`["'\`]${p.cle}["'\`]`),
        );
      }
    }
    // Sa clé n'a qu'une forme à tenir : le domaine n'en tient pas la liste.
    expect(lire("../../packages/db/src/domain/parcours.ts")).toContain(
      "/^[a-z][a-z0-9-]{1,39}$/",
    );
    expect(FACTICE.cle).toMatch(/^[a-z][a-z0-9-]{1,39}$/);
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
