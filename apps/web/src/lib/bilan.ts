// LE BILAN (M47, 04 §15) — ses mots et sa géométrie, purs. Les chiffres
// viennent du domaine (`lireLeBilan`) : rien ne se compte ici. Ce fichier dit
// comment un chiffre se lit — « 9 faites sur 14 », « +22 » — et comment il se
// trace : l'anneau, la jauge, les barres, les deux courbes.
//
// Deux familles de chiffres, jamais mêlées (invariant n° 37) : où en est le
// dirigeant, puis ce que Relvo a fait pour lui — chacune sa zone, aucune
// addition entre elles, aucun temps gagné.

import type {
  Bilan,
  Efficacite,
  Elan,
  FaitParRelvo,
  Performance,
  Pression,
  SousPression,
  Verdict,
} from "@relvo/db";

export const BILAN = "/bilan";

export const MOTS_DU_BILAN = {
  titre: "Bilan",
  efficacite: {
    nom: "Efficacité",
    sous: "Le travail achevé",
    manque: "Dès qu’une tâche sera à faire, vous verrez ici ce qui est achevé.",
  },
  performance: {
    nom: "Performance",
    sous: "Face à votre moyenne",
    manque:
      "Après deux semaines de tâches, vous verrez ici votre rythme face à votre moyenne.",
  },
  elan: {
    nom: "Votre élan",
    sous: "tâches résolues, par semaine",
    etoile: "semaine finie sans retard",
    moyenne: "votre moyenne",
    enCours: "cette sem.",
    manque:
      "Après deux semaines, vos semaines s’aligneront ici, avec leur moyenne.",
  },
  pression: {
    titre: "La pression, et votre réponse",
    glisser: "Tâches et Sujets : faites glisser",
    debut: "il y a 14 jours",
    fin: "aujourd’hui",
    attente: "en attente",
    manque:
      "Reliez une messagerie : vous verrez ici ce qui arrive, et ce que vous résolvez.",
    relier: "Relier une boîte e-mail",
  },
  relvo: {
    titre: "Ce que Relvo a fait pour vous",
    periode: "Période",
    mois: "Ce mois",
    tout: "Tout",
    lus: "messages lus à votre place",
    sansTache: "ne demandaient rien de vous",
    preparees: "réponses préparées",
    manque:
      "Dès que Relvo aura lu votre courrier, vous verrez ici ce qu’il a fait pour vous.",
  },
} as const;

// ── Les nombres ──────────────────────────────────────────────────────────────

const pluriel = (n: number, un: string, plusieurs: string) =>
  n > 1 ? plusieurs : un;

/** « +22 », « −31 », « 0 » : le signe se dit, et le moins est un vrai moins. */
export function avecSigne(n: number): string {
  if (n > 0) return `+${n}`;
  if (n < 0) return `−${Math.abs(n)}`;
  return "0";
}

/** « 4,4 » : un chiffre après la virgule, à la française. */
export function auDixieme(n: number): string {
  return (Math.round(n * 10) / 10).toFixed(1).replace(".", ",");
}

// ── L'efficacité ─────────────────────────────────────────────────────────────

/** « 9 faites sur 14 ». */
export function direDesFaites(e: Pick<Efficacite, "faites" | "total">): string {
  return `${e.faites} ${pluriel(e.faites, "faite", "faites")} sur ${e.total}`;
}

/** « 3 prévues plus tard ne comptent pas », « 4 prévues demain… » — ou rien. */
export function direDePlusTard(
  e: Pick<Efficacite, "plusTard" | "plusTardDemain">,
): string | null {
  if (e.plusTard === 0) return null;
  const quand = e.plusTardDemain ? "demain" : "plus tard";
  return e.plusTard > 1
    ? `${e.plusTard} prévues ${quand} ne comptent pas`
    : `1 prévue ${quand} ne compte pas`;
}

/** À cent pour cent, l'anneau passe au vert : on est à jour. */
export const estAJour = (part: number) => part >= 100;

/** L'anneau : un cercle de rayon 40 dans un carré de 104, et la part qui en est tracée. */
export const ANNEAU = { cote: 104, rayon: 40, trait: 11 } as const;
export function tourDeLAnneau(part: number): { trace: number; tour: number } {
  const tour = 2 * Math.PI * ANNEAU.rayon;
  const borne = Math.max(0, Math.min(100, part));
  return { trace: (tour * borne) / 100, tour };
}

