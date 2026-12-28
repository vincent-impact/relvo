// LE BACKOFFICE (M52) — ses adresses, ses mots, ses états et la géométrie de
// ses graphiques. PUR : aucun import de `@relvo/db`, rien qui lise une base ou
// une horloge. Les chiffres viennent du domaine (`domain/backoffice.ts`) ; ici
// on ne fait que les DIRE et les TRACER. Tenu par `test/backoffice.test.ts`.

import { SEUIL_ALERTE_STOCKAGE, nombre } from "@/lib/stockage";

// ── Les adresses ───────────────────────────────────────────────────────────

export const BACKOFFICE = "/admin";
export const PAGES_DU_BACKOFFICE = {
  usage: "/admin/usage",
  // L'inférence, sous le mot que l'écran emploie : « IA ».
  inference: "/admin/ia",
  stockage: "/admin/stockage",
  serveur: "/admin/serveur",
  whatsapp: "/admin/whatsapp",
} as const;
export const adresseDuCompte = (id: string) => `/admin/comptes/${id}`;

// ⚠️ LE MOT DE L'ÉCRAN EST « IA », jamais « inférence » : le second est le mot
// du code et de la conception, il ne parle pas à qui lit le backoffice. Tenu
// par `test/backoffice.test.ts`.

// ── Les états : un mot, une couleur ────────────────────────────────────────

/** Vert quand tout va, ambre quand quelque chose attend, rouge quand c'est cassé. */
export type Ton = "fait" | "attente" | "urgent" | "neutre";
export type Etat = { mot: string; ton: Ton };

const s = (n: number) => (n > 1 ? "s" : "");

/** L'inférence : le mois contre le plafond de la clé, et où il finira. */
export function etatDeLInference(i: {
  coutMoisEur: number;
  projectionEur: number;
  plafondEur: number;
}): Etat {
  if (!(i.plafondEur > 0)) return { mot: "Sans plafond", ton: "neutre" };
  if (i.coutMoisEur >= i.plafondEur)
    return { mot: "Plafond dépassé", ton: "urgent" };
  if (i.coutMoisEur >= 0.8 * i.plafondEur)
    return { mot: "Près du plafond", ton: "attente" };
  if (i.projectionEur > i.plafondEur)
    return { mot: "Dépassera le plafond", ton: "attente" };
  return { mot: "Dans le plafond", ton: "fait" };
}

/** Le stockage : le poids contre le repère. */
export function etatDuStockage(octets: number, repereOctets: number): Etat {
  const part = repereOctets > 0 ? octets / repereOctets : 0;
  if (part >= 1) return { mot: "Repère dépassé", ton: "urgent" };
  if (part >= SEUIL_ALERTE_STOCKAGE)
    return { mot: "Près du repère", ton: "attente" };
  return { mot: "À l'aise", ton: "fait" };
}

/** Sans message depuis ce nombre d'heures, le serveur le dit. */
export const SILENCE_HEURES = 12;

/** Le serveur : ce qui arrive encore, et ce qui a échoué aujourd'hui. */
export function etatDuServeur(v: {
  dernierMessageAt: Date | null;
  echecsDuJour: number;
  /** Les passages de cron manqués, hier et avant-hier (M52.9). */
  cronsManques?: number;
  now: Date;
}): Etat {
  if (v.cronsManques)
    return {
      mot:
        v.cronsManques > 1
          ? `${v.cronsManques} crons manqués`
          : "Un cron manqué",
      ton: "urgent",
    };
  const silence = v.dernierMessageAt
    ? (v.now.getTime() - v.dernierMessageAt.getTime()) / 3_600_000
    : Infinity;
  if (silence >= SILENCE_HEURES) {
    const depuis = duree(v.dernierMessageAt, v.now);
    return {
      mot: depuis ? `Rien depuis ${depuis[0]} ${depuis[1]}` : "Rien reçu",
      ton: "attente",
    };
  }
  if (v.echecsDuJour > 0)
    return {
      mot: `${v.echecsDuJour} échec${s(v.echecsDuJour)} aujourd'hui`,
      ton: "attente",
    };
  return { mot: "Tout tourne", ton: "fait" };
}

