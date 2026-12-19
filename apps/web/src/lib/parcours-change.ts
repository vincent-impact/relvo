import { jourPlus, semaineDe } from "@/lib/accueil";
import { enLettres } from "@/lib/nombres";

// « CE QUI CHANGE » (M46.9, planches `B-Change-1` à `-8`) — le parcours de la
// mise à jour, pour un compte qui vient de passer aux activités : ce que Relvo
// est devenu, ce que le passage a fait de ses dossiers, où sont ses repères.
// Ses mots et ses règles, purs ; ses écrans sont dans
// `components/parcours/change-ecrans.tsx`.
//
// Deux écrans montrent le compte lui-même : ses ACTIVITÉS, telles que le
// passage les a reprises de ses dossiers, et chaque BOÎTE PARTAGÉE, qui se
// vérifie — on décoche l'activité qu'elle ne sert pas. Les autres sont écrits.

export const ECRANS_DE_CE_QUI_CHANGE = [
  "change",
  "principe",
  "activite",
  "connectee",
  "activites",
  "bilan",
  "reperes",
  "corrections",
] as const;

export type EcranDeChange = (typeof ECRANS_DE_CE_QUI_CHANGE)[number];

export const rangDeLEcranDeChange = (ecran: EcranDeChange) =>
  ECRANS_DE_CE_QUI_CHANGE.indexOf(ecran);

export const MOTS_DE_CE_QUI_CHANGE = {
  continuer: "Continuer",
  change: {
    titre: "Relvo a changé.",
    texte:
      "Un design plus simple, plus épuré : vos tâches d’abord, et moins d’écrans. Rien n’a été perdu.",
    action: "Voir ce qui change",
    plusTard: "Plus tard",
  },
  principe: {
    titre: "Le principe reste le même.",
    texte:
      "Vos conversations créent des tâches. Vos tâches ouvrent des sujets. En plus simple.",
  },
  activite: {
    titre: "Le nouveau : l’activité.",
    texte:
      "Une entreprise, un magasin, votre vie personnelle. Vos dossiers principaux sont devenus des activités ; leurs sous-dossiers, des dossiers avec une icône.",
  },
  connectee: {
    titre: "Une activité est connectée.",
    texte:
      "Elle est reliée à ses propres boîtes de messagerie, et possède ses instructions IA, que vous pouvez commander selon vos process.",
  },
  activites: {
    titre: "Voici vos activités.",
    texte:
      "Je les ai reprises de vos dossiers. Vos boîtes restent reliées : rien à reconnecter.",
    aVerifier: "À vérifier",
    verifiee: "Vérifiée",
    corriger: "Corriger dans Activités",
  },
  boite: {
    note: "Décochez une activité si cette boîte ne la sert pas. Une boîte qui n’en sert qu’une y range tout, sans rien demander.",
  },
  bilan: {
    titre: "Nouveau : votre Bilan.",
    texte:
      "Votre efficacité, votre performance, et la pression qui arrive face à votre réponse. Dans Paramètres › Bilan.",
  },
  reperes: {
    titre: "Vos repères ont bougé.",
    lignes: [
      {
        avant: "Le Calendrier",
        maintenant: "Sur l’accueil, sous « Aujourd’hui »",
      },
      { avant: "Vos dossiers", maintenant: "Dans Paramètres › Activités" },
      { avant: "Canaux", maintenant: "Chaque boîte est dans ses activités" },
      {
        avant: "Valider, fermer un sujet",
        maintenant: "Terminer, ou mettre à la corbeille",
      },
      { avant: "Préférences", maintenant: "Paramètres › Assistant" },
    ],
  },
  corrections: {
    titre: "Et beaucoup de corrections.",
    // Chaque phrase dit ce qui est livré et testé (`ecarts`, « « Ce qui
    // change » annonce ce qui est livré ») : M49.3, M31 et M34, M49.2, les
    // recherches des listes et de l'échange.
    lignes: [
      "Les contacts en double sont réunis.",
      "Je comprends mieux vos messages.",
      "Chaque e-mail affiche le bon expéditeur.",
      "Je cherche mieux : un message, un contact, un sujet.",
    ],
    plusLoin: "Pour aller plus loin",
    action: "Voir mes tâches",
    revoir: "Revoir la présentation",
  },
} as const;

/** « Vérifier compta@ » */
export const motDeLaVerification = (courte: string) => `Vérifier ${courte}`;

