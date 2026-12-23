import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  BarreDeSafari,
  FeuilleDePartage,
  IconeSurLEcranDAccueil,
} from "@/components/parcours/installer-ecrans";
import { LienDeParcours } from "@/components/parcours/lien-de-parcours";
import { enLettres } from "@/lib/nombres";
import {
  chaineJouee,
  type EtatDeParcours,
  INSTALLER,
  PARCOURS,
  parcoursAOuvrir,
  parcoursSuivant,
  WHATSAPP,
} from "@/lib/parcours";
import {
  aFinirDansLApplication,
  ecranDAvant,
  departDInstaller,
  ecranDInstaller,
  ECRANS_D_INSTALLER,
  ecransDe,
  installerDepuis,
  lireLeBrouillonDInstaller,
  MOTS_D_INSTALLER as MOTS,
  ouvertureDansLApplication,
  plateformeDe,
  rangDeLEcranDInstaller,
  relvoEstInstalle,
  tousLesParcours,
} from "@/lib/parcours-installer";
import { dejaFaitsDuCompte, lignesDesParcours } from "@/lib/parcours-liste";

// « INSTALLER RELVO » (M46.8, planches `B-Installer-*`) : trois gestes dans
// Safari sur iPhone, un écran ailleurs, et les notifications à la fin. Ce que
// le parcours décide sans écran, ce que ses dessins montrent, ce qui le branche.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";

const etat = (
  e: Partial<EtatDeParcours> & { cle: string },
): EtatDeParcours => ({
  etape: 0,
  brouillon: null,
  proposeLe: null,
  faitLe: null,
  ...e,
});
const FAIT = new Date("2026-12-19T09:00:00Z");
/** Un compte qui n'a encore rien. */
const RIEN = { activites: 0, boites: [], whatsapp: false };

describe("le parcours et sa place", () => {
  it("quatre écrans, trois étapes ; le dernier de la chaîne, que Relvo n'ouvre jamais de lui-même à la connexion", () => {
    expect(ECRANS_D_INSTALLER).toHaveLength(INSTALLER.ecrans);
    expect(INSTALLER).toMatchObject({
      cle: "installer",
      nom: "Installer Relvo",
      taille: "3 étapes",
    });
    expect(PARCOURS.filter((p) => !p.depuis).at(-1)).toBe(INSTALLER);
    expect(parcoursSuivant(WHATSAPP.cle, [])).toBe(INSTALLER);
    expect(parcoursSuivant(INSTALLER.cle, [])).toBeNull();
    expect(
      parcoursAOuvrir({ creeLe: FAIT }, [
        etat({ cle: "decouvrir", proposeLe: FAIT }),
      ]),
    ).toBeNull();
  });

  it("la chaîne est jouée quand tout l'est — ce parcours compris, qu'on termine à l'instant", () => {
    // La chaîne : les mises à jour n'en sont pas.
    const chaine = PARCOURS.filter((p) => !p.depuis);
    const tous = chaine.filter((p) => p.cle !== INSTALLER.cle);
    const etats = tous.map((p) => etat({ cle: p.cle, faitLe: FAIT }));
    expect(chaineJouee(etats)).toBeNull();
    expect(chaineJouee(etats, [], INSTALLER.cle)).toBe(chaine.length);
    // Ce que les faits du compte disent vaut un parcours joué.
    expect(
      chaineJouee(etats.slice(0, 2), ["boite", "whatsapp"], INSTALLER.cle),
    ).toBe(chaine.length);
    expect(chaineJouee(etats.slice(0, 2), ["boite"], INSTALLER.cle)).toBeNull();
    expect(tousLesParcours(5)).toBe(
      "Les cinq parcours sont faits. Vous les retrouvez dans Paramètres.",
    );
    expect(enLettres(2)).toBe("deux");
    expect(enLettres(12)).toBe("12");
  });
});