/** Le serveur WhatsApp : répond-il, et où en sont ses messageries. */
export function etatDeWhatsApp(v: {
  repond: boolean;
  aReconnecter: number;
  bloquees: number;
}): Etat {
  if (!v.repond) return { mot: "Ne répond pas", ton: "urgent" };
  if (v.aReconnecter > 0)
    return { mot: `${v.aReconnecter} à reconnecter`, ton: "attente" };
  if (v.bloquees > 0)
    return { mot: `${v.bloquees} bloquée${s(v.bloquees)}`, ton: "attente" };
  return { mot: "Répond", ton: "fait" };
}

/** Une messagerie, dite par son état — la règle vient du domaine, ici ses mots. */
export function etatDeLaMessagerie(m: {
  status: string | null;
  aReconnecter: boolean;
  bloquee: boolean;
}): Etat {
  if (m.bloquee) return { mot: "Bloquée par WhatsApp", ton: "attente" };
  if (m.aReconnecter) return { mot: "À reconnecter", ton: "attente" };
  if (m.status === "connected") return { mot: "Reliée", ton: "fait" };
  if (m.status === "pending")
    return { mot: "En cours de liaison", ton: "neutre" };
  return { mot: "Non reliée", ton: "neutre" };
}

// ── Les mots ───────────────────────────────────────────────────────────────

/** « 41 € », « 6,40 € », « 0 € » : un montant, comme on le dit. */
export function euros(n: number, entier = false): string {
  if (entier) return `${nombre(n)} €`;
  return `${n.toFixed(2).replace(".", ",")} €`;
}

const MOIS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

/** « 15 déc. », d'un jour « AAAA-MM-JJ ». */
export function jourCourt(jour: string): string {
  const j = Number(jour.slice(8));
  return `${j === 1 ? "1ᵉʳ" : j} ${MOIS[Number(jour.slice(5, 7)) - 1]}`;
}

/** « décembre », d'un jour « AAAA-MM-JJ ». */
export function moisDe(jour: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${jour.slice(0, 7)}-01T00:00:00Z`));
}

/** « 4 min », « 3 h », « 2 j » : depuis combien de temps, en deux mots. */
export function duree(depuis: Date | null, now: Date): [string, string] | null {
  if (!depuis) return null;
  const min = Math.max(
    0,
    Math.round((now.getTime() - depuis.getTime()) / 60_000),
  );
  if (min < 60) return [String(min), "min"];
  const h = Math.round(min / 60);
  if (h < 48) return [String(h), "h"];
  return [String(Math.round(h / 24)), "j"];
}

/** Ce que Relvo fait, dans les mots du dirigeant — une sollicitation, un nom. */
const CE_QUE_RELVO_FAIT: Record<string, string> = {
  lecture: "Lire les messages",
  "analyse-de-lecture": "Comprendre une boîte lue",
  brouillon: "Préparer les réponses",
  echange: "Échanger avec Relvo",
  dictee: "Dictée",
  "etiquette-piece-jointe": "Lire les pièces jointes",
  "resume-piece-jointe": "Lire les pièces jointes",
  "analyse-piece-jointe": "Lire les pièces jointes",
  "ingestion-connaissances": "Lire les connaissances",
};
export const LE_RESTE = "Le reste";

/**
 * « Où part l'argent » : les sollicitations sous leur nom, additionnées quand
 * deux portent le même, les plus chères d'abord — `combien` parts au plus, la
 * dernière étant « Le reste ». Rien à zéro ne se montre.
 */
export function partsDeLInference(
  parSollicitation: readonly { sollicitation: string; coutEur: number }[],
  combien = 5,
): { nom: string; valeur: number }[] {
  const parNom = new Map<string, number>();
  for (const p of parSollicitation) {
    const nom = CE_QUE_RELVO_FAIT[p.sollicitation] ?? LE_RESTE;
    parNom.set(nom, (parNom.get(nom) ?? 0) + p.coutEur);
  }
  const tries = [...parNom]
    .map(([nom, valeur]) => ({ nom, valeur }))
    .filter((p) => p.valeur > 0)
    .sort(
      (a, b) =>
        Number(a.nom === LE_RESTE) - Number(b.nom === LE_RESTE) ||
        b.valeur - a.valeur,
    );
  if (tries.length <= combien) return tries;
  const gardes = tries.filter((p) => p.nom !== LE_RESTE).slice(0, combien - 1);
  const reste = tries
    .filter((p) => !gardes.includes(p))
    .reduce((somme, p) => somme + p.valeur, 0);
  return [...gardes, { nom: LE_RESTE, valeur: reste }];
}

/** Les premiers d'une liste, et le reste additionné sous un nom. */
export function premiersEtLeReste<T extends { valeur: number }>(
  lignes: readonly T[],
  combien: number,
  reste: (n: number, valeur: number) => T,
): T[] {
  if (lignes.length <= combien) return [...lignes];
  const suite = lignes.slice(combien - 1);
  return [
    ...lignes.slice(0, combien - 1),
    reste(
      suite.length,
      suite.reduce((somme, l) => somme + l.valeur, 0),
    ),
  ];
}

/** Les alertes d'un compte : la puce sur sa ligne, et la phrase de « À regarder ». */
export const MOTS_DES_ALERTES: Record<
  string,
  { puce: string; ton: Ton; un: string; plusieurs: (n: number) => string }
> = {
  "a-reconnecter": {
    puce: "À reconnecter",
    ton: "attente",
    un: "1 compte a une messagerie à reconnecter",
    plusieurs: (n) => `${n} comptes ont une messagerie à reconnecter`,
  },
  "lecture-arretee": {
    puce: "Lecture arrêtée",
    ton: "attente",
    un: "1 lecture du courrier arrêtée",
    plusieurs: (n) => `${n} lectures du courrier arrêtées`,
  },
  "sans-messagerie": {
    puce: "Sans messagerie",
    ton: "neutre",
    un: "1 compte sans messagerie",
    plusieurs: (n) => `${n} comptes sans messagerie`,
  },
  "assistant-coupe": {
    puce: "Assistant coupé",
    ton: "neutre",
    un: "1 compte dont l'assistant est coupé",
    plusieurs: (n) => `${n} comptes dont l'assistant est coupé`,
  },
};

