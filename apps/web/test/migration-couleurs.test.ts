import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  COULEURS_DU_PASSAGE,
  COULEURS_PROCHES,
} from "@relvo/db/migration-regle";
import { describe, expect, it } from "vitest";
import { COULEURS_ACTIVITE_CSS } from "@/lib/activites";
import { FOLDER_COLORS } from "@/lib/folders";

// LA COULEUR LA PLUS PROCHE EST TENUE PAR UN TEST (M37.2) : à la migration, un
// dossier principal devient une activité à la couleur la plus proche de la
// sienne. Le domaine garde ce classement écrit ; il est recalculé ici depuis
// les teintes du rendu (`globals.css`), en distance perceptuelle. Une teinte
// retouchée d'un côté seulement ferait mentir le classement.

const css = readFileSync(resolve(__dirname, "../src/app/globals.css"), "utf8");

function teinte(variable: string): string {
  const m = css.match(new RegExp(`${variable}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`teinte introuvable : ${variable}`);
  return m[1]!;
}

/** Une teinte dans l'espace CIE L*a*b*, où une distance se lit comme un écart perçu. */
function lab(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const x = (r! * 0.4124 + g! * 0.3576 + b! * 0.1805) / 0.95047;
  const y = r! * 0.2126 + g! * 0.7152 + b! * 0.0722;
  const z = (r! * 0.0193 + g! * 0.1192 + b! * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const ecart = (a: string, b: string) => {
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

/** Les couleurs de l'ancien arbre : sa palette, plus les deux replis du rendu. */
const ANCIENNES = [...FOLDER_COLORS.map((c) => c.key), "orange", "neutre"];

describe("la couleur d'activité la plus proche d'une couleur de dossier", () => {
  it("le domaine classe chaque couleur de l'ancien arbre, et aucune autre", () => {
    expect(Object.keys(COULEURS_PROCHES).sort()).toEqual([...ANCIENNES].sort());
  });

  it.each(ANCIENNES)(
    "%s — le classement écrit est celui des teintes",
    (cle) => {
      const depart = teinte(`--domaine-${cle}`);
      // Parmi les couleurs du passage : la palette s'est élargie depuis, le
      // passage range comme il a été simulé.
      const recalcule = Object.entries(COULEURS_ACTIVITE_CSS)
        .filter(([activite]) =>
          (COULEURS_DU_PASSAGE as readonly string[]).includes(activite),
        )
        .map(([activite, variable]) => ({
          activite,
          ecart: ecart(depart, teinte(variable.match(/--activite-[a-z]+/)![0])),
        }))
        .sort((a, b) => a.ecart - b.ecart)
        .map((x) => x.activite);
      expect(COULEURS_PROCHES[cle]).toEqual(recalcule);
    },
  );
});
