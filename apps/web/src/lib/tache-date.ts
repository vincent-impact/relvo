import { jourParis } from "@relvo/db/temps";

// LE CALENDRIER ET LES MOLETTES D'UNE TÂCHE (M38.3) — leurs calculs, purs :
// la grille d'un mois, le jour dit en clair, l'heure proposée, les minutes
// d'une molette. Un jour est « AAAA-MM-JJ », un mois « AAAA-MM », lus en UTC :
// ce sont des jours de calendrier, pas des instants.

const UTC = { timeZone: "UTC" } as const;
const date = (jour: string) => new Date(`${jour}T00:00:00.000Z`);
const jourDe = (d: Date) => d.toISOString().slice(0, 10);
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const moisDe = (jour: string) => jour.slice(0, 7);

/** Le mois d'avant, ou d'après. */
export function moisVoisin(mois: string, pas: number): string {
  const d = date(`${mois}-01`);
  d.setUTCMonth(d.getUTCMonth() + pas);
  return jourDe(d).slice(0, 7);
}

/** « Décembre 2026 ». */
export function nomDuMois(mois: string): string {
  return majuscule(
    date(`${mois}-01`).toLocaleDateString("fr-FR", {
      month: "long",
      year: "numeric",
      ...UTC,
    }),
  );
}

export type CaseDuMois = {
  jour: string;
  numero: number;
  /** Faux pour les jours du mois d'avant et d'après qui complètent les semaines. */
  duMois: boolean;
  /** « 15 décembre » : ce qu'un lecteur d'écran en dit. */
  libelle: string;
};

/** Les semaines entières qui couvrent le mois, du lundi au dimanche. */
export function grilleDuMois(mois: string): CaseDuMois[] {
  const premier = date(`${mois}-01`);
  // Lundi = 0 … dimanche = 6.
  const decalage = (premier.getUTCDay() + 6) % 7;
  const dernier = new Date(premier);
  dernier.setUTCMonth(dernier.getUTCMonth() + 1, 0);
  const jours = decalage + dernier.getUTCDate();
  const cases = Math.ceil(jours / 7) * 7;
  return Array.from({ length: cases }, (_, i) => {
    const d = new Date(premier);
    d.setUTCDate(1 - decalage + i);
    return {
      jour: jourDe(d),
      numero: d.getUTCDate(),
      duMois: jourDe(d).startsWith(mois),
      libelle: d.toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        ...UTC,
      }),
    };
  });
}

/**
 * Le jour d'une tâche, en clair, en deux temps : le MOT qu'on lit d'abord —
 * « Aujourd'hui », « Demain », « Hier », sinon le jour de la semaine — et le
 * DÉTAIL : la date entière pour un mot relatif, « 18 décembre » sinon.
 */
export function jourEnClair(
  jour: string,
  now: Date,
): { mot: string; detail: string } {
  const ecart = Math.round(
    (date(jour).getTime() - date(jourParis(now)).getTime()) / 86_400_000,
  );
  const d = date(jour);
  const entiere = d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...UTC,
  });
  if (ecart === 0) return { mot: "Aujourd'hui", detail: entiere };
  if (ecart === 1) return { mot: "Demain", detail: entiere };
  if (ecart === -1) return { mot: "Hier", detail: entiere };
  return {
    mot: majuscule(d.toLocaleDateString("fr-FR", { weekday: "long", ...UTC })),
    detail: d.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      // L'année ne se dit que quand ce n'est pas celle en cours.
      ...(jour.slice(0, 4) === jourParis(now).slice(0, 4)
        ? {}
        : { year: "numeric" }),
      ...UTC,
    }),
  };
}

/** L'heure qu'on propose à qui en ajoute une : la prochaine demi-heure, à Paris. */
export function heureProposee(now: Date): string {
  const [h, m] = now
    .toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Europe/Paris",
    })
    .split(":")
    .map(Number) as [number, number];
  const minutes = h * 60 + m;
  const prochaine = (Math.floor(minutes / 30) + 1) * 30;
  const borne = prochaine % (24 * 60);
  return `${String(Math.floor(borne / 60)).padStart(2, "0")}:${String(borne % 60).padStart(2, "0")}`;
}

/**
 * Les minutes d'une molette : de cinq en cinq — plus la minute exacte de la
 * tâche quand Relvo l'a posée entre deux (« 10:32 »), pour ne pas la perdre.
 */
export function minutesDeMolette(courante: string): string[] {
  const pas = Array.from({ length: 12 }, (_, i) =>
    String(i * 5).padStart(2, "0"),
  );
  return pas.includes(courante) ? pas : [...pas, courante].sort();
}
