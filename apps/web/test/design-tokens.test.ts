import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Le design system est tenu par un TEST, pas par la vigilance
// (conception/design-system/00-brief-da.md §8, 01-tokens.md). Ce qui est gardé :
//   1. l'INVENTAIRE : chaque famille de tokens que 01-tokens.md nomme existe
//      dans globals.css, sous le nom que la doc emploie ;
//   2. la MATIÈRE : une famille de police, un fond à trois halos, du verre ;
//   3. le CONTRASTE : un texte tient 4,5:1 sur les fonds où il a le droit de se
//      poser, un trait 3:1 ;
//   4. L'ANCIEN RENDU ne regagne pas de terrain : le nombre de fichiers qui le
//      lisent encore ne peut que baisser ;
//   5. AUCUNE couleur en dur dans un composant neuf.

const ROOT = resolve(import.meta.dirname, "..");
const css = readFileSync(join(ROOT, "src/app/globals.css"), "utf8");

// `:root` tient en deux blocs : le rendu, puis l'ancien rendu.
const MARQUE_ANCIEN = "L'ANCIEN RENDU ═";
const debutRoot = css.indexOf(":root {");
const debutAncien = css.indexOf(MARQUE_ANCIEN, debutRoot);
const finRoot = css.indexOf("\n}\n", debutAncien);
const rendu = css.slice(debutRoot, debutAncien);
const ancien = css.slice(debutAncien, finRoot);

const tokensAttendus = [
  // le violet de Relvo
  "--relvo",
  "--relvo-texte",
  "--nuit",
  "--relvo-pale",
  "--relvo-voile",
  "--relvo-filet",
  // l'encre et ses gris
  "--encre",
  "--encre-feuille",
  "--secondaire",
  "--discret",
  "--indication",
  "--contour",
  "--contour-doux",
  "--contour-clair",
  "--eteint",
  "--filet",
  "--filet-fort",
  "--filet-plein",
  "--fond-puce",
  "--blanc",
  // le fond et ses trois halos
  "--fond",
  "--halo-violet",
  "--halo-bleu",
  "--halo-peche",
  "--fond-halos",
  // le verre
  "--verre",
  "--verre-lisere",
  "--verre-flou",
  "--voile",
  // le bandeau
  "--bandeau-texte",
  "--bandeau-action",
  // les activités
  "--activite-sarcelle",
  "--activite-bleu",
  "--activite-ocre",
  "--activite-rose",
  "--activite-ardoise",
  "--activite-brun",
  "--activite-cyan",
  "--activite-olive",
  // les états
  "--urgent",
  "--urgent-texte",
  "--fait",
  "--fait-fond",
  "--fait-texte",
  "--attente-fond",
  "--attente-texte",
  "--vous-fond",
  "--vous-texte",
  // le Bilan
  "--bilan-pression",
  "--bilan-avance",
  "--bilan-etoile",
  // les dessins à main levée
  "--dessin-lilas",
  "--dessin-sable",
  "--dessin-papier",
  // les fichiers
  "--fichier-pdf",
  "--fichier-tableur",
  "--fichier-document",
  "--fichier-presentation",
  // les rayons comptés
  "--rayon-case",
  "--rayon-champ",
  "--rayon-bloc",
  "--rayon-ligne",
  "--rayon-carte",
  "--rayon-feuille",
  "--rayon-dock",
  "--rayon-pilule",
  // l'ombre
  "--ombre-souleve",
  // le chrome mobile
  "--dock-h",
  "--dock-marge",
  "--disque-relvo",
  "--bar-h",
  "--tab-h",
  // le mouvement : cinq durées, trois courbes
  "--dur-presse",
  "--dur-court",
  "--dur-moyen",
  "--dur-ecran",
  "--dur-accompagnement",
  "--courbe-sortie",
  "--courbe-deplacement",
  "--courbe-feuille",
];

const declare = (bloc: string, token: string) =>
  new RegExp(`(^|[\\s;])${token}\\s*:`, "m").test(bloc);

/** La valeur hexadécimale d'un token du rendu. */
function hex(token: string): string {
  const m = new RegExp(`(^|[\\s;])${token}:\\s*(#[0-9a-fA-F]{6})\\b`, "m").exec(
    rendu,
  );
  if (!m) throw new Error(`${token} n'a pas de valeur hexadécimale`);
  return m[2];
}