// ── La performance ───────────────────────────────────────────────────────────

/** « 4,4 tâches par jour ». */
export function direDuRythme(p: Pick<Performance, "rythme">): string {
  return `${auDixieme(p.rythme)} ${p.rythme >= 2 ? "tâches" : "tâche"} par jour`;
}

/** « d'habitude 3,6 ». */
export function direDeLHabitude(p: Pick<Performance, "habitude">): string {
  return `d’habitude ${auDixieme(p.habitude)}`;
}

/**
 * La jauge : un demi-cercle de rayon 52 centré en (62, 68), le repère de la
 * moyenne en haut. L'aiguille s'en écarte d'un degré et demi par point
 * d'écart — à droite quand on devance, à gauche quand on est en deçà — et
 * s'arrête avant les bouts de l'arc.
 */
export const JAUGE = {
  largeur: 124,
  hauteur: 104,
  cx: 62,
  cy: 68,
  rayon: 52,
  degresParPoint: 1.56,
  ecartMax: 55,
} as const;

export function aiguilleDeLaJauge(ecart: number): {
  x: number;
  y: number;
  /** Le sens de l'arc, du repère à l'aiguille : 1 vers la droite. */
  sens: 0 | 1;
} {
  const borne = Math.max(-JAUGE.ecartMax, Math.min(JAUGE.ecartMax, ecart));
  const angle = (borne * JAUGE.degresParPoint * Math.PI) / 180;
  const arrondi = (n: number) => Math.round(n * 10) / 10;
  return {
    x: arrondi(JAUGE.cx + JAUGE.rayon * Math.sin(angle)),
    y: arrondi(JAUGE.cy - JAUGE.rayon * Math.cos(angle)),
    sens: borne >= 0 ? 1 : 0,
  };
}

// ── L'élan ───────────────────────────────────────────────────────────────────

