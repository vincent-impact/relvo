import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  COULEURS_ACTIVITE_CSS,
  PREFIXE_COULEUR_ACTIVITE,
  couleurActivite,
} from "@/lib/activites";
import { FOLDER_COLORS, folderColorFromKey, folderVisual } from "@/lib/folders";

// LA PALETTE DES ACTIVITÉS EST TENUE PAR UN TEST (M36.11) : les clés que le
// domaine stocke, leur traduction côté rendu et les teintes de `globals.css`
// sont un seul inventaire. Une couleur ajoutée d'un côté seulement rendrait
// une activité sans couleur.

const css = readFileSync(resolve(__dirname, "../src/app/globals.css"), "utf8");

// Les clés du domaine, lues de sa SOURCE : importer `@relvo/db` ici ouvrirait
// une connexion à la base, et ce test n'en a pas.
const domaine = readFileSync(
  resolve(__dirname, "../../../packages/db/src/domain/activities.ts"),
  "utf8",
);
const COULEURS_ACTIVITE = [
  ...domaine
    .match(/export const COULEURS_ACTIVITE = \[([^\]]+)\]/)![1]!
    .matchAll(/"([a-z]+)"/g),
].map((m) => m[1]!);

describe("la palette des activités", () => {
  it("lit bien la palette du domaine", () => {
    expect(COULEURS_ACTIVITE.length).toBeGreaterThan(0);
  });

  it("traduit chaque clé du domaine, et aucune autre", () => {
    expect(Object.keys(COULEURS_ACTIVITE_CSS).sort()).toEqual(
      [...COULEURS_ACTIVITE].sort(),
    );
  });

  it("a une teinte dans globals.css pour chaque clé, et aucune teinte orpheline", () => {
    const teintes = [
      ...css.matchAll(/^\s*(--activite-[a-z]+):\s*#[0-9a-f]{6};/gm),
    ].map((m) => `var(${m[1]!})`);
    expect(teintes.sort()).toEqual(Object.values(COULEURS_ACTIVITE_CSS).sort());
    // Chaque teinte est aussi une couleur de Tailwind, sous le même nom.
    for (const teinte of teintes) {
      const nom = teinte.slice("var(--".length, -1);
      expect(css).toContain(`--color-${nom}: var(--${nom});`);
    }
  });

  it("n'a aucune teinte violette : le violet est à Relvo", () => {
    for (const [, hex] of css.matchAll(
      /--activite-[a-z]+:\s*(#[0-9a-f]{6});/g,
    )) {
      const [r, g, b] = [1, 3, 5].map((i) =>
        parseInt(hex!.slice(i, i + 2), 16),
      );
      // Un violet : du rouge et du bleu au-dessus du vert, le bleu en tête.
      expect(b! > r! && r! > g! + 20, `${hex} tire sur le violet`).toBe(false);
    }
  });

  it("rend null pour une clé qui n'est pas de la palette", () => {
    expect(couleurActivite("purple")).toBeNull();
    expect(couleurActivite(null)).toBeNull();
    expect(couleurActivite("toString")).toBeNull();
  });
});

describe("une ligne qui porte une couleur d'activité", () => {
  const cleProjetee = (cle: string) => `${PREFIXE_COULEUR_ACTIVITE}${cle}`;

  it("le rendu et le domaine marquent la clé d'une activité de la même façon", () => {
    const dossiers = readFileSync(
      resolve(__dirname, "../../../packages/db/src/domain/folders.ts"),
      "utf8",
    );
    expect(
      dossiers.match(/export const PREFIXE_COULEUR_ACTIVITE = "([^"]+)"/)?.[1],
    ).toBe(PREFIXE_COULEUR_ACTIVITE);
  });

  it("rend la teinte de l'activité pour chaque clé de sa palette", () => {
    for (const cle of COULEURS_ACTIVITE) {
      expect(folderVisual({ color: cleProjetee(cle) }).color, cle).toBe(
        couleurActivite(cle),
      );
    }
  });

  it("une clé commune aux deux palettes ne se confond pas : le rose d'une activité n'est pas celui d'un dossier", () => {
    const communes = FOLDER_COLORS.map((c) => c.key).filter((k) =>
      (COULEURS_ACTIVITE as readonly string[]).includes(k),
    );
    expect(communes).toContain("pink");
    for (const cle of communes) {
      expect(folderColorFromKey(cleProjetee(cle)), cle).toBe(
        couleurActivite(cle),
      );
      expect(folderColorFromKey(cle), cle).toBe(`var(--domaine-${cle})`);
    }
  });

  it("n'écrit jamais un texte à la couleur d'une activité", () => {
    expect(folderVisual({ color: cleProjetee("ochre") }).text).toBe(
      "var(--encre)",
    );
    expect(folderVisual({ color: cleProjetee("pink") }).text).toBe(
      "var(--encre)",
    );
    expect(folderVisual({ color: "red" }).text).toBe(
      "var(--domaine-red-texte)",
    );
  });
});
