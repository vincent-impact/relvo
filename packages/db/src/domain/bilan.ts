import { TaskStatus } from "../generated/prisma/client";
import type { TenantDb, Tx } from "../tenant";
import {
  lireLeReleve,
  retardALaFinDe,
  totalDuReleve,
  type JourDeReleve,
} from "./releve";
import {
  dateNue,
  debutDuJourParis,
  jourDecale,
  jourParis,
  jourPlus,
  lundiDe,
} from "./temps";

// LE BILAN (M47, 04 §15) — où en est le dirigeant, et ce que Relvo a fait pour
// lui. Deux familles de chiffres, jamais mêlées (invariant n° 37) ; aucune
// liste de sujets, aucun temps gagné.
//
// CHAQUE MESURE est une règle pure, et une lecture qui la nourrit : le relevé
// quotidien (`releve.ts`) pour ce qui s'est passé, les tâches pour ce qui est
// encore ouvert. Rien ne se recompte depuis le journal. Le Bilan, l'accueil et
// le backoffice lisent ces fonctions — aucun n'a de compteur à lui.
//
// ⚠️ Un écran n'affiche pas un chiffre non testé : chaque mesure a son test
// d'intégration, qui fabrique la matière et relit le chiffre (`bilan.test.ts`).

// ─────────────────────────────────────────────────────────────
// L'efficacité — le travail achevé (M47.2)
// ─────────────────────────────────────────────────────────────

export type Efficacite = {
  /** Cochées depuis lundi. */
  faites: number;
  /** Les faites, et ce qui reste à faire jusqu'à maintenant. */
  total: number;
  /** La part faite, en pour cent ; nulle quand rien n'était à faire. */
  part: number | null;
  /** Datées plus tard : elles ne comptent pas, et se disent à part. */
  plusTard: number;
  /** Elles sont toutes pour demain. */
  plusTardDemain: boolean;
};

/**
 * La règle : ce qui est fait depuis lundi, sur ce qui était à faire JUSQU'À
 * MAINTENANT — les faites, et ce qui reste en retard, du jour, ou sans date.
 * Une tâche datée plus tard ne pèse pas.
 */
export function efficacite(matiere: {
  faites: number;
  /** Ouvertes : en retard, du jour, ou sans date. */
  restantes: number;
  plusTard: number;
  /** Parmi celles de plus tard, celles de demain. */
  demain: number;
}): Efficacite {
  const total = matiere.faites + matiere.restantes;
  return {
    faites: matiere.faites,
    total,
    part: total > 0 ? Math.round((matiere.faites / total) * 100) : null,
    plusTard: matiere.plusTard,
    plusTardDemain: matiere.plusTard > 0 && matiere.demain === matiere.plusTard,
  };
}

/** Ce qui est encore ouvert, compté comme les trois listes de l'accueil. */
async function resteAFaire(db: TenantDb | Tx, now: Date) {
  const jour = debutDuJourParis(now);
  const [restantes, plusTard, demain] = await Promise.all([
    db.task.count({
      where: {
        status: TaskStatus.open,
        OR: [{ startDate: null }, { startDate: { lte: jour } }],
      },
    }),
    db.task.count({
      where: { status: TaskStatus.open, startDate: { gt: jour } },
    }),
    db.task.count({
      where: { status: TaskStatus.open, startDate: jourDecale(now, 1) },
    }),
  ]);
  return { restantes, plusTard, demain };
}

/** Les tâches faites depuis lundi, d'un relevé qui couvre la semaine. */
const faitesDepuisLundi = (releve: JourDeReleve[], aujourdhui: string) =>
  releve
    .filter((j) => j.jour >= lundiDe(aujourdhui) && j.jour <= aujourdhui)
    .reduce((n, j) => n + j.tachesFaites, 0);

/**
 * L'efficacité de la semaine en cours. C'est le chiffre de « Cette semaine »
 * sur l'accueil : ce qui reste se compte comme ses trois listes — En retard,
 * Aujourd'hui, À faire.
 */