/** « 9 nov. » : le lundi d'une semaine, en court. */
export function jourEnCourt(jour: string): string {
  return new Date(`${jour}T00:00:00.000Z`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** La plus haute barre, en pixels ; et ce qu'une colonne porte sous sa barre. */
export const BARRE_MAX = 50;
const SOUS_LA_BARRE = 17;

export type BarreDElan = {
  /** « 9 nov. », ou « cette sem. ». */
  dire: string;
  n: number;
  hauteur: number;
  etoile: boolean;
  enCours: boolean;
};

/**
 * Les six barres, à l'échelle de la plus haute, et où passe le trait de la
 * moyenne — compté du bas de la rangée.
 */
export function barresDeLElan(elan: Elan): {
  barres: BarreDElan[];
  moyenne: number;
  /** Le trait de la moyenne, en pixels depuis le bas. */
  bas: number;
} {
  const sommet = Math.max(
    1,
    elan.moyenne,
    ...elan.semaines.map((s) => s.faites),
  );
  const haut = (n: number) =>
    n > 0 ? Math.max(3, Math.round((n / sommet) * BARRE_MAX)) : 0;
  return {
    barres: elan.semaines.map((s) => ({
      dire: s.enCours ? MOTS_DU_BILAN.elan.enCours : jourEnCourt(s.lundi),
      n: s.faites,
      hauteur: haut(s.faites),
      etoile: s.etoile,
      enCours: s.enCours,
    })),
    moyenne: Math.round(elan.moyenne),
    bas: SOUS_LA_BARRE + haut(elan.moyenne),
  };
}

/** Ce qu'un lecteur d'écran entend à la place des barres. */
export function direDeLElan(elan: Elan): string {
  const { barres, moyenne } = barresDeLElan(elan);
  const semaines = barres
    .map((b) => `${b.dire} ${b.n}${b.etoile ? " avec une étoile" : ""}`)
    .join(", ");
  return `Tâches résolues par semaine : ${semaines}. Moyenne : ${moyenne}`;
}

// ── La pression, et la réponse ───────────────────────────────────────────────

export type TonDuVerdict = "avance" | "attente" | "depasse";

export const VERDICTS: Record<Verdict, { mot: string; ton: TonDuVerdict }> = {
  avance: { mot: "Vous prenez de l’avance", ton: "avance" },
  suit: { mot: "Vous suivez", ton: "avance" },
  monte: { mot: "La pression monte", ton: "attente" },
  depasse: { mot: "La pression vous dépasse", ton: "depasse" },
};

export const SOUS_PRESSION: Record<
  SousPression,
  {
    nom: string;
    pression: string;
    reponse: string;
    arrivees: [un: string, plusieurs: string];
    resolues: [un: string, plusieurs: string];
  }
> = {
  taches: {
    nom: "Tâches",
    pression: "pression : arrivées",
    reponse: "réponse : résolues",
    arrivees: ["arrivée", "arrivées"],
    resolues: ["résolue", "résolues"],
  },
  sujets: {
    nom: "Sujets",
    pression: "pression : ouverts",
    reponse: "réponse : terminés",
    arrivees: ["ouvert", "ouverts"],
    resolues: ["terminé", "terminés"],
  },
};

/** « arrivées », « résolue », « ouverts »… accordé au nombre. */
export function motDuCompte(
  quoi: SousPression,
  lequel: "arrivees" | "resolues",
  n: number,
): string {
  const [un, plusieurs] = SOUS_PRESSION[quoi][lequel];
  return pluriel(n, un, plusieurs);
}

/** Ce qu'un lecteur d'écran entend à la place des courbes. */
export function direDeLaPression(quoi: SousPression, p: Pression): string {
  const m = SOUS_PRESSION[quoi];
  return `${m.nom} sur quatorze jours : ${p.arrivees} ${motDuCompte(quoi, "arrivees", p.arrivees)}, ${p.resolues} ${motDuCompte(quoi, "resolues", p.resolues)}. ${VERDICTS[p.verdict].mot}.`;
}

/** Le cadre des courbes : quatorze points d'un bord à l'autre, l'axe en bas. */
export const COURBES = {
  largeur: 298,
  hauteur: 96,
  gauche: 4,
  droite: 294,
  axe: 88,
  sommet: 14,
} as const;

type Point = { x: number; y: number };

const net = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

/** Une courbe lisse par ses points : chaque tronçon tire vers ses voisins. */
function lisser(points: Point[]): string {
  if (points.length === 0) return "";
  const borne = (y: number) => Math.max(2, Math.min(COURBES.axe, y));
  let d = `M${net(points[0]!.x)} ${net(points[0]!.y)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const avant = points[i - 1] ?? points[i]!;
    const a = points[i]!;
    const b = points[i + 1]!;
    const apres = points[i + 2] ?? b;
    d += `C${net(a.x + (b.x - avant.x) / 6)} ${net(borne(a.y + (b.y - avant.y) / 6))} ${net(b.x - (apres.x - a.x) / 6)} ${net(borne(b.y - (apres.y - a.y) / 6))} ${net(b.x)} ${net(b.y)}`;
  }
  return d;
}

export type TraceDeLaPression = {
  /** Les deux courbes, ouvertes. */
  arrivees: string;
  resolues: string;
  /** Le dernier point de chacune : aujourd'hui. */
  dernier: { arrivees: Point; resolues: Point };
};

/**
 * Les deux courbes de la pression et de la réponse, à la même échelle — celle
 * du jour le plus chargé des deux. Sans rien, deux traits sur l'axe.
 */
export function tracerLaPression(p: Pression): TraceDeLaPression {
  const sommet = Math.max(
    1,
    ...p.jours.map((j) => Math.max(j.arrivees, j.resolues)),
  );
  const pas =
    p.jours.length > 1
      ? (COURBES.droite - COURBES.gauche) / (p.jours.length - 1)
      : 0;
  const point = (i: number, n: number): Point => ({
    x: COURBES.gauche + i * pas,
    y: COURBES.axe - (n / sommet) * (COURBES.axe - COURBES.sommet),
  });
  const arrivees = p.jours.map((j, i) => point(i, j.arrivees));
  const resolues = p.jours.map((j, i) => point(i, j.resolues));
  const origine = { x: COURBES.droite, y: COURBES.axe };
  return {
    arrivees: lisser(arrivees),
    resolues: lisser(resolues),
    dernier: {
      arrivees: arrivees.at(-1) ?? origine,
      resolues: resolues.at(-1) ?? origine,
    },
  };
}

/** Une courbe refermée vers le haut, ou vers le bas : la surface de part et d'autre. */
export const fermerVers = (courbe: string, y: number) =>
  `${courbe}L${net(COURBES.droite)} ${y}L${net(COURBES.gauche)} ${y}Z`;

// ── Ce que Relvo a fait ──────────────────────────────────────────────────────

export type PeriodeDeRelvo = "mois" | "tout";

export const LIGNES_DE_RELVO: {
  cle: keyof FaitParRelvo;
  mot: string;
  icone: "lus" | "sansTache" | "preparees";
}[] = [
  { cle: "lus", mot: MOTS_DU_BILAN.relvo.lus, icone: "lus" },
  { cle: "sansTache", mot: MOTS_DU_BILAN.relvo.sansTache, icone: "sansTache" },
  { cle: "preparees", mot: MOTS_DU_BILAN.relvo.preparees, icone: "preparees" },
];

/** « 1 204 » : un grand nombre se lit avec son espace. */
export const enClair = (n: number) => n.toLocaleString("fr-FR");

// ── Sans matière, une carte le dit (M47.9) ───────────────────────────────────

export type MatiereDuBilan = {
  efficacite: boolean;
  performance: boolean;
  elan: boolean;
  pression: boolean;
  relvo: boolean;
};

/**
 * Ce que chaque carte a de quoi montrer. L'efficacité attend la première
 * tâche ; la performance et l'élan, deux semaines de relevé ; la pression, une
 * messagerie reliée — ou, sans elle, quelque chose d'arrivé ou de résolu sur
 * la période ; la zone de Relvo, un premier message lu ou une première réponse
 * préparée, depuis toujours. Une carte sans matière dit ce qui lui manque, et
 * aucun chiffre — pas même un zéro.
 */
export function matiereDuBilan(
  b: Pick<Bilan, "efficacite" | "performance" | "elan" | "pression" | "relvo">,
  relie: boolean,
): MatiereDuBilan {
  const bouge = (p: Pression) => p.arrivees > 0 || p.resolues > 0;
  return {
    efficacite: b.efficacite.part !== null,
    performance: b.performance !== null,
    elan: b.elan !== null,
    pression: relie || bouge(b.pression.taches) || bouge(b.pression.sujets),
    relvo: b.relvo.tout.lus > 0 || b.relvo.tout.preparees > 0,
  };
}

// ── Les accès (M47.8) ────────────────────────────────────────────────────────
// Deux portes, un seul écran : la ligne « Bilan » de Paramètres, et « Cette
// semaine » sur l'accueil (M38.10). La flèche ramène à la page d'où l'on vient.

const DE_L_ACCUEIL = "accueil";

/** L'adresse du Bilan ouvert depuis l'accueil : sa flèche y ramène. */
export const BILAN_DE_L_ACCUEIL = `${BILAN}?de=${DE_L_ACCUEIL}`;

/** Le Bilan a-t-il été ouvert depuis l'accueil (`?de=`) ? */
export function vientDeLAccueil(de: string | undefined): boolean {
  return de === DE_L_ACCUEIL;
}

/** « Cette semaine : 9 tâches faites » — la ligne Bilan de Paramètres. */
export function direDeLaSemaine(e: Pick<Efficacite, "faites">): string {
  return e.faites > 0
    ? `Cette semaine : ${e.faites} ${pluriel(e.faites, "tâche faite", "tâches faites")}`
    : "Cette semaine : rien de fait encore";
}

/** Ce que l'accueil montre de la semaine — des nombres, rien d'autre. */
export type SemaineDeLAccueil = Pick<Efficacite, "faites" | "total" | "part">;

/**
 * « Cette semaine · 9 tâches faites … 5 restantes » (planche `V-Jour`) : la
 * progression de la semaine, sur l'accueil. Les deux nombres et la barre sont
 * ceux de l'efficacité du Bilan — la barre est vide tant que rien n'est à faire.
 */
export function progressionDeLaSemaine(e: SemaineDeLAccueil): {
  faites: string;
  restantes: string;
  part: number;
  dire: string;
} {
  const reste = e.total - e.faites;
  const faites = `${e.faites} ${pluriel(e.faites, "tâche faite", "tâches faites")}`;
  const restantes = `${reste} ${pluriel(reste, "restante", "restantes")}`;
  return {
    faites,
    restantes,
    part: e.part ?? 0,
    dire: `Cette semaine : ${faites}, ${restantes}. Ouvrir le bilan`,
  };
}