export const TRIS = [
  { cle: "activite", mot: "Dernière activité" },
  { cle: "sujets", mot: "Sujets" },
  { cle: "cout", mot: "Coût" },
] as const;
export type Tri = (typeof TRIS)[number]["cle"];
export const lireLeTri = (brut: string | undefined): Tri =>
  TRIS.find((t) => t.cle === brut)?.cle ?? "activite";

/** Les deux crons, comme on les nomme. */
export const NOMS_DES_CRONS: Record<string, string> = {
  matin: "Le matin",
  "mi-journee": "La mi-journée",
};

/** Un jour d'un semainier : sa couleur. */
export const TON_DU_JOUR: Record<string, Ton> = {
  passe: "fait",
  repond: "fait",
  interrompu: "attente",
  manque: "urgent",
  muet: "urgent",
  inconnu: "neutre",
};

const INITIALES = ["D", "L", "M", "M", "J", "V", "S"];
/** « L », « M »… : l'initiale du jour de la semaine d'un « AAAA-MM-JJ ». */
export function initialeDuJour(jour: string): string {
  return INITIALES[new Date(`${jour}T12:00:00Z`).getUTCDay()];
}

/** Les passages manqués dans les derniers jours d'un semainier, aujourd'hui exclu. */
export function cronsManques(
  semainier: readonly { jours: readonly { etat: string }[] }[],
  jours = 2,
): number {
  return semainier.reduce(
    (n, cron) =>
      n +
      cron.jours.slice(-1 - jours, -1).filter((j) => j.etat === "manque")
        .length,
    0,
  );
}