// ── Ses activités, et ses boîtes partagées ───────────────────────────────────

/** Ce que le domaine dit d'une activité (`arbreDesActivites`). */
export type ActiviteDuCompte = {
  id: string;
  name: string;
  color: string;
  boites: readonly { id: string; courte: string }[];
  whatsapp: boolean;
  /** Combien de dossiers elle a. */
  dossiers: number;
};

export type ActiviteReprise = {
  id: string;
  name: string;
  color: string;
  /** « contact@ · commandes@ · 5 dossiers » */
  dire: string;
};

export type BoitePartagee = {
  id: string;
  /** « compta@ » */
  courte: string;
  /** Les activités qu'elle sert, par leur identifiant. */
  activites: string[];
};

/**
 * LES BOÎTES PARTAGÉES du compte : celles qui servent plus d'une activité,
 * dans l'ordre où elles ont été reliées. Ce sont elles qui se vérifient — une
 * boîte qui n'en sert qu'une y range tout, il n'y a rien à en dire.
 */
export function boitesPartagees(
  activites: readonly ActiviteDuCompte[],
): BoitePartagee[] {
  const vues = new Map<string, BoitePartagee>();
  for (const a of activites) {
    for (const b of a.boites) {
      const deja = vues.get(b.id);
      if (deja) deja.activites.push(a.id);
      else vues.set(b.id, { id: b.id, courte: b.courte, activites: [a.id] });
    }
  }
  return [...vues.values()].filter((b) => b.activites.length > 1);
}

const dossiers = (n: number) => `${n} dossier${n > 1 ? "s" : ""}`;

/**
 * LES ACTIVITÉS REPRISES, une ligne chacune : ses boîtes à elle — une boîte
 * partagée a sa propre ligne, dessous —, WhatsApp s'il la sert, ses dossiers.
 */
export function activitesReprises(
  activites: readonly ActiviteDuCompte[],
): ActiviteReprise[] {
  const partagees = new Set(boitesPartagees(activites).map((b) => b.id));
  return activites.map((a) => ({
    id: a.id,
    name: a.name,
    color: a.color,
    dire: [
      ...a.boites.filter((b) => !partagees.has(b.id)).map((b) => b.courte),
      ...(a.whatsapp ? ["WhatsApp"] : []),
      dossiers(a.dossiers),
    ].join(" · "),
  }));
}

/** « Partagée entre deux activités » */
export const direDeLaPartagee = (boite: Pick<BoitePartagee, "activites">) =>
  `Partagée entre ${enLettres(boite.activites.length)} activités`;

/**
 * CE QUE L'ÉCRAN D'UNE BOÎTE DIT, d'après ce qui est coché : elle reste
 * partagée, ou elle ne sert plus qu'une activité et y range tout.
 */
export function direDeLaBoiteAVerifier(courte: string, cochees: number) {
  if (cochees > 1) {
    return {
      titre: `${courte} sert ${enLettres(cochees)} activités.`,
      texte:
        "Elle reste partagée : je range chaque message dans l’activité qu’il concerne.",
    };
  }
  return {
    titre:
      cochees === 1
        ? `${courte} sert une activité.`
        : `${courte} ne sert aucune activité.`,
    texte:
      cochees === 1
        ? "Elle n’est plus partagée : je range tout ce qui arrive dans cette activité."
        : "Cochez au moins une activité : c’est là que je range ce qui arrive.",
  };
}

// ── Ce que le parcours garde sur le compte ───────────────────────────────────

/** Les boîtes partagées déjà vérifiées : on ne les redemande pas. */
export type BrouillonDeChange = { verifiees: string[] };

export function lireLeBrouillonDeChange(brut: unknown): BrouillonDeChange {
  const v =
    brut && typeof brut === "object"
      ? (brut as { verifiees?: unknown }).verifiees
      : null;
  return {
    verifiees: Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string")
      : [],
  };
}

/** La prochaine boîte partagée à vérifier, ou null quand toutes le sont. */
export function boiteAVerifier(
  partagees: readonly BoitePartagee[],
  brouillon: BrouillonDeChange,
): BoitePartagee | null {
  return partagees.find((b) => !brouillon.verifiees.includes(b.id)) ?? null;
}

/**
 * Une boîte vérifiée qui ne sert plus qu'une activité n'est plus partagée :
 * elle rejoint la ligne de cette activité. Ce que l'écran montre suit, sans
 * relire le compte.
 */
