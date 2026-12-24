import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  BilanDesParcoursEnTete,
  LigneDeLaListe,
} from "@/components/parcours/liste";
import { ParcoursPropose } from "@/components/relvo-chat/parcours-propose";
import { DOCK_DROITE } from "@/lib/dock";
import { EN_COURS } from "@/lib/echange-fil";
import { ENTREES_PARAMETRES, lignesDeParametres } from "@/lib/parametres";
import {
  type EtatDeParcours,
  LES_PARCOURS,
  PARCOURS,
  type Parcours,
  retourSur,
  parcoursSuivant,
} from "@/lib/parcours";
import {
  bilanDesParcours,
  COMMENCER,
  aNePasProposer,
  dejaFaitsDuCompte,
  type FaitsDuCompte,
  horsDePortee,
  lignesDesParcours,
  parcoursDuCompte,
  prochainParcours,
} from "@/lib/parcours-liste";

// OÙ RETROUVER LES PARCOURS (M46.2, planches `B-Retrouver-*`) : la page
// Paramètres › Parcours, la ligne de Paramètres, la ligne chez Relvo, et la
// carte que Relvo pose dans un échange quand on lui demande comment faire.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const NE = new Date("2026-11-01T08:00:00Z");
const FAIT = new Date("2026-12-19T09:00:00Z");
const etat = (cle: string, fait = true): EtatDeParcours => ({
  cle,
  etape: 0,
  brouillon: null,
  proposeLe: FAIT,
  faitLe: fait ? FAIT : null,
});
const RIEN: FaitsDuCompte = { activites: 0, boites: [], whatsapp: false };
const lignes = (etats: EtatDeParcours[], faits: FaitsDuCompte = RIEN) =>
  lignesDesParcours({ creeLe: NE }, etats, faits);
const dire = (l: ReturnType<typeof lignes>) =>
  l.map((x) => [x.parcours.cle, x.dire, x.geste]);

describe("ce qui est fait, ce qui reste", () => {
  it("un compte neuf a tout à faire, et chaque ligne dit sa taille", () => {
    expect(dire(lignes([]))).toEqual([
      ["decouvrir", "À faire · 6 écrans", null],
      ["activite", "À faire · 6 étapes", null],
      ["boite", "À faire · 7 étapes", null],
      ["whatsapp", "À faire · 2 étapes", null],
      ["installer", "À faire · 3 étapes", null],
    ]);
  });

  it("la planche : trois faits sur cinq, ce qu'ils ont laissé, « Rejouer » ou « Une autre »", () => {
    const l = lignes([etat("decouvrir"), etat("activite"), etat("boite")], {
      activites: 3,
      boites: ["contact@exemple.fr"],
      whatsapp: false,
    });
    expect(dire(l)).toEqual([
      ["decouvrir", "Fait", "Rejouer"],
      ["activite", "Fait · 3 activités", "Une autre"],
      ["boite", "Fait · contact@exemple.fr", "Rejouer"],
      ["whatsapp", "À faire · 2 étapes", null],
      ["installer", "À faire · 3 étapes", null],
    ]);
    expect(bilanDesParcours(l)).toMatchObject({
      faits: 3,
      total: 5,
      aFaire: 2,
      direFaits: "3 parcours faits",
      direTotal: "sur 5",
      direReste: "2 à faire",
    });
    expect(bilanDesParcours(l).part).toBeCloseTo(0.6);
  });

  it("un compte qui attend son passage aux activités n'a pas « Créer une activité » : ni à faire, ni fait, ni à la suite", () => {
    const attend: FaitsDuCompte = {
      activites: 0,
      boites: ["contact@exemple.fr"],
      whatsapp: false,
      attendSonPassage: true,
    };
    const l = lignes([etat("decouvrir")], attend);

    expect(horsDePortee(attend)).toEqual(["activite"]);
    expect(horsDePortee(RIEN)).toEqual([]);
    expect(l.map((x) => x.parcours.cle)).not.toContain("activite");
    // Chez Relvo, la ligne du prochain parcours passe au suivant ; le compte
    // de Paramètres ne le compte pas.
    expect(prochainParcours(l, "/relvo")?.parcours.cle).toBe("whatsapp");
    expect(bilanDesParcours(l)).toMatchObject({ total: 4, aFaire: 2 });
    // À la fin d'un parcours, il ne se propose pas non plus.
    expect(aNePasProposer(attend)).toEqual(["boite", "activite"]);
    expect(
      parcoursSuivant("decouvrir", [], undefined, aNePasProposer(attend))?.cle,
    ).toBe("whatsapp");
    // Passé, il le retrouve — fait, puisqu'il a ses activités.
    const passe = { ...attend, activites: 2, attendSonPassage: false };
    expect(dire(lignes([], passe))).toContainEqual([
      "activite",
      "Fait · 2 activités",
      "Une autre",
    ]);
  });

  it("ce que le compte a déjà vaut un parcours joué — un compte d'avant les parcours n'a rien à rejouer", () => {
    const faits = {
      activites: 1,
      boites: ["contact@exemple.fr", "rh@exemple.fr"],
      whatsapp: true,
    };
    expect(dejaFaitsDuCompte(faits)).toEqual(["activite", "boite", "whatsapp"]);
    expect(dejaFaitsDuCompte(RIEN)).toEqual([]);
    expect(dire(lignes([], faits))).toEqual([
      ["decouvrir", "À faire · 6 écrans", null],
      ["activite", "Fait · 1 activité", "Une autre"],
      ["boite", "Fait · 2 boîtes", "Rejouer"],
      ["whatsapp", "Fait", "Rejouer"],
      ["installer", "À faire · 3 étapes", null],
    ]);
  });

  it("tout joué : « Tous faits », le mot accordé", () => {
    const tous = lignes(PARCOURS.map((p) => etat(p.cle)));
    expect(bilanDesParcours(tous)).toMatchObject({
      aFaire: 0,
      part: 1,
      direReste: "Tous faits",
    });
    expect(bilanDesParcours([{ fait: true }, { fait: false }]).direFaits).toBe(
      "1 parcours fait",
    );
  });

  it("un parcours commencé et quitté reste à faire", () => {
    expect(lignes([etat("whatsapp", false)])[3]).toMatchObject({ fait: false });
  });

  it("une mise à jour ne se liste que pour un compte qui existait quand elle est annoncée", () => {
    const maj: Parcours = {
      cle: "nouveaute-de-decembre",
      nom: "Ce qui change en décembre",
      icone: "nouveaute",
      ecrans: 3,
      taille: "3 écrans",
      depuis: "2026-12-01",
    };
    const registre = [...PARCOURS, maj];
    expect(parcoursDuCompte({ creeLe: NE }, registre)).toContain(maj);
    expect(
      parcoursDuCompte({ creeLe: new Date("2026-12-05T00:00:00Z") }, registre),
    ).not.toContain(maj);
  });
});