/** « 48 s », « 2 min 05 » : ce qu'un passage a duré. */
export function dureeDuPassage(ms: number): string {
  const s = Math.round(ms / 1000);
  return s < 60
    ? `${s} s`
    : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, "0")}`;
}

// ── La géométrie ───────────────────────────────────────────────────────────

const r1 = (n: number) => Math.round(n * 10) / 10;

export type Barre = {
  x: number;
  y: number;
  l: number;
  h: number;
  rayon: number;
};

/**
 * Des barres dans un cadre : la plus haute touche le haut, une valeur nulle
 * garde un trait de deux points — un jour sans rien se voit. `moyenne` : où
 * passe le trait de la moyenne.
 */
export function barres(
  valeurs: readonly number[],
  cadre: { largeur: number; hauteur: number; ecart?: number },
): { barres: Barre[]; moyenne: number } {
  const ecart = cadre.ecart ?? 3;
  const max = Math.max(...valeurs, 0) || 1;
  const utile = cadre.hauteur - 4;
  const l = (cadre.largeur - ecart * (valeurs.length - 1)) / valeurs.length;
  const somme = valeurs.reduce((a, b) => a + b, 0);
  return {
    barres: valeurs.map((v, i) => {
      const h = Math.max(2, (v / max) * utile);
      return {
        x: r1(i * (l + ecart)),
        y: r1(cadre.hauteur - h),
        l: r1(l),
        h: r1(h),
        rayon: r1(Math.min(3, l / 2)),
      };
    }),
    moyenne: r1(
      cadre.hauteur -
        (valeurs.length ? somme / valeurs.length / max : 0) * utile,
    ),
  };
}

/** Deux séries empilées par pas : la première dessous, la seconde dessus. */
export function empilees(
  dessous: readonly number[],
  dessus: readonly number[],
  cadre: { largeur: number; hauteur: number; ecart?: number },
): {
  x: number;
  l: number;
  bas: { y: number; h: number };
  haut: { y: number; h: number };
  vide: boolean;
}[] {
  const ecart = cadre.ecart ?? 2;
  const max = Math.max(...dessous.map((v, i) => v + (dessus[i] ?? 0)), 0) || 1;
  const utile = cadre.hauteur - 4;
  const l = (cadre.largeur - ecart * (dessous.length - 1)) / dessous.length;
  return dessous.map((v, i) => {
    const hb = (v / max) * utile;
    const hh = ((dessus[i] ?? 0) / max) * utile;
    return {
      x: r1(i * (l + ecart)),
      l: r1(l),
      bas: { y: r1(cadre.hauteur - hb), h: r1(hb) },
      haut: {
        y: r1(cadre.hauteur - hb - hh - (hb > 0 && hh > 0 ? 1 : 0)),
        h: r1(hh),
      },
      vide: v + (dessus[i] ?? 0) === 0,
    };
  });
}

/** Une courbe dans un cadre, à l'échelle de `max` : son tracé, et son dernier point. */
export function courbe(
  valeurs: readonly number[],
  max: number,
  cadre: { largeur: number; hauteur: number; marge?: number },
): { trace: string; fin: { x: number; y: number } } {
  const marge = cadre.marge ?? 5;
  const echelle = max > 0 ? max : 1;
  const pas =
    valeurs.length > 1 ? (cadre.largeur - 2 * marge) / (valeurs.length - 1) : 0;
  const points = valeurs.map((v, i) => ({
    x: r1(marge + i * pas),
    y: r1(cadre.hauteur - marge - (v / echelle) * (cadre.hauteur - 2 * marge)),
  }));
  return {
    trace: points.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(""),
    fin: points[points.length - 1] ?? { x: marge, y: cadre.hauteur - marge },
  };
}

/** Un anneau : son rayon, la longueur de son arc plein et celle de son tour. */
export function anneau(
  part: number,
  cote: number,
  trait: number,
): { rayon: number; plein: number; tour: number } {
  const rayon = (cote - trait) / 2 - 2;
  const tour = 2 * Math.PI * rayon;
  return {
    rayon,
    plein: r1(tour * Math.min(1, Math.max(0, part))),
    tour: r1(tour),
  };
}

/** La largeur d'une barre de rang, en pour cent : jamais invisible quand il y a quelque chose. */
export function largeurDeRang(valeur: number, max: number): number {
  if (!(valeur > 0) || !(max > 0)) return 0;
  return Math.min(100, Math.max(4, Math.round((valeur / max) * 100)));
}

/** Un jour de présence : vide, un peu, beaucoup — face à la médiane de ses jours actifs. */
export function niveauxDePresence(gestes: readonly number[]): (0 | 1 | 2)[] {
  const actifs = gestes.filter((n) => n > 0).sort((a, b) => a - b);
  const mediane = actifs[Math.floor(actifs.length / 2)] ?? 0;
  return gestes.map((n) => (n <= 0 ? 0 : n >= mediane ? 2 : 1));
}
