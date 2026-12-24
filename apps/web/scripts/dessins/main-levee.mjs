// LE TRAIT À MAIN LEVÉE, EN OUTIL (01-tokens, « Les dessins à main levée ») —
// de quoi dessiner un écran de parcours À LA MANIÈRE DES PLANCHES de l'étude :
// un trait d'encre un peu tremblé, des aplats décalés du trait, des flèches
// arrondies. Les six dessins de « Découvrir Relvo » viennent des planches,
// tels quels ; ceux qui se sont ajoutés depuis sortent d'ici.
//
// Le tremblé vient d'une GRAINE FIXE : le même dessin sort au trait près à
// chaque passe, et un dessin ne se retouche pas à la main — on change sa
// description (`scripts/dessins/*.mjs`), on le régénère.
//
// Les couleurs sont des tokens (`var(--encre)`, `var(--dessin-lilas)`…),
// jamais des valeurs : le rendu les porte.

/** Un hasard qui se rejoue : mulberry32. */
function hasard(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (v) => (Math.round(v * 10) / 10).toFixed(1);
const ENCRE = "var(--encre)";

/**
 * Une main : chaque dessin a la sienne, d'après sa graine. Elle rend des
 * morceaux de SVG, à assembler dans l'ordre où ils se recouvrent.
 */
export function main(graine) {
  const h = hasard(graine);
  /** Un écart, de -amplitude à +amplitude. */
  const t = (amplitude = 0.9) => (h() * 2 - 1) * amplitude;
  const p = (x, y, a) => `${n(x + t(a))} ${n(y + t(a))}`;

  /** Le trait et son aplat : l'aplat dessous, décalé, puis l'encre. */
  function forme(d, { fond, decale = 2.5, trait = 2.2, encre = ENCRE } = {}) {
    const aplat = fond
      ? `<path d="${d}" transform="translate(${decale} ${decale})" style="fill:${fond}"/>`
      : "";
    return `<g>${aplat}<path d="${d}" fill="none" stroke-width="${trait}" stroke-linecap="round" stroke-linejoin="round" style="stroke:${encre}"/></g>`;
  }

  /**
   * Le contour d'un rectangle aux coins ronds : la main repasse un peu sur son
   * départ. `k` adoucit le tremblé d'une petite forme, qu'il déformerait.
   */
  function contourRond(x, y, l, ht, r, k = 1) {
    const x2 = x + l;
    const y2 = y + ht;
    return (
      `M${p(x + r, y, 0.9 * k)}` +
      `Q${p(x + l / 2, y, 1.3 * k)} ${p(x2 - r, y, 0.9 * k)}` +
      `Q${p(x2, y, 0.5 * k)} ${p(x2, y + r, 0.9 * k)}` +
      `Q${p(x2, y + ht / 2, 1.3 * k)} ${p(x2, y2 - r, 0.9 * k)}` +
      `Q${p(x2, y2, 0.5 * k)} ${p(x2 - r, y2, 0.9 * k)}` +
      `Q${p(x + l / 2, y2, 1.3 * k)} ${p(x + r, y2, 0.9 * k)}` +
      `Q${p(x, y2, 0.5 * k)} ${p(x, y2 - r, 0.9 * k)}` +
      `Q${p(x, y + ht / 2, 1.3 * k)} ${p(x, y + r, 0.9 * k)}` +
      `Q${p(x, y, 0.5 * k)} ${n(x + r + 2.4 * k)} ${n(y + t(0.6 * k))}`
    );
  }

  /** Un polygone fermé, aux côtés à peine courbes. */
  function contourDroit(points) {
    const [premier, ...reste] = points;
    let d = `M${p(premier[0], premier[1], 0.5)}`;
    let avant = premier;
    for (const pt of [...reste, premier]) {
      d += `Q${p((avant[0] + pt[0]) / 2, (avant[1] + pt[1]) / 2, 1.1)} ${p(pt[0], pt[1], 0.5)}`;
      avant = pt;
    }
    return d;
  }

  return {
    /** Un rectangle aux coins ronds ; `r` égal à la moitié du côté : un rond. */
    rond: (x, y, l, ht, r, style) =>
      forme(contourRond(x, y, l, ht, r, style?.tremble), style),
    /** Un polygone : une chemise, un toit, la queue d'une bulle. */
    poly: (points, style) => forme(contourDroit(points), style),
    /** Un trait, d'un point à un autre. */
    trait(x1, y1, x2, y2, { trait = 2.2, encre = ENCRE } = {}) {
      return `<path d="M${n(x1)} ${n(y1)}Q${p((x1 + x2) / 2, (y1 + y2) / 2, 1)} ${n(x2)} ${n(y2)}" fill="none" stroke-width="${trait}" stroke-linecap="round" style="stroke:${encre}"/>`;
    },
    /** Une enveloppe : son rectangle, et les deux plis du rabat. */
    enveloppe(x, y, l, ht, style = { fond: "var(--blanc)" }) {
      const milieu = [x + l / 2, y + ht * 0.56];
      return (
        forme(contourRond(x, y, l, ht, 4), style) +
        this.trait(x + 3, y + 3.5, milieu[0], milieu[1]) +
        this.trait(x + l - 3, y + 3.5, milieu[0], milieu[1])
      );
    },
    /**
     * Une flèche arrondie, au violet de Relvo : une courbe (départ, deux
     * poignées, arrivée) et sa pointe, dans l'axe où elle arrive.
     */
    fleche([x1, y1], [c1x, c1y], [c2x, c2y], [x2, y2], { trait = 2.6 } = {}) {
      const angle = Math.atan2(y2 - c2y, x2 - c2x);
      const aile = (de) =>
        `M${n(x2 - 9.5 * Math.cos(angle + de))} ${n(y2 - 9.5 * Math.sin(angle + de))}L${n(x2)} ${n(y2)}`;
      return `<path d="M${n(x1)} ${n(y1)}C${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(c2y)} ${n(x2)} ${n(y2)}${aile(0.5)}${aile(-0.5)}" fill="none" stroke-width="${trait}" stroke-linecap="round" stroke-linejoin="round" style="stroke:var(--relvo)"/>`;
    },
    /** Une coche, à l'encre qu'on lui donne. */
    coche(x, y, taille = 1, { encre = "var(--blanc)", trait = 2.4 } = {}) {
      return `<path d="M${n(x)} ${n(y)}l${n(3.1 * taille)} ${n(3.4 * taille)} ${n(5 * taille)} ${n(-5.9 * taille)}" fill="none" stroke-width="${trait}" stroke-linecap="round" stroke-linejoin="round" style="stroke:${encre}"/>`;
    },
    /** L'étoile à quatre branches de ce que Relvo fait de lui-même. */
    etoile(x, y, r = 11) {
      const c = r * 0.236;
      return `<path d="M0 ${-r}L${n(c)} ${n(-c)} ${r} 0 ${n(c)} ${n(c)} 0 ${r} ${n(-c)} ${n(c)} ${-r} 0 ${n(-c)} ${n(-c)}Z" transform="translate(${n(x)} ${n(y)})" stroke-width="1.6" stroke-linejoin="round" style="fill:var(--relvo);stroke:var(--relvo)"/>`;
    },
    /** Quelques mots dans le dessin : peu, et courts. */
    texte(
      x,
      y,
      mots,
      { taille = 12, graisse = 800, ancre = "middle", encre = ENCRE } = {},
    ) {
      return `<text x="${x}" y="${y}" font-size="${taille}" font-weight="${graisse}" text-anchor="${ancre}" style="fill:${encre}">${mots}</text>`;
    },
  };
}

/** Le fichier TypeScript d'une famille de dessins, tel que le rendu le lit. */
export function fichierDeDessins({ entete, dessins }) {
  const corps = dessins
    .map((d) => {
      const logo = d.logo
        ? `\n  logo: { x: ${d.logo.x}, y: ${d.logo.y}, taille: ${d.logo.taille} },`
        : "";
      return `/** ${d.quoi} */\nexport const ${d.nom}: Dessin = {\n  dire: ${JSON.stringify(d.dire)},\n  cadre: ${JSON.stringify(d.cadre)},${logo}\n  trace:\n    '${d.trace.join("").replace(/'/g, "\\'")}',\n};\n`;
    })
    .join("\n");
  return `import type { Dessin } from "./dessin";\n\n${entete}\n\n${corps}`;
}
