import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FondMotifs, MOTIFS } from "@/components/shared/fond-motifs";

// Le fond à motifs (M35.8) : l'icône de l'onglet ouvert, répétée en gris très
// clair derrière le contenu, presque absente en haut de page. Deux écrans
// seulement le portent.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

const rendre = (motif: keyof typeof MOTIFS) =>
  renderToStaticMarkup(
    createElement(
      FondMotifs,
      { motif },
      createElement("main", { className: "relative" }, "le contenu"),
    ),
  );

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    return /\.tsx$/.test(nom) ? [chemin] : [];
  });
}

describe("le fond à motifs — son dessin", () => {
  it("a un motif par onglet : tâches, conversations, documents, sujets", () => {
    expect(Object.keys(MOTIFS).sort()).toEqual([
      "conversations",
      "documents",
      "sujets",
      "taches",
    ]);
  });

  for (const motif of Object.keys(MOTIFS) as (keyof typeof MOTIFS)[]) {
    it(`${motif} : l'icône en quinconce, penchée, à peine visible, hors du lecteur d'écran`, () => {
      const html = rendre(motif);
      expect(html).toMatch(
        new RegExp(`<svg aria-hidden="true" data-motif="${motif}"`),
      );
      expect(html).toContain("pointer-events-none");
      // la trame : un carreau penché, deux fois l'icône de l'onglet
      expect(html).toContain('patternTransform="rotate(-12)"');
      expect(html.split(`d="${MOTIFS[motif]}"`)).toHaveLength(3);
      // un trait fin, à 6 % de l'encre : il ne gêne aucune lecture
      expect(html).toContain('stroke="currentColor"');
      expect(html).toContain('stroke-opacity="0.06"');
      expect(html).toContain("text-encre");
      expect(html).not.toContain('fill="currentColor"');
    });
  }

  it("s'efface en haut de page : rien, presque rien au tiers, tout aux six dixièmes", () => {
    const html = rendre("taches");
    const arrets = [
      ...html.matchAll(/offset="([\d.]+)"[^>]*stop-opacity="([\d.]+)"/g),
    ].map((m) => [Number(m[1]), Number(m[2])]);
    expect(arrets).toEqual([
      [0, 0],
      [0.3, 0.08],
      [0.6, 1],
    ]);
    expect(html).toMatch(/<rect[^>]*mask="url\(#[^)]+\)"/);
  });

  it("ne défile pas : il se cale sur le bas de l'écran, à sa hauteur, et le contenu passe devant", () => {
    const html = rendre("taches");
    // le cadre prend la place de la zone de défilement, porte le fond opaque
    // et coupe ce qui dépasse sous un en-tête fixe
    expect(html).toMatch(
      /^<div class="fond-halos relative flex min-h-0 flex-1 flex-col overflow-hidden">/,
    );
    expect(html).toMatch(/absolute bottom-0 left-0 w-full/);
    expect(html).toContain("height:var(--app-height, 100dvh)");
    // la zone de défilement vient après le dessin, donc devant lui
    expect(html).toMatch(
      /<\/svg><main class="relative">le contenu<\/main><\/div>$/,
    );
    // … et elle est transparente : sinon son fond couvrirait le motif
    const fiche = lire("src/components/layout/fiche-defilante.tsx");
    expect(/<main\s+className="([^"]+)"/.exec(fiche)?.[1]).toMatch(
      /\brelative\b/,
    );
    expect(/<main\s+className="([^"]+)"/.exec(fiche)?.[1]).not.toMatch(
      /fond-halos|bg-/,
    );
  });
});

describe("le fond à motifs — où il vit", () => {
  it("suit l'onglet ouvert sur la fiche d'un sujet et la page d'une conversation", () => {
    const fiche = lire("src/components/subject/subject-body.tsx");
    expect(fiche).toMatch(/informations: "taches"/);
    expect(fiche).toMatch(/conversations: "conversations"/);
    expect(fiche).toMatch(/documents: "documents"/);
    expect(fiche).toContain("motif={MOTIF_DE_L_ONGLET[tab]}");
    expect(fiche).toContain("<FicheDefilante");

    const conversation = lire(
      "src/components/conversations/conversation-detail.tsx",
    );
    expect(conversation).toMatch(
      /motif=\{\s*onglet === "fil"\s*\? "conversations"\s*: onglet === "taches"\s*\? "taches"\s*: "sujets"\s*\}/,
    );
  });

  it("ne se pose nulle part ailleurs", () => {
    const porteurs = fichiers(join(ROOT, "src"))
      .filter((f) => /<FondMotifs\b|\smotif=\{/.test(readFileSync(f, "utf8")))
      .map((f) => f.slice(ROOT.length + 1))
      .sort();
    // les deux écrans à onglets le demandent ; un seul composant le pose
    expect(porteurs).toEqual([
      "src/components/conversations/conversation-detail.tsx",
      "src/components/layout/fiche-defilante.tsx",
      "src/components/subject/subject-body.tsx",
    ]);
  });
});
