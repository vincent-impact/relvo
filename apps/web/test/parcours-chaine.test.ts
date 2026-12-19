import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PremiereBoite } from "@/components/home/premiere-boite";
import {
  MOTS_DE_LA_PREMIERE_BOITE as MOTS,
  premiereOuverture,
} from "@/lib/accueil";
import {
  type EtatDeParcours,
  PARCOURS,
  parcoursAOuvrir,
  parcoursSuivant,
} from "@/lib/parcours";
import {
  bilanDesParcours,
  lignesDesParcours,
  prochainParcours,
} from "@/lib/parcours-liste";

// LA CHAÎNE DES PARCOURS (M46.11, planches `B-Plus-Tard`, `B-Accueil-Lecture`)
// — Découvrir › Créer une activité › Relier › Installer. Relvo n'ouvre que le
// premier ; les autres restent PROPOSÉS tant qu'ils ne sont pas joués : à la
// fin de chacun, chez Relvo, dans Paramètres — et, tant que rien n'est relié,
// sur l'accueil (M38.11).

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const NE = new Date("2026-11-01T08:00:00Z");
const FAIT = new Date("2026-12-19T09:00:00Z");
const fait = (cle: string): EtatDeParcours => ({
  cle,
  etape: 0,
  brouillon: null,
  proposeLe: FAIT,
  faitLe: FAIT,
});
const RIEN = { activites: 0, boites: [], whatsapp: false };

describe("la chaîne", () => {
  it("découvrir, créer une activité, relier ses messageries, installer — dans cet ordre", () => {
    expect(PARCOURS.filter((p) => !p.depuis).map((p) => p.cle)).toEqual([
      "decouvrir",
      "activite",
      "boite",
      "whatsapp",
      "installer",
    ]);
  });

  it("chaque parcours propose le suivant qui reste, en sautant ce qui est fait", () => {
    expect(parcoursSuivant("decouvrir", [])?.cle).toBe("activite");
    expect(parcoursSuivant("activite", [])?.cle).toBe("boite");
    expect(parcoursSuivant("boite", [fait("whatsapp")])?.cle).toBe("installer");
    expect(parcoursSuivant("installer", [])).toBeNull();
  });

  it("Relvo n'en ouvre qu'un de lui-même ; « plus tard » ne le fait pas revenir en force", () => {
    expect(parcoursAOuvrir({ creeLe: NE }, [])?.cle).toBe("decouvrir");
    // Ouvert une fois, quitté sans le finir : plus rien ne s'impose.
    expect(
      parcoursAOuvrir({ creeLe: NE }, [{ ...fait("decouvrir"), faitLe: null }]),
    ).toBeNull();
  });

  it("ce qui reste se propose jusqu'au dernier : chez Relvo et dans Paramètres", () => {
    // Un compte né avec les activités : la chaîne, sans la mise à jour du passage.
    const chaine = PARCOURS.filter((p) => !p.depuis);
    let joues: EtatDeParcours[] = [];
    for (const p of chaine) {
      const lignes = lignesDesParcours({ creeLe: NE }, joues, RIEN);
      expect(prochainParcours(lignes, "/relvo")?.parcours.cle).toBe(p.cle);
      expect(bilanDesParcours(lignes).aFaire).toBe(
        chaine.length - joues.length,
      );
      joues = [...joues, fait(p.cle)];
    }
    const tous = lignesDesParcours({ creeLe: NE }, joues, RIEN);
    expect(prochainParcours(tous, "/relvo")).toBeNull();
    expect(bilanDesParcours(tous).direReste).toBe("Tous faits");
  });
});

describe("l'accueil, tant que rien n'est relié (M38.11)", () => {
  it("la carte tient la place des listes quand rien n'est relié et que rien n'est à faire", () => {
    expect(premiereOuverture({ relie: false, taches: 0 })).toBe(true);
    // Une tâche posée à la main : l'accueil est la page des tâches.
    expect(premiereOuverture({ relie: false, taches: 1 })).toBe(false);
    // Une boîte reliée et rien à faire : c'est une journée calme, pas un début.
    expect(premiereOuverture({ relie: true, taches: 0 })).toBe(false);
  });

  it("elle lance les deux parcours, dont la croix ramène à l'accueil", () => {
    const html = renderToStaticMarkup(createElement(PremiereBoite));
    expect(html).toContain(MOTS.titre);
    expect(html).toMatch(
      /<a [^>]*href="\/parcours\/boite"[^>]*>.*Relier une boîte e-mail<\/a>/,
    );
    expect(html).toMatch(
      /<a [^>]*href="\/parcours\/whatsapp"[^>]*>.*Relier WhatsApp<\/a>/,
    );
    // Le dessin : des messages, et les tâches que Relvo en tire.
    for (const m of MOTS.dessin.messages) expect(html).toContain(m.de);
    for (const t of MOTS.dessin.taches) expect(html).toContain(t.quoi);
  });

  it("les cases restent, à zéro ; la page ne demande ce qui est relié que si rien n'est à faire", () => {
    const ecran = lire("src/components/home/accueil-taches.tsx");
    expect(ecran).toContain("{premiere ? <PremiereBoite /> : null}");
    expect(ecran).toContain("<CasesDeTaches");
    const page = lire("src/app/(shell)/(app)/page.tsx");
    expect(page).toMatch(/taches > 0 \? null : await messageriesReliees\(/);
    expect(page).toContain("premiereOuverture({");
  });
});

describe("pendant une lecture (planche `B-Accueil-Lecture`)", () => {
  it("l'accueil n'en montre rien : c'est le disque du dock qui respire", () => {
    const page = lire("src/app/(shell)/(app)/page.tsx");
    expect(page).not.toMatch(/Catchup|catchup|LectureVivante/);
    const layout = lire("src/app/(shell)/(app)/layout.tsx");
    expect(layout).toContain("countActiveCatchups(db)");
    expect(layout).toContain("reading={lecturesActives > 0}");
  });
});
