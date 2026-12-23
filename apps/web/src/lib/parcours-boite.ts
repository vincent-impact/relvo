import { z } from "zod";

// « RELIER UNE BOÎTE E-MAIL » (M46.5, planches `B-Email-*`) — ce que le
// parcours décide sans écran : ses écrans, où l'on reprend après le détour
// chez Google, ce qu'on coche au retour, ce qu'on dit d'un échec. Pur — un
// test le tient (`parcours-boite.test.ts`).
//
// LE DÉTOUR. Le cinquième écran quitte Relvo pour Google ; le navigateur
// revient sur le parcours par une adresse neuve (`?connected=1`, ou
// `?erreur=<motif>`). Ce que le parcours doit retrouver — la boîte qu'il
// reliait, l'activité d'où on l'a lancé, la page où ramène sa croix — est donc
// gardé sur le compte AVANT de partir, jamais dans l'adresse.

export const ECRANS_DE_LA_BOITE = [
  "presentation",
  "adresse",
  "avertissement",
  "continuer",
  "cases",
  "activites",
  "lecture",
] as const;
export type EcranDeLaBoite = (typeof ECRANS_DE_LA_BOITE)[number];

export function rangDeLEcranDeBoite(ecran: EcranDeLaBoite): number {
  return ECRANS_DE_LA_BOITE.indexOf(ecran);
}

/** Les quatre écrans de Google : une capture chacun, le geste désigné dessus. */
export const CAPTURES_DE_GOOGLE: Record<
  "adresse" | "avertissement" | "continuer" | "cases",
  { image: string; dit: string; titre: string }
> = {
  adresse: {
    image: "/parcours/google-1.png",
    dit: "Capture de Google : la page « Connexion », le champ de l’adresse est désigné",
    titre: "Donnez l’adresse de la boîte.",
  },
  avertissement: {
    image: "/parcours/google-2.png",
    dit: "Capture de Google : « Google n’a pas validé cette appli », le lien « Accéder à Relvo (non sécurisée) » est désigné",
    titre: "Google vous avertit : continuez.",
  },
  continuer: {
    image: "/parcours/google-3.png",
    dit: "Capture de Google : « Connectez-vous à Relvo », le bouton « Continuer » est désigné",
    titre: "Touchez « Continuer ».",
  },
  cases: {
    image: "/parcours/google-4.png",
    dit: "Capture de Google : les autorisations, la case « Tout sélectionner » est désignée",
    titre: "Cochez « Tout sélectionner ».",
  },
};

export const MOTS_DE_LA_BOITE = {
  presentation: {
    titre: "Relions votre boîte e-mail.",
    texte: "Celle où écrivent vos clients et vos fournisseurs.",
    points: [
      "Une adresse Gmail, ou votre adresse pro si vous la lisez dans Gmail.",
      "Je lis les deux dernières semaines.",
      "Rien ne part sans votre accord.",
    ],
    action: "Voir ce que Google va demander",
  },
  /**
   * LA BOÎTE N'EST PAS CHEZ GOOGLE : Relvo ne la lit pas, et le dit avant
   * qu'on parte chez Google pour rien. Un écran à côté de la présentation —
   * il ne compte pas dans les rangs que le compte garde.
   */
  ailleurs: {
    lien: "Ma boîte n’est pas chez Google",
    titre: "Je ne lis que les boîtes Google.",
    texte:
      "Si vous lisez votre courrier dans Gmail, la vôtre en est une. Ailleurs — Outlook, Orange, Free… —, je ne sais pas la lire pour l’instant.",
    revenir: "J’ai une boîte Google",
    enAttendant: "En attendant",
    fermer: "Fermer",
  },
  adresse:
    "Google ouvre une page à lui. Saisissez l’adresse que je dois lire, pas forcément la vôtre.",
  continuer: "Google rappelle l’adresse que je vais lire.",
  partir: "Continuer avec Google",
  echec: {
    cadre: "La boîte n’est pas reliée",
    reessayer: "Réessayer avec Google",
    revoir: "Revoir les captures",
  },
  activites: {
    texte: "Quelles activités sert-elle ? Le plus souvent une seule.",
    note: "Avec une seule activité, tout ce qui arrive s’y range. Avec plusieurs, je range chaque message d’après ce qu’il concerne.",
  },
  lecture: {
    texte: "Les deux dernières semaines. Je continue, même Relvo fermé.",
    taches: "Vos premières tâches",
    pendant: "Pendant que je lis",
    accueil: "Aller à l’accueil",
  },
} as const;

/** Ce que le compte garde du parcours pendant le détour chez Google. */
export type BrouillonDeBoite = {
  /** La boîte que ce passage relie — préparée avant de partir. */
  channelId: string | null;
  /** L'activité d'où on l'a lancé : c'est elle qu'elle sert, à défaut d'autre. */
  activite: string | null;
  /** Où ramène la croix : l'adresse du retour de Google ne le dit plus. */
  retour: string | null;
  /**
   * Ce passage relie À NOUVEAU une boîte que le compte a déjà, pour la passer
   * au relais (M45.10, `lib/parcours-relais.ts`) : `channelId` est la sienne.
   */
  relais: boolean;
};

export const BROUILLON_DE_BOITE_VIDE: BrouillonDeBoite = {
  channelId: null,
  activite: null,
  retour: null,
  relais: false,
};