export async function efficaciteDeLaSemaine(
  db: TenantDb | Tx,
  now: Date = new Date(),
): Promise<Efficacite> {
  const aujourdhui = jourParis(now);
  const [semaine, reste] = await Promise.all([
    lireLeReleve(db, lundiDe(aujourdhui), aujourdhui),
    resteAFaire(db, now),
  ]);
  return efficacite({
    faites: faitesDepuisLundi(semaine, aujourdhui),
    ...reste,
  });
}

// ─────────────────────────────────────────────────────────────
// La performance — le rythme, face à sa propre moyenne (M47.3)
// ─────────────────────────────────────────────────────────────

/** Le rythme se lit sur les sept derniers jours, aujourd'hui compris. */
export const RYTHME_JOURS = 7;
/** L'habitude, sur les six semaines qui les précèdent. */
export const HABITUDE_JOURS = 42;
/** Avant deux semaines de relevé, il n'y a pas d'habitude à quoi se comparer. */
export const ANCIENNETE_MIN_JOURS = 14;

export type Performance = {
  /** Tâches faites par jour, ces sept derniers jours. */
  rythme: number;
  /** Tâches faites par jour, d'habitude. */
  habitude: number;
  /** L'écart, en pour cent de l'habitude. */
  ecart: number;
};

/** Le nombre de jours de `du` à `au`, les deux compris. */
const joursEntre = (du: string, au: string) =>
  Math.round((dateNue(au).getTime() - dateNue(du).getTime()) / 86_400_000) + 1;

/** Le compte a-t-il assez de relevé pour qu'on parle d'habitude ? */
export function assezDeReleve(
  depuis: string | null,
  aujourdhui: string,
): depuis is string {
  return (
    depuis !== null && depuis <= jourPlus(aujourdhui, -ANCIENNETE_MIN_JOURS)
  );
}

/**
 * La règle : les tâches faites par jour sur les sept derniers jours, face à
 * celles des six semaines d'avant — tous les jours comptés, et un compte plus
 * jeune se compare à ce qu'il a. Rien tant que le relevé a moins de deux
 * semaines, ou que l'habitude est vide : on ne dit pas un écart sur rien.
 */
export function rythmeFaceALHabitude(
  releve: JourDeReleve[],
  aujourdhui: string,
  depuis: string | null,
): Performance | null {
  if (!assezDeReleve(depuis, aujourdhui)) return null;
  const debutDuRythme = jourPlus(aujourdhui, -(RYTHME_JOURS - 1));
  const finDeLHabitude = jourPlus(debutDuRythme, -1);
  const plusLoin = jourPlus(finDeLHabitude, -(HABITUDE_JOURS - 1));
  const debutDeLHabitude = depuis > plusLoin ? depuis : plusLoin;
  const faites = (du: string, au: string) =>
    releve
      .filter((j) => j.jour >= du && j.jour <= au)
      .reduce((n, j) => n + j.tachesFaites, 0);
  const habitude =
    faites(debutDeLHabitude, finDeLHabitude) /
    joursEntre(debutDeLHabitude, finDeLHabitude);
  if (habitude === 0) return null;
  const rythme = faites(debutDuRythme, aujourdhui) / RYTHME_JOURS;
  return {
    rythme,
    habitude,
    ecart: Math.round((rythme / habitude - 1) * 100),
  };
}

/** Le premier jour du relevé qu'une mesure du Bilan peut demander. */
export const debutDuBilan = (aujourdhui: string) =>
  jourPlus(aujourdhui, -(RYTHME_JOURS + HABITUDE_JOURS - 1));

/** La performance d'un compte, maintenant. */
export async function performanceDuCompte(
  db: TenantDb | Tx,
  now: Date = new Date(),
): Promise<Performance | null> {
  const aujourdhui = jourParis(now);
  const [releve, { depuis }] = await Promise.all([
    lireLeReleve(db, debutDuBilan(aujourdhui), aujourdhui),
    totalDuReleve(db),
  ]);
  return rythmeFaceALHabitude(releve, aujourdhui, depuis);
}