describe("les écrans de chaque appareil", () => {
  it("l'iPhone se reconnaît à ce que le navigateur dit de lui ; le reste installe d'un geste", () => {
    expect(plateformeDe(IPHONE)).toBe("iphone");
    expect(plateformeDe(ANDROID)).toBe("autre");
    expect(plateformeDe(null)).toBe("autre");
    expect(ecransDe("iphone")).toEqual(ECRANS_D_INSTALLER);
    expect(ecransDe("autre")).toEqual(["presentation", "installe"]);
  });

  it("rejoué, il repart de son premier écran — aussi dans l'application installée ; elle ne va droit à la fin que pour le finir", () => {
    const fin = rangDeLEcranDInstaller("installe");
    // L'application installée rouvre le parcours pour le finir : son dernier écran.
    for (const etape of [0, 1, 2, 3]) {
      expect(departDInstaller(etape, true)).toBe(fin);
    }
    // Ouvert par quelqu'un : là où la page le dit — le début, quand on le rejoue.
    expect(departDInstaller(0, false)).toBe(0);
    expect(departDInstaller(2, false)).toBe(2);
    // L'écran ne se décide plus d'après l'application installée.
    const ecran = lire("src/components/parcours/installer-relvo.tsx");
    expect(ecran).toContain("ecranDInstaller({ etape: p.ecran, plateforme })");
    const ecrans = lire("src/app/(shell)/parcours/[cle]/ecrans.tsx");
    expect(ecrans).toMatch(
      /depart=\{departDInstaller\(depart, dit\(query\[REPRISE\]\) != null\)\}/,
    );
    expect(lire("src/components/parcours/reprise-installee.tsx")).toContain(
      "adresseDeReprise(INSTALLER.cle)",
    );
  });

  it("dans le navigateur, on reprend où le compte s'est arrêté — sur un écran que l'appareil montre", () => {
    const sur = (plateforme: "iphone" | "autre", etape: number) =>
      ecranDInstaller({ etape, plateforme });
    expect(sur("iphone", 0)).toBe("presentation");
    expect(sur("iphone", rangDeLEcranDInstaller("partager"))).toBe("partager");
    expect(sur("iphone", rangDeLEcranDInstaller("installe"))).toBe("installe");
    // Les gestes de Safari ne se montrent pas ailleurs.
    expect(sur("autre", rangDeLEcranDInstaller("partager"))).toBe(
      "presentation",
    );
    expect(sur("autre", rangDeLEcranDInstaller("installe"))).toBe("installe");
    expect(sur("iphone", 12)).toBe("presentation");
  });

  it("la flèche recule d'un écran de l'appareil, et le premier n'en a pas", () => {
    expect(ecranDAvant("presentation", "iphone")).toBeNull();
    expect(ecranDAvant("ecran-d-accueil", "iphone")).toBe("partager");
    expect(ecranDAvant("installe", "iphone")).toBe("ecran-d-accueil");
    expect(ecranDAvant("installe", "autre")).toBe("presentation");
  });
});

describe("la fin se joue dans l'application installée", () => {
  it("elle rouvre un parcours commencé et pas fini, une seule fois", () => {
    expect(aFinirDansLApplication(null)).toBe(false);
    expect(aFinirDansLApplication(etat({ cle: "installer" }))).toBe(false);
    expect(aFinirDansLApplication(etat({ cle: "installer", etape: 2 }))).toBe(
      true,
    );
    expect(
      aFinirDansLApplication(
        etat({ cle: "installer", etape: 2, brouillon: { rouvert: true } }),
      ),
    ).toBe(false);
    expect(
      aFinirDansLApplication(
        etat({ cle: "installer", etape: 2, faitLe: FAIT }),
      ),
    ).toBe(false);
    expect(lireLeBrouillonDInstaller("n'importe quoi")).toEqual({
      rouvert: false,
      installee: false,
    });
  });

  it("l'application installée se fait connaître du compte, une fois — et qui l'avait installée avant les parcours n'a rien à rejouer", () => {
    // Jamais ouvert : rien à rouvrir, mais le compte retient l'installation.
    expect(ouvertureDansLApplication(null)).toEqual({
      rouvrir: false,
      aGarder: { rouvert: false, installee: true },
    });
    // Commencé dans le navigateur : elle le rouvre, et les deux traces partent.
    expect(
      ouvertureDansLApplication(etat({ cle: "installer", etape: 2 })),
    ).toEqual({ rouvrir: true, aGarder: { rouvert: true, installee: true } });
    // Le compte le sait déjà : plus rien à écrire, à aucune ouverture.
    const su = etat({
      cle: "installer",
      etape: 2,
      brouillon: { rouvert: true, installee: true },
    });
    expect(ouvertureDansLApplication(su)).toEqual({
      rouvrir: false,
      aGarder: null,
    });
    // Joué jusqu'au bout, il est fait : rien à retenir de plus.
    expect(
      ouvertureDansLApplication(etat({ cle: "installer", faitLe: FAIT })),
    ).toEqual({ rouvrir: false, aGarder: null });

    expect(relvoEstInstalle(null)).toBe(false);
    expect(relvoEstInstalle(etat({ cle: "installer", etape: 2 }))).toBe(false);
    expect(relvoEstInstalle(su)).toBe(true);
    expect(dejaFaitsDuCompte({ ...RIEN, installee: true })).toEqual([
      "installer",
    ]);
    // La liste le dit fait, et le rejoue ; il ne se propose plus à la suite.
    const lignes = lignesDesParcours({ creeLe: FAIT, passeLe: null }, [], {
      ...RIEN,
      installee: true,
    });
    expect(lignes.find((l) => l.parcours.cle === "installer")).toMatchObject({
      fait: true,
      dire: "Fait",
      geste: "Rejouer",
    });
    // La trace vient du compte : la matière des parcours la lit de ses états.
    expect(lire("src/server/parcours.ts")).toContain(
      "installee: relvoEstInstalle(etats.find((e) => e.cle === INSTALLER.cle))",
    );
  });

  it("le layout ne monte la reprise que si elle a lieu d'être, et la trace se pose sur le compte", () => {
    const layout = lire("src/app/(shell)/(app)/layout.tsx");
    expect(layout).toContain("ouvertureDansLApplication(");
    expect(layout).toContain(
      "{installationAConstater ? <RepriseInstallee /> : null}",
    );
    const reprise = lire("src/components/parcours/reprise-installee.tsx");
    expect(reprise).toContain("if (!estInstallee()) return;");
    expect(reprise).toContain("rouvrirLInstallationAction()");
    const actions = lire("src/server/actions/parcours.ts");
    expect(actions).toContain("ouvertureDansLApplication(etat)");
    expect(actions).toContain("brouillon: aGarder,");
  });

  it("sur iPhone, dans Safari, le dernier écran dit d'ouvrir Relvo depuis son icône et ne termine pas", () => {
    const source = lire("src/components/parcours/installer-relvo.tsx");
    expect(source).toContain('if (plateforme === "iphone" && !installee)');
    expect(source).toContain(
      "action={{ mot: MOTS.aOuvrir.action, onClick: p.quitter }}",
    );
    expect(MOTS.aOuvrir.titre).toBe("Ouvrez-moi depuis ma nouvelle icône.");
  });
});