const brouillonSchema = z.object({
  channelId: z.string().min(1).max(64).nullable().catch(null),
  activite: z.string().min(1).max(64).nullable().catch(null),
  retour: z.string().min(1).max(300).nullable().catch(null),
  relais: z.boolean().catch(false),
});

/** Le brouillon gardé sur le compte, relu sans confiance. */
export function lireLeBrouillonDeBoite(brut: unknown): BrouillonDeBoite {
  const lu = brouillonSchema.safeParse(brut);
  return lu.success ? lu.data : BROUILLON_DE_BOITE_VIDE;
}

/**
 * OÙ L'ON REPREND, et avec quoi. Trois cas :
 *
 * • la boîte de ce passage n'est PAS reliée — on n'est pas allé au bout chez
 *   Google : on reprend où l'on était, au plus tard sur l'écran qui y part ;
 * • elle EST reliée : on dit quelles activités elle sert, puis on la regarde
 *   lire — jamais en arrière, les captures ne servent plus ;
 * • elle est reliée et on ouvre le parcours POUR UNE AUTRE — depuis une
 *   activité, pour une adresse notée, pour le rejouer : ce passage-là est
 *   fini, on repart du début, à vide.
 *
 * Revenir de Google n'ouvre jamais un passage neuf. Et un passage laissé sur
 * son dernier écran y reprend : la lecture y dit où elle en est, ou qu'elle
 * est finie.
 */
export function repriseDeLaBoite(e: {
  etape: number;
  brouillon: BrouillonDeBoite;
  /** La boîte du brouillon est reliée chez son fournisseur. */
  reliee: boolean;
  /** Le compte a des activités à lui faire servir. */
  aDesActivites: boolean;
  /** L'adresse revient de Google. */
  deGoogle: boolean;
  /** L'adresse demande une boîte de plus : une activité, une adresse notée, « rejouer ». */
  pourUneAutre: boolean;
}): { ecran: number; brouillon: BrouillonDeBoite } {
  const partir = rangDeLEcranDeBoite("cases");
  const lecture = rangDeLEcranDeBoite("lecture");
  if (!e.reliee) {
    const ici = Number.isInteger(e.etape) && e.etape > 0 ? e.etape : 0;
    return { ecran: Math.min(ici, partir), brouillon: e.brouillon };
  }
  if (e.pourUneAutre && !e.deGoogle) {
    return { ecran: 0, brouillon: BROUILLON_DE_BOITE_VIDE };
  }
  return {
    ecran:
      e.etape >= lecture || !e.aDesActivites
        ? lecture
        : rangDeLEcranDeBoite("activites"),
    brouillon: e.brouillon,
  };
}

/**
 * CE QU'ON COCHE AU RETOUR — une seule case, le plus souvent : ce que la boîte
 * sert déjà (l'activité d'où on l'a reliée, celles qui l'avaient notée) ; à
 * défaut l'activité d'où le parcours est parti ; à défaut la première.
 */
export function activitesCochees(e: {
  servies: readonly string[];
  voulue: string | null;
  toutes: readonly { id: string }[];
}): string[] {
  const connues = new Set(e.toutes.map((a) => a.id));
  const servies = e.servies.filter((id) => connues.has(id));
  if (servies.length > 0) return servies;
  if (e.voulue && connues.has(e.voulue)) return [e.voulue];
  return e.toutes[0] ? [e.toutes[0].id] : [];
}

/** « contact@exemple.fr est reliée. » */
export function titreDeLaBoiteReliee(nom: string): string {
  return `${nom} est reliée.`;
}

/** « Je lis contact@exemple.fr. » — ou, la lecture finie avant qu'on parte, « J'ai lu contact@exemple.fr. » */
export function titreDeLaLecture(nom: string, enCours: boolean): string {
  return enCours ? `Je lis ${nom}.` : `J’ai lu ${nom}.`;
}

export type EchecDeLaBoite = { titre: string; message: string };

/**
 * UN RETOUR DE GOOGLE EN ÉCHEC. Sans les deux autorisations, c'est « Il manque
 * une case » — le pas où l'on se perd, et le geste qui le répare ; pour tout
 * autre motif, la phrase que les autres pages en disent.
 */
export function echecDeLaBoite(motif: string, phrase: string): EchecDeLaBoite {
  if (motif === "perimetres") {
    return {
      titre: "Il manque une case.",
      message:
        "J’ai besoin de lire la boîte et d’y répondre : sur la page de Google, cochez « Tout sélectionner ».",
    };
  }
  return { titre: "Ce n’est pas fait.", message: phrase };
}

/** « Relier contact@comptoir-arenes.fr » : le parcours, nommé par l'adresse qu'il relie. */
export function relierLAdresse(adresse: string): string {
  return `Relier ${adresse}`;
}

/**
 * L'adresse du parcours pour une boîte DE PLUS : depuis la fiche d'une
 * activité, qu'elle servira ; pour une adresse qu'une activité a notée.
 */
export function adresseDUneAutreBoite(
  base: string,
  e: { activite?: string | null; adresse?: string | null },
): string {
  const q = new URLSearchParams();
  if (e.activite) q.set("activite", e.activite);
  if (e.adresse) q.set("adresse", e.adresse);
  // Une boîte de plus se demande, même sans rien d'autre à en dire.
  if (!e.activite && !e.adresse) q.set("nouvelle", "1");
  return `${base}${base.includes("?") ? "&" : "?"}${q.toString()}`;
}