// ─────────────────────────────────────────────────────────────
// L'élan — six semaines, leur moyenne, l'étoile (M47.4)
// ─────────────────────────────────────────────────────────────

/** Six semaines, celle en cours comprise. */
export const ELAN_SEMAINES = 6;

export type SemaineDElan = {
  /** Le lundi qui l'ouvre, « AAAA-MM-JJ ». */
  lundi: string;
  /** Les tâches faites dans la semaine. */
  faites: number;
  /** La semaine en cours : elle n'est pas finie, elle n'a pas d'étoile. */
  enCours: boolean;
  /** Finie sans retard : rien n'était en retard le dimanche soir, et on y a fait quelque chose. */
  etoile: boolean;
};

export type Elan = {
  /** De la plus ancienne à celle en cours. */
  semaines: SemaineDElan[];
  /** La moyenne des semaines finies que le compte a vécues. */
  moyenne: number;
};

/**
 * La règle. L'étoile d'une semaine finie se lit du jugement gardé sur son
 * dimanche (`jugerLesSemaines`) ; la dernière semaine finie, tant que le cron
 * du matin ne l'a pas jugée, se lit de `retardDeLaDerniere` — le même calcul,
 * fait à l'instant. Une semaine jamais jugée n'a pas d'étoile : on ne
 * l'invente pas après coup. Rien avant deux semaines de relevé.
 */
export function elanDesSemaines(
  releve: JourDeReleve[],
  aujourdhui: string,
  depuis: string | null,
  retardDeLaDerniere: number | null = null,
): Elan | null {
  if (!assezDeReleve(depuis, aujourdhui)) return null;
  const parJour = new Map(releve.map((j) => [j.jour, j]));
  const lundiEnCours = lundiDe(aujourdhui);
  const semaines: SemaineDElan[] = [];
  const vecues: number[] = [];
  for (let i = ELAN_SEMAINES - 1; i >= 0; i--) {
    const lundi = jourPlus(lundiEnCours, -7 * i);
    const dimanche = jourPlus(lundi, 6);
    let faites = 0;
    for (let k = 0; k < 7; k++) {
      faites += parJour.get(jourPlus(lundi, k))?.tachesFaites ?? 0;
    }
    const enCours = i === 0;
    const retard = enCours
      ? null
      : (parJour.get(dimanche)?.retardEnFinDeSemaine ??
        (i === 1 ? retardDeLaDerniere : null));
    semaines.push({
      lundi,
      faites,
      enCours,
      etoile: retard === 0 && faites > 0,
    });
    if (!enCours && dimanche >= depuis) vecues.push(faites);
  }
  return {
    semaines,
    moyenne: vecues.length
      ? vecues.reduce((n, f) => n + f, 0) / vecues.length
      : 0,
  };
}

/** Le dimanche de la dernière semaine finie. */
export const dernierDimanche = (aujourdhui: string) =>
  jourPlus(lundiDe(aujourdhui), -1);

/**
 * Ce qui était en retard à la fin de la dernière semaine finie, quand le cron
 * du matin ne l'a pas encore jugée — sinon rien à lire : le relevé le porte.
 */
export async function retardPasEncoreJuge(
  db: TenantDb | Tx,
  releve: JourDeReleve[],
  aujourdhui: string,
): Promise<number | null> {
  const dimanche = dernierDimanche(aujourdhui);
  const juge = releve.find((j) => j.jour === dimanche)?.retardEnFinDeSemaine;
  return juge == null ? retardALaFinDe(db, dimanche) : null;
}

/** L'élan d'un compte, maintenant. */
export async function elanDuCompte(
  db: TenantDb | Tx,
  now: Date = new Date(),
): Promise<Elan | null> {
  const aujourdhui = jourParis(now);
  const [releve, { depuis }] = await Promise.all([
    lireLeReleve(db, debutDuBilan(aujourdhui), aujourdhui),
    totalDuReleve(db),
  ]);
  if (!assezDeReleve(depuis, aujourdhui)) return null;
  return elanDesSemaines(
    releve,
    aujourdhui,
    depuis,
    await retardPasEncoreJuge(db, releve, aujourdhui),
  );
}

