// Les dessins de « Relier WhatsApp » (M46.7) : les trois étapes de son premier
// écran, une vignette chacune, et la fête de son dernier (M51.11). À la manière
// des planches (`main-levee.mjs`).
// Le dessin qui annonce les captures est celui de la boîte e-mail
// (`BOITE_TUTORIEL`) : le même geste, quatre étapes aussi.
//
//   node scripts/dessins/whatsapp.mjs   → src/components/parcours/dessins/whatsapp.ts
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { fichierDeDessins, main } from "./main-levee.mjs";

const LILAS = "var(--dessin-lilas)";
const MENTHE = "var(--dessin-menthe)";
const BLANC = "var(--blanc)";

/** Une bulle de messagerie : son rond, et sa queue en bas à gauche. */
function bulle(m, x, y, l, ht, fond) {
  return (
    m.poly(
      [
        [x + 9, y + ht - 3],
        [x + 5, y + ht + 9],
        [x + 21, y + ht - 2],
      ],
      { fond },
    ) + m.rond(x, y, l, ht, ht / 2.4, { fond })
  );
}

/** 1 — WhatsApp se connecte à Relvo : une bulle, une flèche, son disque. */
function connecter() {
  const m = main(4711);
  return {
    nom: "WHATSAPP_CONNECTER",
    quoi: "Étape 1 : WhatsApp se connecte à Relvo.",
    dire: "Une bulle de messagerie reliée à Relvo par une flèche.",
    cadre: "0 0 112 84",
    logo: { x: 70, y: 24, taille: 38 },
    trace: [
      bulle(m, 6, 24, 46, 30, MENTHE),
      m.trait(16, 35, 40, 34.6, { trait: 2 }),
      m.trait(16, 44, 32, 43.7, { trait: 2 }),
      m.fleche([50, 20], [58, 8], [74, 8], [82, 20]),
    ],
  };
}

/** 2 — le code à saisir : huit cases, en deux groupes de quatre. */
function saisir() {
  const m = main(4712);
  const cases = [];
  for (let i = 0; i < 8; i++) {
    const x = 16 + i * 9.6 + (i > 3 ? 6 : 0);
    cases.push(
      m.rond(x, 36, 7.6, 12, 2.4, {
        // Les premières sont saisies : le code s'écrit.
        fond: i < 5 ? LILAS : BLANC,
        decale: 0,
        trait: 1.6,
        tremble: 0.3,
      }),
    );
  }
  return {
    nom: "WHATSAPP_SAISIR",
    quoi: "Étape 2 : le code se saisit dans WhatsApp.",
    dire: "Huit cases, en deux groupes de quatre : un code qui se saisit.",
    cadre: "0 0 112 84",
    trace: [
      m.rond(8, 18, 96, 48, 9, { fond: BLANC }),
      ...cases,
      m.trait(52.6, 42, 56.2, 42, { trait: 2 }),
    ],
  };
}

/** 3 — Relvo lit et range : deux bulles, et l'étoile de ce qu'il prépare. */
function ranger() {
  const m = main(4713);
  return {
    nom: "WHATSAPP_RANGER",
    quoi: "Étape 3 : Relvo lit les conversations et les range.",
    dire: "Deux bulles de conversation, et l'étoile de ce que Relvo prépare.",
    cadre: "0 0 112 84",
    trace: [
      bulle(m, 34, 10, 50, 26, LILAS),
      m.trait(45, 23, 72, 22.6, { trait: 2 }),
      bulle(m, 12, 40, 56, 28, MENTHE),
      m.trait(23, 50, 56, 49.6, { trait: 2 }),
      m.trait(23, 58, 44, 57.7, { trait: 2 }),
      m.etoile(94, 50, 10),
      m.etoile(84, 68, 4.5),
    ],
  };
}

/** 4 — c'est relié : une bulle, sa coche dans un disque violet, des étoiles. */
function relie() {
  const m = main(4714);
  return {
    nom: "WHATSAPP_RELIE",
    quoi: "WhatsApp est relié : la fête du dernier écran.",
    dire: "Une bulle de messagerie cochée, entourée d'étoiles : c'est relié.",
    cadre: "0 0 160 116",
    trace: [
      bulle(m, 30, 20, 100, 62, MENTHE),
      // Le disque porte son aplat SOUS le trait : la coche se lit en blanc.
      m.rond(60, 31, 40, 40, 20, { fond: "var(--relvo)", decale: 0 }),
      m.coche(70.5, 51.5, 2.3, { trait: 4.4 }),
      m.etoile(142, 26, 9),
      m.etoile(18, 70, 5.5),
      m.etoile(134, 88, 4.5),
      m.etoile(24, 22, 3.5),
    ],
  };
}

const entete = `// Les dessins de « Relier WhatsApp » (M46.7) : les trois étapes de son premier
// écran, et la fête de son dernier. DESSINÉS À LA MANIÈRE DES PLANCHES par \`scripts/dessins/whatsapp.mjs\`,
// d'une graine fixe. Ne pas retoucher à la main : changer leur description, et
// régénérer.`;

writeFileSync(
  fileURLToPath(
    new URL(
      "../../src/components/parcours/dessins/whatsapp.ts",
      import.meta.url,
    ),
  ),
  fichierDeDessins({
    entete,
    dessins: [connecter(), saisir(), ranger(), relie()],
  }),
);
