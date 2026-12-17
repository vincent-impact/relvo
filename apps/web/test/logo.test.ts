import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  RELVO_LOGO,
  RelvoEtoile,
  RelvoLogo,
} from "@/components/layout/relvo-logo";
import manifest from "@/app/manifest";

// Le logo retenu (M35.6) : un R entier, une étoile à cinq branches sur son coin,
// un liseré de la couleur du fond. Un seul tracé, dans un seul fichier — les
// écrans, les icônes de l'application et le favicon en découlent tous.

const ROOT = join(__dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    return /\.(tsx?|css|mjs|js)$/.test(nom) ? [chemin] : [];
  });
}

describe("le logo — son dessin", () => {
  it("garde le R entier et pose l'étoile sur son coin supérieur gauche", () => {
    // le fût part du bas, monte, et la boucle revient sur lui : une seule lettre
    expect(RELVO_LOGO.lettre).toBe("M38 76V31H55A12.5 12.5 0 0 1 55 56H38");
    // cinq branches : dix sommets
    expect(RELVO_LOGO.etoile.match(/[ML]/g)).toHaveLength(10);
    // l'étoile est centrée sur l'angle du R (38, 31), à un rien près
    const points = [...RELVO_LOGO.etoile.matchAll(/([\d.]+),([\d.]+)/g)].map(
      (m) => [Number(m[1]), Number(m[2])] as const,
    );
    const cx = points.reduce((s, p) => s + p[0], 0) / points.length;
    const cy = points.reduce((s, p) => s + p[1], 0) / points.length;
    expect(Math.abs(cx - 37)).toBeLessThan(1);
    expect(Math.abs(cy - 30)).toBeLessThan(1.5);
  });

  it("détache l'étoile par un liseré de la couleur du fond, jamais en entamant la lettre", () => {
    const plein = renderToStaticMarkup(
      createElement(RelvoLogo, { className: "text-relvo" }),
    );
    // le disque porte la couleur ; le logo est blanc ; le liseré reprend le disque
    expect(plein).toContain(
      '<circle cx="50" cy="50" r="50" fill="currentColor"',
    );
    expect(plein).toMatch(/<path d="M38 76[^"]*" fill="none" stroke="#ffffff"/);
    expect(plein).toMatch(
      /<path d="M37\.00[^"]*" fill="currentColor" stroke="currentColor" stroke-width="6"/,
    );
    // le liseré est dessiné AVANT l'étoile, qui reste entière par-dessus
    expect(plein.indexOf('stroke-width="6"')).toBeLessThan(
      plein.lastIndexOf('fill="#ffffff"'),
    );

    const clair = renderToStaticMarkup(
      createElement(RelvoLogo, {
        variant: "inverted",
        className: "text-relvo",
      }),
    );
    expect(clair).toContain('<circle cx="50" cy="50" r="50" fill="#ffffff"');
    expect(clair).toMatch(
      /<path d="M38 76[^"]*" fill="none" stroke="currentColor"/,
    );
    expect(clair).toMatch(/fill="#ffffff" stroke="#ffffff" stroke-width="6"/);
  });

  it("se nomme pour un lecteur d'écran, ou se tait quand un mot le dit déjà", () => {
    expect(renderToStaticMarkup(createElement(RelvoLogo))).toContain(
      'role="img" aria-label="Relvo"',
    );
    const muet = renderToStaticMarkup(createElement(RelvoLogo, { title: "" }));
    expect(muet).toContain('aria-hidden="true"');
    expect(muet).not.toContain("role=");
    expect(renderToStaticMarkup(createElement(RelvoEtoile))).toContain(
      'aria-hidden="true"',
    );
  });
});

describe("le logo — partout le même", () => {
  const sources = fichiers(join(ROOT, "src")).map((f) => ({
    chemin: f.slice(ROOT.length + 1),
    texte: readFileSync(f, "utf8"),
  }));

  it("ne laisse dans l'application ni l'ancien logo ni un « R » tapé au clavier", () => {
    const ancien = sources.filter(
      (s) =>
        // l'éclat à quatre branches, ses tracés, sa boîte
        /RELVO_LOGO_PATHS|M250 130|116 104 296 296/.test(s.texte) ||
        // une lettre tapée à la place du logo
        /letter:\s*"R"/.test(s.texte),
    );
    expect(ancien.map((s) => s.chemin)).toEqual([]);
  });

  it("ne dessine le tracé qu'à un endroit", () => {
    const porteurs = sources.filter((s) => s.texte.includes("M38 76V31"));
    expect(porteurs.map((s) => s.chemin)).toEqual([
      "src/components/layout/relvo-logo.tsx",
    ]);
  });

  it("ne pose pas le logo entier sous 20 px : l'étoile seule y signe", () => {
    const petits = sources.flatMap((s) =>
      [...s.texte.matchAll(/<RelvoLogo\b[^>]*?size=\{(\d+)\}/g)]
        .filter((m) => Number(m[1]) < 20)
        .map((m) => `${s.chemin} (${m[1]} px)`),
    );
    expect(petits).toEqual([]);
  });

  it("porte le logo sur le disque du dock", () => {
    const dock = lire("src/components/layout/relvo-dock-button.tsx");
    expect(dock).toContain("<RelvoLogoTrace");
    expect(dock).toContain('viewBox="0 0 100 100"');
  });
});

describe("le logo — les icônes de l'application", () => {
  it("génère tout depuis le tracé du composant", () => {
    const script = lire("scripts/generate-icons.mjs");
    expect(script).toContain("src/components/layout/relvo-logo.tsx");
    expect(script).not.toMatch(/M38 76|M37\.00/);
    // le vectoriel publié porte exactement ce tracé, et le violet du token
    const svg = lire("public/relvo-logo.svg");
    expect(svg).toContain(`d="${RELVO_LOGO.lettre}"`);
    expect(svg).toContain(`d="${RELVO_LOGO.etoile}"`);
    expect(svg).toContain(`points="${RELVO_LOGO.jambe}"`);
    const violet = /--relvo:\s*(#[0-9a-f]{6})/i.exec(
      lire("src/app/globals.css"),
    )?.[1];
    expect(svg).toContain(`fill="${violet}"`);
  });

  it("donne au manifeste la tuile et sa version à fond perdu, aux deux tailles", () => {
    const icones = manifest().icons ?? [];
    for (const taille of ["192x192", "512x512"]) {
      const deTaille = icones.filter((i) => i.sizes === taille);
      expect(deTaille.map((i) => i.purpose ?? "any").sort(), taille).toEqual([
        "any",
        "maskable",
      ]);
    }
    for (const icone of icones) {
      expect(
        statSync(join(ROOT, "public", icone.src)).size,
        icone.src,
      ).toBeGreaterThan(500);
    }
  });

  it("donne à la notification une pastille en silhouette, pas la tuile", () => {
    const sw = lire("public/sw.js");
    expect(sw).toContain('badge: "/relvo-badge-96.png"');
    expect(
      statSync(join(ROOT, "public/relvo-badge-96.png")).size,
    ).toBeGreaterThan(300);
  });
});