// ─────────────────────────────────────────────────────────────
// La pression, et la réponse — quatorze jours glissants (M47.5)
// ─────────────────────────────────────────────────────────────

/** Quatorze jours, aujourd'hui compris. */
export const PRESSION_JOURS = 14;

export type Verdict = "avance" | "suit" | "monte" | "depasse";
export type SousPression = "taches" | "sujets";

/**
 * Les seuils du verdict : la part de ce qui est arrivé et reste en attente.
 * Jusqu'à `suit`, on suit ; jusqu'à `monte`, la pression monte ; au-delà, elle
 * dépasse. Les sujets se terminent plus lentement qu'ils ne s'ouvrent : leurs
 * seuils sont plus larges. Ce sont ceux qui redonnent les planches.
 */
export const SEUILS_DE_PRESSION: Record<
  SousPression,
  { suit: number; monte: number }
> = {
  taches: { suit: 0.1, monte: 0.4 },
  sujets: { suit: 0.3, monte: 0.7 },
};

/**
 * Le verdict, du solde rapporté à ce qui est arrivé. On prend de l'avance
 * quand on résout plus qu'il n'arrive, au-delà du premier seuil ; sans rien
 * d'arrivé, tout ce qu'on résout est de l'avance.
 */
export function verdictDeLaPression(
  arrivees: number,
  resolues: number,
  quoi: SousPression,
): Verdict {
  const seuils = SEUILS_DE_PRESSION[quoi];
  if (arrivees === 0) return resolues > 0 ? "avance" : "suit";
  const part = (arrivees - resolues) / arrivees;
  if (part < -seuils.suit) return "avance";
  if (part <= seuils.suit) return "suit";
  if (part <= seuils.monte) return "monte";
  return "depasse";
}

export type Pression = {
  /** Un point par jour, du plus ancien à aujourd'hui. */
  jours: { jour: string; arrivees: number; resolues: number }[];
  /** La pression : ce qui est arrivé sur la période. */
  arrivees: number;
  /** La réponse : ce qui a été résolu. */
  resolues: number;
  /** Ce qui est arrivé moins ce qui est résolu — négatif quand on prend de l'avance. */
  solde: number;
  verdict: Verdict;
};

/** La règle : quatorze jours du relevé, pour les tâches ou pour les sujets. */
export function pressionEtReponse(
  releve: JourDeReleve[],
  aujourdhui: string,
  quoi: SousPression,
): Pression {
  const debut = jourPlus(aujourdhui, -(PRESSION_JOURS - 1));
  const jours = releve
    .filter((j) => j.jour >= debut && j.jour <= aujourdhui)
    .map((j) => ({
      jour: j.jour,
      arrivees: quoi === "taches" ? j.tachesArrivees : j.sujetsOuverts,
      resolues: quoi === "taches" ? j.tachesFaites : j.sujetsTermines,
    }));
  const arrivees = jours.reduce((n, j) => n + j.arrivees, 0);
  const resolues = jours.reduce((n, j) => n + j.resolues, 0);
  return {
    jours,
    arrivees,
    resolues,
    solde: arrivees - resolues,
    verdict: verdictDeLaPression(arrivees, resolues, quoi),
  };
}

/** La pression et la réponse d'un compte, tâches puis sujets. */
export async function pressionDuCompte(
  db: TenantDb | Tx,
  now: Date = new Date(),
): Promise<Record<SousPression, Pression>> {
  const aujourdhui = jourParis(now);
  const releve = await lireLeReleve(
    db,
    jourPlus(aujourdhui, -(PRESSION_JOURS - 1)),
    aujourdhui,
  );
  return {
    taches: pressionEtReponse(releve, aujourdhui, "taches"),
    sujets: pressionEtReponse(releve, aujourdhui, "sujets"),
  };
}

// ─────────────────────────────────────────────────────────────
// Ce que Relvo a fait — ce mois-ci, ou depuis toujours (M47.6)
// ─────────────────────────────────────────────────────────────