describe("où chaque ligne mène", () => {
  it("un parcours s'ouvre, et sa croix ramène à la page des parcours", () => {
    const l = lignes([]);
    expect(l[0]!.href).toBe("/parcours/decouvrir?retour=%2Fparcours");
    expect(retourSur(LES_PARCOURS)).toBe(LES_PARCOURS);
  });

  it("rejouer « Relier une boîte e-mail », c'est en relier une de plus", () => {
    const l = lignes([], { ...RIEN, boites: ["contact@exemple.fr"] });
    expect(l[2]!.href).toBe("/parcours/boite?retour=%2Fparcours&nouvelle=1");
    // Pas encore reliée : le parcours, tel quel.
    expect(lignes([])[2]!.href).toBe("/parcours/boite?retour=%2Fparcours");
  });

  it("rend une ligne à faire en lien entier, une ligne faite avec son bouton", () => {
    const [aFaire] = lignes([]);
    const html = renderToStaticMarkup(
      createElement(LigneDeLaListe, { ligne: aFaire! }),
    );
    expect(html).toMatch(/^<a [^>]*href="\/parcours\/decouvrir\?retour=/);
    expect(html).toContain("À faire · 6 écrans");

    const [fait] = lignes([etat("decouvrir")]);
    const htmlFait = renderToStaticMarkup(
      createElement(LigneDeLaListe, { ligne: fait! }),
    );
    expect(htmlFait).toMatch(/^<div /);
    expect(htmlFait).toContain('aria-label="Rejouer : Découvrir Relvo"');
    expect(htmlFait).toContain(">Rejouer</a>");
  });

  it("rend le bilan : ce qui est fait en gras, ce qui reste à droite, une barre", () => {
    const html = renderToStaticMarkup(
      createElement(BilanDesParcoursEnTete, {
        bilan: bilanDesParcours(lignes([etat("decouvrir")])),
      }),
    );
    expect(html).toContain("<strong");
    expect(html).toContain("1 parcours fait");
    expect(html).toContain("sur 5");
    expect(html).toContain("4 à faire");
    expect(html).toContain('aria-valuenow="20"');
  });
});

describe("Paramètres y mène", () => {
  it("une ligne « Parcours », avant Assistant, qui garde l'onglet Paramètres allumé", () => {
    expect(ENTREES_PARAMETRES.map((e) => e.label)).toEqual([
      "Activités",
      "Contacts",
      "Bilan",
      "Parcours",
      "Assistant",
    ]);
    const parametres = DOCK_DROITE.find((p) => p.href === "/parametres")!;
    expect(parametres.ouvre(LES_PARCOURS)).toBe(true);
  });

  it("elle compte ce qui reste, en pastille — « Tous faits » sinon (planches `M-Menu`, `M-Menu-Alerte`)", () => {
    const chiffres = {
      activites: 3,
      boitesEmail: 6,
      whatsapp: true,
      boitesAReconnecter: 0,
      contacts: 128,
      groupes: 6,
    };
    const ligne = (aFaire: number) =>
      lignesDeParametres(false, chiffres, {
        aFaire,
        direReste: aFaire > 0 ? `${aFaire} à faire` : "Tous faits",
      }).find((l) => l.href === LES_PARCOURS)!;
    expect(ligne(2)).toMatchObject({
      dire: "2 à faire",
      reste: 2,
      alerte: false,
    });
    expect(ligne(0)).toMatchObject({ dire: "Tous faits", reste: null });
    // Aucune autre ligne ne porte de pastille.
    expect(
      lignesDeParametres(true, chiffres, { aFaire: 2, direReste: "2 à faire" })
        .filter((l) => l.reste != null)
        .map((l) => l.href),
    ).toEqual([LES_PARCOURS]);
    const page = lire("src/app/(shell)/(app)/parametres/page.tsx");
    expect(page).toContain("bilanDesParcours(parcours)");
    expect(page).toContain("ligne.reste != null");
  });
});

describe("chez Relvo, une ligne pour le prochain", () => {
  it("le premier qui reste, avec ce qu'il reste — et rien quand tout est joué", () => {
    const l = lignes([etat("decouvrir"), etat("activite"), etat("boite")]);
    expect(prochainParcours(l, "/relvo")).toMatchObject({
      href: "/parcours/whatsapp?retour=%2Frelvo",
      dire: "Parcours · 2 étapes · il vous en reste 2",
    });
    const dernier = lignes(
      PARCOURS.filter((p) => p.cle !== "installer").map((p) => etat(p.cle)),
    );
    expect(prochainParcours(dernier, "/relvo")?.dire).toBe(
      "Parcours · 3 étapes",
    );
    expect(
      prochainParcours(lignes(PARCOURS.map((p) => etat(p.cle))), "/relvo"),
    ).toBeNull();
  });

  it("elle se pose sous les demandes, hors de la pastille rouge, et ne se replie pas avec elles", () => {
    const source = lire("src/components/relvo-chat/relvo-demande.tsx");
    expect(source).toContain(
      "{parcours ? <LigneDeParcours parcours={parcours} /> : null}",
    );
    expect(source).toContain(
      "if (lignes.length === 0 && !parcours) return null;",
    );
    // La ligne repliée ne lit que les demandes.
    expect(source).toMatch(
      /export function DemandesRepliees\(\{ lignes \}: \{ lignes: LigneDeDemande\[\] \}\)/,
    );
    const page = lire("src/app/(shell)/relvo/page.tsx");
    expect(page).toContain(
      'prochainParcours(await parcoursDuCompte(db, account), "/relvo")',
    );
  });
});

describe("dans un échange, Relvo propose le parcours", () => {
  it("un outil le propose, pour ceux de la chaîne seulement, et sa description dit quand", () => {
    const outils = lire("src/server/ia/echange/outils.ts");
    expect(outils).toContain("propose_parcours: tool({");
    const proposes = outils
      .match(/export const PARCOURS_A_PROPOSER = \[([^\]]+)\]/)![1]!
      .match(/"([a-z-]+)"/g)!
      .map((m) => m.slice(1, -1));
    expect(proposes.sort()).toEqual(
      PARCOURS.filter((p) => !p.depuis)
        .map((p) => p.cle)
        .sort(),
    );
    expect(EN_COURS.propose_parcours).toBe("Je cherche le bon parcours");
    // La consigne commune n'en dit rien : chaque jeton du socle est payé par
    // tous les comptes, et la description de l'outil suffit (`eval:echange`,
    // cas E31 et E32).
    expect(lire("src/server/ia/produit/echange.ts")).not.toContain(
      "propose_parcours",
    );
    const cas = lire("scripts/evaluation/jeu/echange/cas.jsonl");
    expect(cas).toContain(
      '"outil":"propose_parcours","args":{"parcours":"whatsapp"}',
    );
    expect(cas).toContain(
      '"outil":"propose_parcours","args":{"parcours":"installer"}',
    );
  });

  it("la carte nomme le parcours, dit sa taille, et son bouton l'ouvre", () => {
    const html = renderToStaticMarkup(
      createElement(ParcoursPropose, {
        parcours: {
          nom: "Relier WhatsApp",
          icone: "whatsapp",
          dire: "Parcours · 2 étapes",
          href: "/parcours/whatsapp?retour=%2Frelvo",
          geste: COMMENCER,
        },
      }),
    );
    expect(html).toContain("Relier WhatsApp");
    expect(html).toContain("Parcours · 2 étapes");
    expect(html).toMatch(
      /<a [^>]*href="\/parcours\/whatsapp\?retour=%2Frelvo"[^>]*>Commencer<\/a>/,
    );
    expect(lire("src/components/relvo-chat/relvo-fil.tsx")).toContain(
      'case "parcours-propose":',
    );
  });
});
