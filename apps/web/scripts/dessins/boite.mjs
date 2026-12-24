// Les dessins de « Relier une boîte e-mail » (M46.5) : les trois étapes de son
// premier écran, une vignette chacune, et le tutoriel qui annonce les
// captures de Google. À la manière des planches (`main-levee.mjs`).
//
//   node scripts/dessins/boite.mjs   → src/components/parcours/dessins/boite.ts
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { fichierDeDessins, main } from "./main-levee.mjs";

const LILAS = "var(--dessin-lilas)";
const BLANC = "var(--blanc)";
const RELVO = "var(--relvo)";

/** 1 — la boîte se connecte à Relvo : une enveloppe, une flèche, son disque. */
function connecter() {
  const m = main(4611);
  return {
    nom: "BOITE_CONNECTER",
    quoi: "Étape 1 : la boîte e-mail se connecte à Relvo.",
    dire: "Une enveloppe reliée à Relvo par une flèche.",
    cadre: "0 0 112 84",
    logo: { x: 70, y: 24, taille: 38 },
    trace: [
      m.enveloppe(6, 26, 46, 32),
      m.fleche([50, 20], [58, 8], [74, 8], [82, 20]),
    ],
  };
}

/** 2 — deux semaines de courrier : un calendrier, deux rangées lues. */
function lire() {
  const m = main(4612);
  const cases = [];
  for (let rang = 0; rang < 2; rang++) {
    for (let jour = 0; jour < 5; jour++) {
      const x = 27 + jour * 12.4;
      const y = 39 + rang * 15;
      cases.push(
        m.rond(x, y, 8.5, 8.5, 2.6, {
          fond: LILAS,
          decale: 0,
          trait: 1.6,
          tremble: 0.3,
        }),
      );
    }
  }
  return {
    nom: "BOITE_LIRE",
    quoi: "Étape 2 : Relvo lit les deux dernières semaines.",
    dire: "Un calendrier dont deux semaines sont lues.",
    cadre: "0 0 112 84",
    trace: [
      m.rond(18, 12, 76, 62, 7, { fond: BLANC }),
      m.poly(
        [
          [19, 30],
          [93, 30],
        ].concat([
          [93, 19],
          [87, 13],
          [25, 13],
          [19, 19],
        ]),
        { fond: LILAS, decale: 0 },
      ),
      m.trait(36, 7, 36, 18, { trait: 2.6 }),
      m.trait(76, 7, 76, 18, { trait: 2.6 }),
      ...cases,
    ],
  };
}

/** 3 — l'activité et ses dossiers se préparent : deux chemises, une étoile. */
function preparer() {
  const m = main(4613);
  const chemise = (x, y, fond) =>
    m.poly(
      [
        [x, y + 10],
        [x + 1, y],
        [x + 26, y - 1],
        [x + 32, y + 9],
        [x + 62, y + 10],
        [x + 62, y + 46],
        [x, y + 46],
      ],
      { fond },
    );
  return {
    nom: "BOITE_PREPARER",
    quoi: "Étape 3 : Relvo prépare l'activité et ses dossiers.",
    dire: "Deux dossiers, et l'étoile de ce que Relvo prépare.",
    cadre: "0 0 112 84",
    trace: [
      chemise(30, 12, "var(--dessin-creme)"),
      chemise(14, 26, "var(--dessin-eau)"),
      m.trait(24, 52, 54, 51.5, { trait: 2, encre: "var(--contour)" }),
      m.trait(24, 61, 44, 60.6, { trait: 2, encre: "var(--contour)" }),
      m.etoile(92, 22, 10),
      m.etoile(103, 38, 4.5),
    ],
  };
}

/** Le tutoriel : un téléphone, le geste désigné, quatre étapes qui se suivent. */
function tutoriel() {
  const m = main(4620);
  const etape = (i, plein) => {
    const y = 52 + i * 58;
    return (
      m.rond(282, y, 34, 34, 17, {
        fond: plein ? LILAS : BLANC,
        tremble: 0.6,
      }) + m.texte(299, y + 22, String(i + 1), { taille: 15 })
    );
  };
  return {
    nom: "BOITE_TUTORIEL",
    quoi: "Avant d'aller chez Google : Relvo montre les étapes, une à une.",
    dire: "Un téléphone où Relvo désigne le bouton à toucher, et quatre étapes numérotées qui se suivent.",
    cadre: "0 0 342 330",
    logo: { x: 18, y: 214, taille: 54 },
    trace: [
      // Le téléphone, et la page qu'il montre.
      m.rond(104, 12, 148, 300, 24, { fond: BLANC, decale: 3 }),
      m.trait(160, 26, 196, 26, { trait: 3 }),
      m.trait(124, 70, 196, 69.6, { trait: 3 }),
      m.trait(124, 88, 226, 87.6, { trait: 2, encre: "var(--contour)" }),
      m.trait(124, 101, 208, 100.6, { trait: 2, encre: "var(--contour)" }),
      m.rond(122, 128, 112, 34, 8, { fond: "var(--dessin-papier)", decale: 0 }),
      m.trait(134, 145, 186, 144.6, { trait: 2, encre: "var(--contour)" }),
      // Le bouton à toucher, cerné d'un trait de feutre.
      m.rond(162, 222, 72, 32, 16, { fond: RELVO, decale: 0, encre: RELVO }),
      m.trait(182, 238, 214, 237.7, { trait: 2.6, encre: BLANC }),
      m.rond(150, 211, 96, 54, 27, { trait: 2.6, encre: RELVO }),
      // Relvo le désigne.
      m.rond(8, 150, 84, 34, 15, { fond: LILAS }),
      m.poly(
        [
          [34, 183],
          [30, 197],
          [48, 184],
        ],
        { fond: LILAS },
      ),
      m.texte(50, 172, "Touchez ici", { taille: 12 }),
      m.fleche([88, 236], [108, 262], [130, 262], [148, 246]),
      // Les étapes, l'une après l'autre.
      m.trait(299, 88, 299, 108, { trait: 2.2, encre: RELVO }),
      m.trait(299, 146, 299, 166, { trait: 2.2, encre: RELVO }),
      m.trait(299, 204, 299, 224, { trait: 2.2, encre: RELVO }),
      etape(0, true),
      etape(1, false),
      etape(2, false),
      etape(3, false),
    ],
  };
}

const entete = `// Les dessins de « Relier une boîte e-mail » (M46.5) : les trois étapes de son
// premier écran et le tutoriel qui annonce les captures de Google. DESSINÉS À
// LA MANIÈRE DES PLANCHES par \`scripts/dessins/boite.mjs\`, d'une graine fixe.
// Ne pas retoucher à la main : changer leur description, et régénérer.`;

writeFileSync(
  fileURLToPath(
    new URL("../../src/components/parcours/dessins/boite.ts", import.meta.url),
  ),
  fichierDeDessins({
    entete,
    dessins: [connecter(), lire(), preparer(), tutoriel()],
  }),
);