export type FaitParRelvo = {
  /** Les messages reçus qu'il a lus à la place du dirigeant. */
  lus: number;
  /** Parmi eux, ceux qui ne demandaient rien : sa lecture n'en a tiré aucune tâche. */
  sansTache: number;
  /** Les réponses qu'il a préparées, envoyées ou non. */
  preparees: number;
};

export type CeQueRelvoAFait = {
  /** Depuis le premier du mois, à Paris. */
  mois: FaitParRelvo;
  /** Depuis que le compte existe : le relevé ne s'efface pas. */
  tout: FaitParRelvo;
};

/** Le premier jour du mois d'un jour. */
export const premierDuMois = (jour: string) => `${jour.slice(0, 8)}01`;

/**
 * Ce que Relvo a fait pour un compte. C'est la seconde famille de chiffres du
 * Bilan : elle ne se mêle jamais à la première, et ne dit aucun temps gagné
 * (invariant n° 37).
 */
export async function ceQueRelvoAFait(
  db: TenantDb | Tx,
  now: Date = new Date(),
): Promise<CeQueRelvoAFait> {
  const aujourdhui = jourParis(now);
  const [mois, { total }] = await Promise.all([
    lireLeReleve(db, premierDuMois(aujourdhui), aujourdhui),
    totalDuReleve(db),
  ]);
  return {
    mois: {
      lus: mois.reduce((n, j) => n + j.messagesLus, 0),
      sansTache: mois.reduce((n, j) => n + j.messagesSansTache, 0),
      preparees: mois.reduce((n, j) => n + j.reponsesPreparees, 0),
    },
    tout: {
      lus: total.messagesLus,
      sansTache: total.messagesSansTache,
      preparees: total.reponsesPreparees,
    },
  };
}

// ─────────────────────────────────────────────────────────────
// Le Bilan, d'une lecture (M47.7)
// ─────────────────────────────────────────────────────────────

export type Bilan = {
  /** Le jour de Paris où il est lu. */
  aujourdhui: string;
  efficacite: Efficacite;
  /** Nulle tant que le relevé n'a pas deux semaines, ou sans habitude. */
  performance: Performance | null;
  /** Nul tant que le relevé n'a pas deux semaines. */
  elan: Elan | null;
  pression: Record<SousPression, Pression>;
  relvo: CeQueRelvoAFait;
};

/**
 * Tout le Bilan d'un compte : une lecture du relevé, ce qui est encore ouvert,
 * et les règles ci-dessus — celles que chaque mesure applique seule. L'écran
 * du Bilan ne lit que ceci.
 */
export async function lireLeBilan(
  db: TenantDb | Tx,
  now: Date = new Date(),
): Promise<Bilan> {
  const aujourdhui = jourParis(now);
  const [releve, { depuis, total }, reste] = await Promise.all([
    lireLeReleve(db, debutDuBilan(aujourdhui), aujourdhui),
    totalDuReleve(db),
    resteAFaire(db, now),
  ]);
  const mois = releve.filter((j) => j.jour >= premierDuMois(aujourdhui));
  return {
    aujourdhui,
    efficacite: efficacite({
      faites: faitesDepuisLundi(releve, aujourdhui),
      ...reste,
    }),
    performance: rythmeFaceALHabitude(releve, aujourdhui, depuis),
    elan: assezDeReleve(depuis, aujourdhui)
      ? elanDesSemaines(
          releve,
          aujourdhui,
          depuis,
          await retardPasEncoreJuge(db, releve, aujourdhui),
        )
      : null,
    pression: {
      taches: pressionEtReponse(releve, aujourdhui, "taches"),
      sujets: pressionEtReponse(releve, aujourdhui, "sujets"),
    },
    relvo: {
      mois: {
        lus: mois.reduce((n, j) => n + j.messagesLus, 0),
        sansTache: mois.reduce((n, j) => n + j.messagesSansTache, 0),
        preparees: mois.reduce((n, j) => n + j.reponsesPreparees, 0),
      },
      tout: {
        lus: total.messagesLus,
        sansTache: total.messagesSansTache,
        preparees: total.reponsesPreparees,
      },
    },
  };
}