const canaux = (h: string) =>
  [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

function luminance(h: string): number {
  const [r, g, b] = canaux(h).map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [haut, bas] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (haut + 0.05) / (bas + 0.05);
}

/** Une couleur posée à `part` sur un fond : ce que l'œil reçoit. */
function pose(dessus: string, fond: string, part: number): string {
  const [d, f] = [canaux(dessus), canaux(fond)];
  return `#${d
    .map((c, i) =>
      Math.round((c * part + f[i] * (1 - part)) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

describe("design tokens — l'inventaire de 01-tokens.md", () => {
  it("déclare chaque token que la doc nomme, dans le rendu et pas dans l'ancien", () => {
    expect(debutAncien, "le bloc de l'ancien rendu est balisé").toBeGreaterThan(
      debutRoot,
    );
    expect(tokensAttendus.filter((t) => !declare(rendu, t))).toEqual([]);
    expect(tokensAttendus.filter((t) => declare(ancien, t))).toEqual([]);
  });

  it("expose la matière en utilitaires : verre, fond, chiffre, libellé", () => {
    for (const cls of [
      ".verre",
      ".fond-halos",
      ".chiffre",
      ".libelle",
      ".pressable:active",
      // le mouvement : les primitives et le mode réduit
      "@keyframes apparait",
      "@keyframes entre-ecran",
      "@keyframes arrive",
      ".apparait",
      ".apparait-liste",
      ".entre-ecran",
      ".arrive",
      ".respire",
      "@media (prefers-reduced-motion: reduce)",
    ]) {
      expect(css, cls).toContain(cls);
    }
  });

  it("fait partir les transitions de Tailwind sur les tokens", () => {
    expect(css).toMatch(/--default-transition-duration:\s*var\(--dur-court\)/);
    expect(css).toMatch(
      /--default-transition-timing-function:\s*var\(--courbe-sortie\)/,
    );
  });

  it("tient la matière du rendu : un fond à trois halos, du verre flouté", () => {
    expect(css).not.toMatch(/--font-geist/);
    expect(css).not.toMatch(/feTurbulence/);
    // le fond uni est le lilas clair ; les trois halos sont posés par le cadre
    // de l'écran et par sa zone de défilement
    expect(css).toMatch(/--background:\s*var\(--fond\)/);
    expect(css).toMatch(
      /\.fond-halos\s*\{\s*background:\s*var\(--fond-halos\);\s*\}/,
    );
    for (const cadre of ["mobile-frame.tsx", "screen.tsx"]) {
      expect(
        readFileSync(join(ROOT, "src/components/layout", cadre), "utf8"),
        cadre,
      ).toMatch(/"fond-halos[ "]/);
    }
    for (const halo of ["--halo-violet", "--halo-bleu", "--halo-peche"]) {
      expect(/--fond-halos:[^;]+;/.exec(rendu)?.[0], halo).toContain(
        `var(${halo})`,
      );
    }
    // le verre : un fond translucide, un liseré, et le flou — les deux écritures
    const verre = /\.verre\s*\{[^}]*\}/.exec(css)?.[0] ?? "";
    expect(verre).toMatch(/background:\s*var\(--verre\)/);
    expect(verre).toMatch(/border:\s*1px solid var\(--verre-lisere\)/);
    expect(verre).toMatch(
      /-webkit-backdrop-filter:\s*blur\(var\(--verre-flou\)\)/,
    );
    expect(verre).toMatch(/[^-]backdrop-filter:\s*blur\(var\(--verre-flou\)\)/);
    // le verre ne porte pas d'ombre
    expect(verre).not.toMatch(/box-shadow/);
    // une couleur d'activité n'est jamais le violet de Relvo
    for (const a of ["sarcelle", "rose", "bleu"]) {
      expect(hex(`--activite-${a}`).toLowerCase()).not.toBe(hex("--relvo"));
    }
  });

  it("charge une seule famille pour l'application", () => {
    const fonts = readFileSync(join(ROOT, "src/app/fonts.ts"), "utf8");
    expect(fonts).toMatch(/export const fontClassNames = manrope\.variable;/);
    expect(fonts).not.toMatch(/Geist/);
    for (const role of ["sans", "heading", "numeric"]) {
      expect(css).toMatch(
        new RegExp(`--font-${role}:\\s*var\\(--font-manrope\\)`),
      );
    }
  });
});

describe("design tokens — le contraste", () => {
  // Le verre posé sur chacun des trois halos : le fond le plus teinté qu'un
  // texte puisse rencontrer sous une carte.
  const halos = ["--halo-violet", "--halo-bleu", "--halo-peche"].map(hex);
  const blanc = hex("--blanc");
  const verres = halos.map((h) => pose(blanc, h, 0.55));
  const partout = [hex("--fond"), ...halos, ...verres, blanc];

  it("un texte tient 4,5:1 sur les fonds où il a le droit de se poser", () => {
    const cas: [string, string[]][] = [
      // l'encre, le secondaire, un lien, le rouge : partout
      ["--encre", partout],
      ["--encre-feuille", partout],
      ["--secondaire", partout],
      ["--relvo-texte", partout],
      ["--urgent", partout],
      ["--urgent-texte", partout],
      // une précision : sur le verre et le blanc, jamais à nu sur un halo
      ["--discret", [...verres, blanc]],
      // un texte d'exemple : dans un champ blanc
      ["--indication", [blanc]],
      // un lien sur un fond violet pâle
      ["--relvo-texte", [hex("--relvo-pale"), hex("--relvo-voile")]],
      // une étiquette d'état : son texte sur son fond
      ["--fait-texte", [hex("--fait-fond")]],
      ["--attente-texte", [hex("--attente-fond")]],
      ["--vous-texte", [hex("--vous-fond")]],
    ];
    const faibles = cas.flatMap(([texte, fonds]) =>
      fonds
        .filter((f) => contraste(hex(texte), f) < 4.5)
        .map(
          (f) => `${texte} sur ${f} : ${contraste(hex(texte), f).toFixed(2)}`,
        ),
    );
    expect(faibles).toEqual([]);
  });

  it("le blanc tient 4,5:1 sur une action pleine", () => {
    for (const plein of ["--relvo", "--urgent"]) {
      expect(contraste(blanc, hex(plein)), plein).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("un trait tient 3:1 sur le fond et sur le blanc", () => {
    for (const fond of [hex("--fond"), blanc]) {
      expect(contraste(hex("--contour"), fond)).toBeGreaterThanOrEqual(3);
    }
  });
});

// L'ancien rendu — le ciel, les domaines, le noir du dock — vit encore dans les
// écrans pas reconstruits. Ses tokens sont ceux que `:root` déclare sous sa
// marque. Le cliquet : le nombre de fichiers qui en lisent un ne peut que
// baisser ; quand il baisse, on abaisse le plafond dans le même commit.
const ANCIEN_RENDU_FICHIERS_MAX = 45;

describe("design tokens — l'ancien rendu ne regagne pas de terrain", () => {
  it("le nombre de fichiers qui lisent un token de l'ancien rendu ne monte pas", () => {
    const anciens = [...ancien.matchAll(/(?:^|[\s;])(--[a-z0-9-]+)\s*:/gm)].map(
      (m) => m[1],
    );
    expect(anciens.length).toBeGreaterThan(0);
    const lit = new RegExp(
      `(${anciens.map((a) => a.replace(/-/g, "\\-")).join("|")})(?![a-z0-9-])`,
    );
    const lecteurs = [...fichiersSource(join(ROOT, "src"))]
      .filter((p) => !p.endsWith("globals.css"))
      .filter((p) => lit.test(readFileSync(p, "utf8")));
    expect(
      lecteurs.length,
      "plus haut : un fichier de plus lit l'ancien rendu ; plus bas : il a reculé, abaisser le plafond",
    ).toBe(ANCIEN_RENDU_FICHIERS_MAX);
  });
});

// Fichiers qui portent ENCORE une couleur en dur. Le cliquet : un fichier qui
// s'en débarrasse se retire d'ici ; un fichier neuf ne s'y ajoute pas. Les
// exceptions durables sont nommées avec leur raison.
const EXCEPTIONS_DURABLES = new Set([
  "src/components/layout/relvo-logo.tsx", // le logo est une marque : ses blancs sont les siens
  "src/app/(public)/site/site.module.css", // le site (M24.10), lu hors de l'application : ses tokens scopés et son mode sombre
  "src/components/auth/google-button.tsx", // les couleurs du G sont celles de Google
  "src/app/manifest.ts", // le manifeste PWA est lu hors CSS
  "src/app/(shell)/layout.tsx", // themeColor, lu hors CSS
  "src/lib/email.ts", // HTML d'e-mail sortant : aucune feuille de style de l'app n'y est chargée
  "src/components/conversations/email-html-frame.tsx", // feuille injectée dans l'iframe isolée d'un e-mail reçu : les variables de l'app n'y existent pas
]);
const RESTE_A_MIGRER: string[] = [];

function* fichiersSource(dir: string): Generator<string> {
  for (const nom of readdirSync(dir)) {
    const p = join(dir, nom);
    if (statSync(p).isDirectory()) yield* fichiersSource(p);
    else if (/\.(tsx?|css)$/.test(nom) && !/\.test\.tsx?$/.test(nom)) yield p;
  }
}

// Les GLYPHES que lucide a le droit de fournir : ce qui EST un trait (chevron,
// croix, plus, coche, flèches, loader). Tout pictogramme vient de
// components/shared/picto.tsx (Phosphor, graisse « fill ») — « icônes pleines »,
// socle verrouillé par le dirigeant (00-brief-da §5). Les primitives du
// registre (components/ui) gardent leurs icônes.
const GLYPHES_LUCIDE = new Set([
  "ArrowRight",
  "Check",
  "ChevronDown",
  "ChevronLeft",
  "ChevronRight",
  "ChevronUp",
  "ListFilter",
  "Loader2",
  "Loader2Icon",
  "Menu",
  "Plus",
  "RefreshCw",
  "RotateCcw",
  "RotateCw",
  "Search",
  "X",
]);

describe("design tokens — icônes pleines", () => {
  it("lucide ne fournit que des glyphes, les pictogrammes viennent de picto.tsx", () => {
    const fautifs: string[] = [];
    for (const p of fichiersSource(join(ROOT, "src"))) {
      if (p.includes("/components/ui/")) continue;
      const src = readFileSync(p, "utf8");
      for (const m of src.matchAll(
        /import (?:type )?\{([^}]*)\} from "lucide-react"/g,
      )) {
        for (const raw of m[1].split(",")) {
          const nom = raw.replace(/^\s*type\s+/, "").trim();
          if (nom && !GLYPHES_LUCIDE.has(nom))
            fautifs.push(`${relative(ROOT, p)} : ${nom}`);
        }
      }
    }
    expect(fautifs, "pictogramme lucide — passer par shared/picto.tsx").toEqual(
      [],
    );
  });

  it("chaque pictogramme est rendu en graisse pleine", () => {
    const picto = readFileSync(
      join(ROOT, "src/components/shared/picto.tsx"),
      "utf8",
    );
    expect(picto).toMatch(/weight="fill"/);
    expect(picto).toMatch(/@phosphor-icons\/react\/dist\/ssr/);
  });
});

describe("design tokens — aucune couleur en dur dans un composant", () => {
  it("le cliquet des fichiers à migrer ne s'allonge pas", () => {
    const hex = /#[0-9a-fA-F]{6}\b/;
    const porteurs = [...fichiersSource(join(ROOT, "src"))]
      .filter((p) => !p.endsWith("globals.css"))
      .filter((p) => hex.test(readFileSync(p, "utf8")))
      .map((p) => relative(ROOT, p))
      .filter((p) => !EXCEPTIONS_DURABLES.has(p))
      .sort();
    const nouveaux = porteurs.filter((p) => !RESTE_A_MIGRER.includes(p));
    expect(nouveaux, "nouveau fichier avec une couleur en dur").toEqual([]);
    const migres = RESTE_A_MIGRER.filter((p) => !porteurs.includes(p));
    expect(migres, "fichiers migrés : les retirer de RESTE_A_MIGRER").toEqual(
      [],
    );
  });
});

// Le mouvement est tenu par ses tokens (01-tokens.md, « Le mouvement ») :
// aucune durée ni courbe littérale dans un composant, jamais `transition-all`
// (on nomme ce qui bouge), jamais `ease-in` sur une interface (elle démarre
// lentement, au moment où l'œil regarde). Les primitives du registre sont
// adaptées au thème comme les autres : elles ne font pas exception.
describe("design tokens — le mouvement passe par les tokens", () => {
  it("aucune durée, courbe ou transition-all littérale dans un composant", () => {
    const fautifs: string[] = [];
    const motifs: [RegExp, string][] = [
      [/\btransition-all\b/, "transition-all : nommer les propriétés"],
      [/\bduration-\d+\b/, "duration-N : duration-(--dur-*)"],
      [/\bease-in-out\b/, "ease-in-out : ease-deplacement ou ease-feuille"],
      [/\bease-in\b/, "ease-in : ease-sortie"],
      [
        /\banimate-(bounce|ping)\b/,
        "animate-bounce/ping : .respire ou .arrive",
      ],
      [
        /(transition|animation[A-Za-z]*)\s*[:=]\s*[`"'][^`"']*\d+m?s\b/,
        "durée en millisecondes dans un style : var(--dur-*)",
      ],
    ];
    for (const p of fichiersSource(join(ROOT, "src"))) {
      if (p.endsWith("globals.css")) continue;
      const src = readFileSync(p, "utf8");
      for (const [re, raison] of motifs) {
        if (re.test(src)) fautifs.push(`${relative(ROOT, p)} : ${raison}`);
      }
    }
    expect(fautifs).toEqual([]);
  });
});
