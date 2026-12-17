// Génère les icônes de Relvo depuis le logo VECTORISÉ
// (`src/components/layout/relvo-logo.tsx`) — une seule source de vérité pour la
// forme ET la couleur : le violet est `--relvo`, lu dans `globals.css`.
//
//   pnpm icons  → public/relvo-icon-{48,96,192,512}.png, relvo-icon.png (256)
//                   la tuile violette aux coins arrondis, le logo blanc
//                 public/relvo-icon-maskable-{192,512}.png
//                   la même, à fond perdu : Android la découpe à sa forme
//                 public/apple-touch-icon.png (180, à fond perdu : iOS refuse
//                   la transparence, et arrondit lui-même)
//                 public/relvo-badge-96.png
//                   le logo seul, blanc sur transparent : la pastille d'une
//                   notification Android, qui n'en garde que la silhouette
//                 public/relvo-logo.svg (le disque, vectoriel)
//                 src/app/favicon.ico (le disque, 16 · 32 · 48)
//
// `sharp` n'est pas une dépendance du projet mais de Next (optionnelle) : on la
// prend là où pnpm la range (le store `.pnpm` à la racine du monorepo).
import { createRequire } from "node:module";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const require = createRequire(import.meta.url);
function loadSharp() {
  try {
    return require("sharp");
  } catch {
    const store = join(root, "..", "..", "node_modules", ".pnpm");
    const dir = readdirSync(store).find((d) => d.startsWith("sharp@"));
    if (!dir)
      throw new Error("sharp introuvable — `pnpm add -D sharp` dans apps/web");
    return require(join(store, dir, "node_modules", "sharp"));
  }
}
const sharp = loadSharp();

// --- couleur : le token --relvo de globals.css
const css = readFileSync(join(root, "src/app/globals.css"), "utf8");
const relvo = css.match(/--relvo:\s*(#[0-9a-fA-F]{6})/)?.[1];
if (!relvo) throw new Error("--relvo introuvable dans globals.css");
const blanc = "#ffffff";

// --- forme : les tracés du composant (on lit le source, pas de build TS)
const tsx = readFileSync(
  join(root, "src/components/layout/relvo-logo.tsx"),
  "utf8",
);
const lire = (cle) =>
  tsx
    .match(new RegExp(`${cle}:\\s*(?:"([^"]+)"|(\\d+))`))
    ?.slice(1)
    .find(Boolean);
const lettre = lire("lettre");
const trait = lire("trait");
const jambe = lire("jambe");
const etoile = lire("etoile");
const lisere = lire("lisere");
if (!lettre || !trait || !jambe || !etoile || !lisere)
  throw new Error("Tracés du logo introuvables dans relvo-logo.tsx");

// Le R et son étoile, dans une boîte de 100 : `encre` dessine, `fond` détache.
const trace = (encre, fond) => `
  <path d="${lettre}" fill="none" stroke="${encre}" stroke-width="${trait}" stroke-linejoin="miter"/>
  <polygon points="${jambe}" fill="${encre}"/>
  <path d="${etoile}" fill="${fond}" stroke="${fond}" stroke-width="${lisere}" stroke-linejoin="miter" stroke-miterlimit="6"/>
  <path d="${etoile}" fill="${encre}"/>`;

const svg = (taille, corps) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${taille ? ` width="${taille}" height="${taille}"` : ""}>${corps}\n</svg>`;

// Les quatre formes. Le rayon de la tuile est celui de la planche (20 sur 84).
const formes = {
  disque: `\n  <circle cx="50" cy="50" r="50" fill="${relvo}"/>${trace(blanc, relvo)}`,
  tuile: `\n  <rect width="100" height="100" rx="23.8" fill="${relvo}"/>${trace(blanc, relvo)}`,
  plein: `\n  <rect width="100" height="100" fill="${relvo}"/>${trace(blanc, relvo)}`,
  // La silhouette : le liseré devient un vide, découpé dans la lettre.
  silhouette: `
  <mask id="m"><rect width="100" height="100" fill="#fff"/><path d="${etoile}" fill="#000" stroke="#000" stroke-width="${lisere}" stroke-linejoin="miter" stroke-miterlimit="6"/></mask>
  <g mask="url(#m)"><path d="${lettre}" fill="none" stroke="${blanc}" stroke-width="${trait}" stroke-linejoin="miter"/><polygon points="${jambe}" fill="${blanc}"/></g>
  <path d="${etoile}" fill="${blanc}"/>`,
};

const png = (forme, taille) =>
  sharp(Buffer.from(svg(taille, formes[forme])))
    .resize(taille, taille)
    .png()
    .toBuffer();

const pub = (name) => join(root, "public", name);
const cibles = [
  ["relvo-icon.png", 256, "tuile"],
  ["relvo-icon-48.png", 48, "tuile"],
  ["relvo-icon-96.png", 96, "tuile"],
  ["relvo-icon-192.png", 192, "tuile"],
  ["relvo-icon-512.png", 512, "tuile"],
  ["relvo-icon-maskable-192.png", 192, "plein"],
  ["relvo-icon-maskable-512.png", 512, "plein"],
  ["apple-touch-icon.png", 180, "plein"],
  ["relvo-badge-96.png", 96, "silhouette"],
];
for (const [name, taille, forme] of cibles) {
  writeFileSync(pub(name), await png(forme, taille));
  console.log(`${name.padEnd(30)} ${taille}×${taille}  ${forme}`);
}

writeFileSync(pub("relvo-logo.svg"), `${svg(null, formes.disque)}\n`);
console.log(`${"relvo-logo.svg".padEnd(30)} vectoriel (${relvo})`);

// Le favicon : un conteneur ICO qui porte trois PNG — tous les navigateurs
// d'aujourd'hui le lisent.
const tailles = [16, 32, 48];
const images = await Promise.all(tailles.map((t) => png("disque", t)));
const entete = Buffer.alloc(6);
entete.writeUInt16LE(1, 2);
entete.writeUInt16LE(images.length, 4);
let decalage = 6 + 16 * images.length;
const entrees = images.map((image, i) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(tailles[i], 0);
  e.writeUInt8(tailles[i], 1);
  e.writeUInt16LE(1, 4);
  e.writeUInt16LE(32, 6);
  e.writeUInt32LE(image.length, 8);
  e.writeUInt32LE(decalage, 12);
  decalage += image.length;
  return e;
});
writeFileSync(
  join(root, "src/app/favicon.ico"),
  Buffer.concat([entete, ...entrees, ...images]),
);
console.log(`${"favicon.ico".padEnd(30)} ${tailles.join(" · ")}  disque`);