describe("ce que les écrans montrent", () => {
  it("l'icône de Relvo parmi les autres, nommée", () => {
    const html = renderToStaticMarkup(createElement(IconeSurLEcranDAccueil));
    expect(html).toContain(">Relvo<");
    expect(html.match(/bg-white\/60/g)).toHaveLength(11);
  });

  it("la barre de Safari : un seul bouton cerné, Partager", () => {
    const html = renderToStaticMarkup(createElement(BarreDeSafari));
    expect(html).toContain("app.relvo.net");
    expect(html.match(/ring-relvo/g)).toHaveLength(1);
    expect(MOTS.partager.titre).toBe("Touchez Partager.");
  });

  it("la feuille de partage : « Sur l'écran d'accueil », et elle seule, cernée", () => {
    const html = renderToStaticMarkup(createElement(FeuilleDePartage));
    for (const ligne of MOTS.ecranDAccueil.lignes)
      expect(html).toContain(ligne);
    expect(html.match(/ring-relvo/g)).toHaveLength(1);
    expect(MOTS.ecranDAccueil.lignes).toContain(MOTS.ecranDAccueil.aToucher);
  });

  it("les mots des planches", () => {
    expect(MOTS.presentation.titre).toBe(
      "Installons Relvo sur votre téléphone.",
    );
    expect(MOTS.presentation.iphone).toContain("me permet de vous prévenir");
    expect(MOTS.presentation.autre).toContain(
      "Votre téléphone vous demandera de confirmer",
    );
    expect(MOTS.installe.titre).toBe("Me voilà sur votre écran d’accueil.");
    expect(MOTS.prevenir.titre).toBe("Je vous préviens ?");
    expect(MOTS.prevenir.texte).toContain("Jamais une alerte à chaque message");
  });
});

describe("les notifications se demandent à la fin de ce parcours", () => {
  it("sur un geste, par la mécanique de l'Assistant — et plus dans l'échange", () => {
    const carte = lire("src/components/parcours/installer-prevenir.tsx");
    expect(carte).toContain("activerPushAppareil(clePublique)");
    expect(carte).toContain("onClick={prevenir}");
    // Jamais au chargement : l'effet ne fait que lire où en est l'appareil.
    expect(carte.match(/activerPushAppareil\(/g)).toHaveLength(1);
    expect(
      lire("src/components/relvo-chat/relvo-chat-shell.tsx"),
    ).not.toContain("Notifications");
  });

  it("l'Assistant mène au parcours quand l'iPhone n'a pas l'application, et le parcours y ramène", () => {
    expect(installerDepuis("/assistant")).toBe(
      "/parcours/installer?retour=%2Fassistant",
    );
    const carte = lire("src/components/parametres/carte-notifications.tsx");
    expect(carte).toContain("carte.aInstaller ?");
    expect(carte).toContain("href={installerDepuis(ICI)}");
    const html = renderToStaticMarkup(
      createElement(LienDeParcours, {
        parcours: INSTALLER,
        href: installerDepuis("/assistant"),
      }),
    );
    expect(html).toContain("Installer Relvo");
    expect(html).toContain("Parcours · 3 étapes");
  });
});

describe("l'offre d'installer du navigateur", () => {
  it("s'écoute dès la coquille, et une seule détection dit si Relvo est installé", () => {
    expect(lire("src/app/(shell)/layout.tsx")).toContain(
      "<EcouteInstallation />",
    );
    const source = lire("src/lib/installation.ts");
    expect(source).toContain('"beforeinstallprompt"');
    expect(source).toContain("e.preventDefault();");
    // La hauteur du cadre et le parcours lisent la même.
    expect(lire("src/components/layout/viewport-height.tsx")).toContain(
      "estInstallee()",
    );
    expect(lire("src/components/layout/viewport-height.tsx")).not.toContain(
      "display-mode",
    );
  });

  it("le parcours est dans la table des écrans", () => {
    expect(lire("src/app/(shell)/parcours/[cle]/ecrans.tsx")).toMatch(
      /ECRANS_DES_PARCOURS[^}]+installer,/,
    );
  });
});