export function apresLaVerification(
  activites: readonly ActiviteDuCompte[],
  boite: Pick<BoitePartagee, "id" | "courte">,
  cochees: ReadonlySet<string>,
): ActiviteDuCompte[] {
  return activites.map((a) => {
    const sans = a.boites.filter((b) => b.id !== boite.id);
    return {
      ...a,
      boites: cochees.has(a.id)
        ? [...sans, { id: boite.id, courte: boite.courte }]
        : sans,
    };
  });
}

// ── La miniature de l'accueil (écran 1) ──────────────────────────────────────
// Un dessin : sa semaine est celle d'aujourd'hui, ses chiffres sont d'exemple.

export const MINIATURE_DE_L_ACCUEIL = {
  cases: [
    { mot: "Aujourd’hui", n: 2 },
    { mot: "À faire", n: 12 },
    { mot: "En retard", n: 1 },
  ],
  semaine: { faites: "9 tâches faites", restantes: "5 restantes", part: 64 },
  taches: [
    {
      quoi: "Rendez-vous fournisseur",
      heure: "10:30",
      sujet: "Fournisseur de pain",
    },
    {
      quoi: "Envoyer le devis traiteur",
      heure: null,
      sujet: "Mariage Lefèvre",
    },
  ],
} as const;

const enTete = (jour: string, options: Intl.DateTimeFormatOptions) => {
  const dit = new Date(`${jour}T00:00:00.000Z`).toLocaleDateString("fr-FR", {
    ...options,
    timeZone: "UTC",
  });
  return dit.charAt(0).toUpperCase() + dit.slice(1);
};

/** La semaine que la miniature montre : celle du jour, lundi en tête. */
export function semaineDeLaMiniature(aujourdhui: string) {
  return {
    date: enTete(aujourdhui, {
      weekday: "long",
      day: "numeric",
      month: "long",
    }),
    mois: enTete(aujourdhui, { month: "long", year: "numeric" }),
    jours: semaineDe(aujourdhui).map((jour, i) => ({
      jour,
      court: enTete(jour, { weekday: "short" }).replace(".", ""),
      numero: Number(jour.slice(8)),
      aujourdhui: jour === aujourdhui,
      // Des points d'exemple : un retard la veille, une tâche dans deux jours.
      point:
        jour === aujourdhui
          ? ("jour" as const)
          : jour === jourPlus(aujourdhui, -1)
            ? ("retard" as const)
            : jour === jourPlus(aujourdhui, 2) || i === 4
              ? ("tache" as const)
              : null,
    })),
  };
}

// ── La miniature du Bilan (écran 6) ──────────────────────────────────────────

export const MINIATURE_DU_BILAN = {
  efficacite: {
    nom: "Efficacité",
    sous: "Le travail achevé",
    part: 64,
    dire: "9 faites sur 14",
    note: "3 prévues plus tard ne comptent pas",
  },
  performance: {
    nom: "Performance",
    sous: "Face à votre moyenne",
    ecart: "+22",
    dire: "4,4 tâches par jour",
    note: "d’habitude 3,6",
  },
  elan: {
    nom: "Votre élan",
    sous: "tâches résolues, par semaine",
    semaines: [
      { n: 11, etoile: false },
      { n: 16, etoile: true },
      { n: 9, etoile: false },
      { n: 13, etoile: true },
      { n: 14, etoile: true },
      { n: 9, etoile: false },
    ],
    legende: { etoile: "semaine finie sans retard", moyenne: "votre moyenne" },
  },
} as const;

/** Les six semaines de l'élan : les cinq d'avant, par leur lundi, et celle-ci. */
export function semainesDeLElan(aujourdhui: string) {
  const lundi = semaineDe(aujourdhui)[0] ?? aujourdhui;
  const semaines = MINIATURE_DU_BILAN.elan.semaines;
  return semaines.map((s, i) => {
    const courante = i === semaines.length - 1;
    return {
      ...s,
      courante,
      dire: courante
        ? "cette sem."
        : new Date(
            `${jourPlus(lundi, -7 * (semaines.length - 1 - i))}T00:00:00.000Z`,
          ).toLocaleDateString("fr-FR", {
            day: "numeric",
            month: "short",
            timeZone: "UTC",
          }),
    };
  });
}
