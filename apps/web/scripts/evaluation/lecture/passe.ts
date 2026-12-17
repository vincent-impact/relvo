// `@relvo/db/fiche-conversation` et non `@relvo/db` : la règle seule, sans le client de base.
import { actualiteApresLecture } from "@relvo/db/fiche-conversation";
import { estimerJetons } from "../../../src/server/ia/produit";
import {
  avantLecture,
  contexteLecture,
  deciderLecture,
  partirDuFil,
  proposerCandidats,
  referenceDans,
  serieFaitIgnorer,
  tacheDansLeSujet,
  type CheminLecture,
  type CompteLecture,
  type ContexteLecture,
  type DecisionLecture,
  type GenreConversation,
  type LienEcarte,
  type SortieLecture,
} from "../../../src/server/ia/lecture";
import type { Donnees } from "./donnees";
import {
  cleDuFilDe,
  natureDe,
  porteeDuFil,
  type Etat,
  type Evenement,
  type Fil,
  type Sujet,
  type Tache,
} from "./etat";

// UNE PASSE DU BANC D'ESSAI (M31.1) — rejoue les événements d'une fenêtre,
// compte par compte, dans l'ordre du temps : ce qui ne coûte aucun appel
// d'abord (conversation ignorée, filtre de bruit, message creux), puis la
// lecture, puis la décision du code, appliquée à l'état EN MÉMOIRE.
//
// ⚠️ RIEN n'est écrit en base, par construction : ce module ne reçoit aucun
// client de base. Le modèle est injecté (`lire`) — le vrai par le lanceur, un
// faux par les tests.

export type Jetons = {
  entree: number;
  cacheLecture: number;
  cacheEcriture: number;
  sortie: number;
  raisonnement: number;
};
export type Lire = (a: {
  compte: string;
  /** L'appel assemblé — la partie fixe en tête, la variable à la fin. */
  contexte: ContexteLecture<unknown, unknown>["contexte"];
  /** La boîte sert plusieurs activités : la sortie nomme celle des messages (M36.6). */
  partagee?: boolean;
}) => Promise<{
  sortie: SortieLecture & { activite?: string | null };
  eur: number;
  jetons: Jetons;
  ms: number;
}>;

type Base = {
  compte: string;
  cle: string;
  canal: "email" | "whatsapp";
  genre: GenreConversation;
  at: number;
  /** Les messages de l'événement : leur sens, et le sujet que la production leur a donné. */
  messages: {
    id: string;
    sens: "incoming" | "outgoing";
    prod: string | null;
  }[];
};
export type LigneAppel = Base & {
  issue: "appel";
  c0: SortieLecture["continuite"];
  creuxModele: boolean;
  lien: boolean;
  precedentDit: boolean;
  liaisonForce: SortieLecture["liaison_force"] | "aucun";
  indicesLiaison: string[];
  liaisonSimule: boolean | null;
  /** Le modèle a dit le lien « fort » et le message n'est pas entré par la liaison : pourquoi. */
  lienEcarte: LienEcarte | null;
  /**
   * LE RAPPEL, contre la production : quand elle a rangé ces messages dans un
   * sujet d'AVANT la fenêtre, ce sujet a-t-il été montré à la lecture, par
   * quel chemin, qu'en a dit le modèle, et y sont-ils entrés ? Null sinon.
   */
  prod: {
    montre: ProdMontre;
    /** Son rang parmi les candidats, quand il en était un. */
    rang: number | null;
    indices: string[];
    dit: string;
    rejoint: boolean;
  } | null;
  merite: boolean;
  meriteBrut: boolean;
  critere: SortieLecture["critere"];
  nature: SortieLecture["nature"];
  action: SortieLecture["action"];
  taches: number;
  tachesAvecSujet: number;
  tachesEmportees: number;
  reglees: number;
  sansObjet: number;
  sujetRegle: boolean;
  actualiteAvant: boolean;
  actualiteNative: boolean;
  actuSansSujet: boolean;
  tachesDonnees: number;
  precedents: number;
  candidats: number;
  aPart: number;
  actualiteRecrite: boolean;
  resumeRecrit: boolean;
  decision: CheminLecture;
  rouvre: boolean;
  emportes: number;
  sujet: string | null;
  simule: boolean;
  faitFil: boolean;
  /** Jetons (estimés) de la partie fixe poussée : ce que le cache devrait relire. */
  fixe: number;
  jetons: Jetons;
  eur: number;
  ms: number;
};
/** Par quel chemin le sujet choisi par la production a été montré à la lecture. */
export type ProdMontre =
  | "actualité"
  | "fil déjà rangé"
  | "sujet précédent"
  | "candidat"
  /** Il aurait été un candidat large, que la règle n'a pas donné. */
  | "candidat non donné"
  | "aucun indice";

export type Ligne =
  | (Base & { issue: "non-importe"; sujet: null })
  | (Base & { issue: "filtre"; regle: string; sujet: null })
  | (Base & {
      issue: "creux" | "notice";
      sujet: string | null;
      simule: boolean;
    })
  | (Base & { issue: "echec"; motif: string; sujet: null })
  | LigneAppel;

/** Le détail d'une décision — jamais imprimé : écrit dans un fichier, sur son propre compte seulement. */
export type Detail = {
  at: string;
  genre: GenreConversation;
  qui: string;
  objet: string | null;
  messages: {
    sens: string;
    nom: string | null;
    objet: string | null;
    texte: string;
    pieces: number;
  }[];
  actualiteAvant: { titre: string; sujet: string | null } | null;
  /** Les tâches ouvertes montrées à la lecture, par leur titre. */
  tachesOuvertes: string[];
  precedents: string[];
  candidats: { ref: string; titre: string; indices: string[] }[];
  /** Ce que la production a fait de ces messages : son sujet, et s'il a été montré à la lecture. */
  production: {
    titre: string;
    montre: ProdMontre | "né dans la fenêtre";
  } | null;
  sortie: SortieLecture;
  decision: CheminLecture;
  preuve: string | null;
  lienEcarte: LienEcarte | null;
  sujet: { ref: string; titre: string; simule: boolean } | null;
  tachesCreees: string[];
  tachesReglees: string[];
  tachesSansObjet: string[];
};

export type ResultatPasse = {
  lignes: Ligne[];
  appels: number;
  eur: number;
  /** Les sujets nés pendant la passe. */
  sujetsSimules: {
    compte: string;
    conversations: number;
    evenements: number;
    procheDe: string | null;
    critere: string | null;
  }[];
  /** Les conversations du nouveau modèle, en fin de passe. */
  filsFin: {
    compte: string;
    genre: GenreConversation;
    ignoree: boolean;
    tachesOuvertes: number;
    tachesSansSujet: number;
    tachesSimulees: number;
  }[];
};

export type OptionsPasse = {
  lire: Lire;
  /** Événements joués par compte, au plus. */
  limite?: number;
  /** Au-delà de ce coût, la passe n'appelle plus. */
  plafondEur?: number;
  parallele?: number;
  essais?: number;
  /** Attente avant un nouvel essai (ms) — nulle dans les tests. */
  attenteMs?: number;
  detail?: (d: Detail) => void;
  progres?: (appels: number, eur: number) => void;
};

/**
 * Le compte de chaque appel, tel que la lecture le lit : le dirigeant, ses
 * boîtes, son secteur, ses dossiers par leur chemin (« Général » exclu). Le
 * banc le charge lui-même, par ses sélections explicites ; il est écrit par la
 * même fonction que celui d'un vrai appel (`blocCompteLecture`).
 */
export function comptesDeLecture(d: Donnees): Map<string, CompteLecture> {
  const comptes = new Map<string, CompteLecture>();
  for (const c of d.comptes) {
    const siens = d.dossiers.filter((x) => x.compte === c.id);
    const parId = new Map(siens.map((x) => [x.id, x]));
    const chemin = (x: (typeof siens)[number]): string => {
      const pere = x.pere ? parId.get(x.pere) : undefined;
      return pere && !pere.defaut ? `${chemin(pere)} › ${x.nom}` : x.nom;
    };
    comptes.set(c.id, {
      dirigeant: c.dirigeant,
      entreprise: null,
      messageries: c.messageries,
      secteurs: c.secteurs,
      domaines: siens
        .filter((x) => !x.defaut)
        .map((x) => ({ nom: chemin(x), description: x.description || null })),
      instructionsGenerales: c.instructions,
      // Par chemin de dossier, dans l'ordre des dossiers du compte.
      instructionsDossiers: siens
        .filter((x) => !x.defaut)
        .flatMap((x) =>
          c.instructionsDossiers
            .filter((i) => i.dossier === x.id)
            .map((i) => ({ ...i, dossier: chemin(x) })),
        ),
    });
  }
  return comptes;
}

type Numeros = { sujet: number; tache: number };

/** La série d'ignorance fait-elle taire cette conversation ? */
function enSerie(f: Fil): boolean {
  return serieFaitIgnorer({
    genre: f.genre,
    serie: f.serie,
    sujetsSuivis: f.suivis.size,
    tachesOuvertes: f.taches.length,
  });
}

/**
 * APPLIQUE une décision à l'état en mémoire — ce que le domaine écrira en base
 * quand la lecture sera en route : le sujet rejoint ou ouvert, les tâches
 * créées et réglées, l'actualité et les sujets précédents, la série
 * d'ignorance. Rend ce que le rapport compte.
 */
export function appliquer(
  etat: Etat,
  f: Fil,
  e: Pick<Evenement, "at" | "messages">,
  s: SortieLecture,
  d: DecisionLecture<Sujet, Tache>,
  numeros: Numeros,
) {
  f.nature = d.nature;
  let sujet = d.sujet;
  if (d.ouvre) {
    numeros.sujet++;
    sujet = {
      id: `sim-${numeros.sujet}`,
      compte: f.compte,
      ref: `N-${String(numeros.sujet).padStart(4, "0")}`,
      titre: (
        d.ouvre.titre ??
        s.actualite?.titre ??
        f.actualite?.titre ??
        "Sans titre"
      ).slice(0, 80),
      resume: (s.actualite?.resume ?? "").slice(0, 300),
      etat: "open",
      simule: true,
      adresses: new Set(f.adresses),
      contacts: new Set(f.contacts),
      objets: new Set(),
      cles: new Set([f.cle]),
      procheDe: d.ouvre.procheDe?.ref ?? null,
      critere: d.ouvre.critere,
      evenements: 0,
      at: e.at,
    };
    etat.sujets.set(sujet.id, sujet);
  }
  const emportes = d.emporteActualite ? f.actuMsgs : 0;

  // Mémoire : l'actualité d'après — la règle du domaine, celle qui écrira en
  // base (`actualiteApresLecture`). Une autre actualité commence quand son
  // début change ; un message creux ne récrit rien.
  const tenue = f.actualite;
  const ancien = tenue?.sujet ?? null;
  const courante = tenue
    ? {
        title: tenue.titre,
        summary: tenue.resume,
        subjectId: tenue.sujet,
        since: new Date(tenue.depuis ?? tenue.at),
        at: new Date(tenue.at),
      }
    : null;
  const ecrite = !!s.actualite && !s.creux;
  const apres = actualiteApresLecture({
    courante,
    ecrite: ecrite
      ? { title: s.actualite!.titre, summary: s.actualite!.resume }
      : null,
    sujet: sujet
      ? { id: sujet.id, title: sujet.titre, summary: sujet.resume }
      : null,
    forte: d.forte,
    debut: new Date(e.at),
    at: new Date(e.at),
  });
  if (apres && apres.since.getTime() !== courante?.since.getTime()) {
    f.actuId++;
    f.actuMsgs = 0;
  }
  const actuId = f.actuId;

  // Résolution — les tâches réglées quittent la conversation.
  const retirees = new Set([...d.reglees, ...d.sansObjet]);
  if (retirees.size) f.taches = f.taches.filter((t) => !retirees.has(t));

  // Action — une tâche suit son message : dans son sujet, sinon dans la
  // conversation. Dans un groupe, son message doit être de ceux désignés.
  for (const t of d.taches) {
    numeros.tache++;
    const dedans = sujet && tacheDansLeSujet(t, d.designes) ? sujet : null;
    f.taches.push({
      id: `sim-t${numeros.tache}`,
      titre: t.titre.slice(0, 120),
      date: t.date,
      sujet: dedans?.id ?? null,
      sujetRef: dedans?.ref ?? null,
      at: e.at,
      actu: actuId,
      simule: true,
    });
  }
  // Le sujet qui prend une actualité sans sujet emporte ses messages, donc leurs tâches.
  let tachesEmportees = 0;
  if (sujet && d.emporteActualite) {
    for (const t of f.taches) {
      if (!t.sujet && t.actu === actuId) {
        t.sujet = sujet.id;
        tachesEmportees++;
      }
    }
  }
  if (sujet && d.rouvre) sujet.etat = "open";

  if (sujet) {
    f.suivis.add(sujet.id);
    sujet.cles.add(f.cle);
    sujet.evenements++;
    for (const a of f.adresses) sujet.adresses.add(a);
    for (const k of f.contacts) sujet.contacts.add(k);
    for (const m of e.messages) if (m.objet) sujet.objets.add(m.objet);
    sujet.at = e.at;
    if (s.resume_sujet && !sujet.simule)
      sujet.resume = s.resume_sujet.slice(0, 300);
    // MÊME FIL : le prochain e-mail de ce fil saura où sont rangés ceux-ci.
    for (const m of e.messages) {
      const fil = cleDuFilDe(m, m.objetNorme);
      if (fil) etat.sujetDuFil.set(porteeDuFil(f, m, fil), sujet.id);
    }
  } else if (!s.creux) f.actuMsgs += e.messages.length;

  // Les sujets précédents (C1, C2) suivent l'actualité.
  if (apres !== courante) {
    f.actualite = apres && {
      titre: apres.title,
      resume: apres.summary,
      sujet: apres.subjectId,
      at: apres.at.getTime(),
      depuis: apres.since.getTime(),
      native: ecrite ? true : tenue?.native,
    };
  }
  const nouveau = f.actualite?.sujet ?? null;
  if (ancien && ancien !== nouveau) {
    f.precedents = [ancien, ...f.precedents.filter((x) => x !== ancien)];
  }
  if (nouveau) f.precedents = f.precedents.filter((x) => x !== nouveau);
  f.precedents = f.precedents.slice(0, 4);

  // La série de « rien à faire » : ignorer, c'est ne plus importer. Un fil à
  // plusieurs ne s'ignore pas de lui-même.
  if (d.rienASur) {
    f.serie++;
    if (enSerie(f)) f.ignoree = true;
  } else f.serie = 0;

  return { sujet, emportes, tachesEmportees };
}

/** Joue une passe sur l'état donné. Les comptes avancent de front ; une conversation ne lit qu'un événement à la fois. */
export async function jouerPasse(
  d: Donnees,
  etat: Etat,
  o: OptionsPasse,
): Promise<ResultatPasse> {
  const comptes = comptesDeLecture(d);
  const numeros: Numeros = { sujet: 0, tache: 0 };
  const lignes: Ligne[] = [];
  const plafond = o.plafondEur ?? Infinity;
  const essais = o.essais ?? 3;
  let eur = 0;
  let appels = 0;

  const traiter = async (e: Evenement): Promise<Ligne> => {
    const f = etat.fils.get(e.cle)!;
    const base: Base = {
      compte: e.compte,
      cle: e.cle,
      canal: f.canal,
      genre: f.genre,
      at: e.at,
      messages: e.messages.map((m) => ({
        id: m.id,
        sens: m.sens,
        prod: m.sujetProd,
      })),
    };
    // MÊME FIL : le sujet où sont rangés les messages précédents du fil de cet
    // e-mail — et le fil est-il déjà connu de la conversation ?
    const filsDesMessages = e.messages.map((m) => ({
      m,
      fil: cleDuFilDe(m, m.objetNorme),
    }));
    const duFil = filsDesMessages
      .map(({ m, fil }) =>
        fil ? etat.sujetDuFil.get(porteeDuFil(f, m, fil)) : undefined,
      )
      .find(Boolean);
    const sFil = duFil ? (etat.sujets.get(duFil) ?? null) : null;
    const nouveauFil =
      f.canal === "email" &&
      filsDesMessages.some(({ fil }) => !fil || !f.filsVus.has(fil));

    // Un appel est-il utile ? (`avantLecture`, M31.3)
    const avant = avantLecture({
      conversation: {
        genre: f.genre,
        ignoree: f.ignoree,
        // Un fil déjà rangé fait l'actualité de départ, et elle a un sujet.
        actualiteAvecSujet:
          !!(f.actualite?.sujet && etat.sujets.has(f.actualite.sujet)) ||
          !!sFil,
        tachesOuvertes: f.taches.length,
      },
      messages: e.messages,
      nouveauFil,
    });
    // 1. Une conversation ignorée n'importe plus rien.
    if (avant.issue === "non-importe")
      return { ...base, issue: "non-importe", sujet: null };
    for (const { fil } of filsDesMessages) if (fil) f.filsVus.add(fil);

    // 2. Le filtre de bruit, sans modèle : les messages restent sans sujet.
    if (avant.issue === "filtre") {
      if (!f.nature) f.nature = natureDe(avant.nature);
      f.serie++;
      if (enSerie(f)) f.ignoree = true;
      return { ...base, issue: "filtre", regle: avant.regle, sujet: null };
    }

    // 3. Un message creux suit le sujet de l'actualité, sans appel.
    if (avant.issue === "creux" || avant.issue === "notice") {
      const s = f.actualite?.sujet
        ? (etat.sujets.get(f.actualite.sujet) ?? null)
        : null;
      return {
        ...base,
        issue: avant.issue,
        sujet: s?.id ?? null,
        simule: s?.simule ?? false,
      };
    }

    if (eur > plafond)
      return { ...base, issue: "echec", motif: "plafond", sujet: null };

    // 4. La lecture. Un e-mail qui répond dans un fil déjà rangé PART de ce
    //    sujet (`partirDuFil`) : sans actualité, il fait celle de départ.
    const depart = partirDuFil({
      actualite: f.actualite,
      sujetActu: f.actualite?.sujet
        ? (etat.sujets.get(f.actualite.sujet) ?? null)
        : null,
      sujetDuFil: sFil,
      at: e.at,
    });
    if (depart.duFil) {
      f.actualite = { ...depart.actualite!, sujet: depart.sujetActu!.id };
    }
    const sujetActu = depart.sujetActu;
    const precedents = f.precedents
      .map((id) => etat.sujets.get(id))
      .filter((s): s is Sujet => !!s && s !== sujetActu)
      .slice(0, 2);
    const duCompte = [...etat.sujets.values()].filter(
      (s) => s.compte === f.compte,
    );
    // Chaque tâche est montrée avec la référence de son sujet, s'il en a un.
    for (const t of f.taches) {
      t.sujetRef = t.sujet ? (etat.sujets.get(t.sujet)?.ref ?? null) : null;
    }
    // Les candidats du même contact partent à chaque lecture ; les plus larges
    // pour un nouveau fil, et tant que l'actualité n'a pas de sujet
    // (`avantLecture`). Dans un fil à plusieurs, le contact est l'expéditeur.
    const expediteurs = new Set(
      e.messages
        .filter((m) => m.sens === "incoming")
        .map((m) => m.exp?.trim().toLowerCase())
        .filter((x): x is string => !!x),
    );
    const aPlusieurs = f.genre === "email-fil";
    const proposition = {
      contact: aPlusieurs
        ? f.adresses.filter((a) => expediteurs.has(a))
        : f.adresses,
      participants: aPlusieurs
        ? f.adresses.filter((a) => !expediteurs.has(a))
        : [],
      contacts: f.contacts,
      objets: e.messages.map((m) => m.objet).filter((x): x is string => !!x),
      at: e.at,
      sujets: duCompte,
      exclus: new Set([
        ...(sujetActu ? [sujetActu] : []),
        ...precedents,
        ...(sFil ? [sFil] : []),
      ]),
    };
    const candidats = proposerCandidats({ ...proposition, large: avant.large });

    // LE RAPPEL : le sujet d'avant la fenêtre où la production a rangé ces
    // messages a-t-il été montré, et par quel chemin ?
    const prodId = e.messages.map((m) => m.sujetProd).find(Boolean) ?? null;
    const sProd = prodId ? (etat.sujets.get(prodId) ?? null) : null;
    const rangProd = sProd ? candidats.findIndex((k) => k.sujet === sProd) : -1;
    const montreProd: ProdMontre | null = !sProd
      ? null
      : sProd === sujetActu
        ? "actualité"
        : sProd === sFil
          ? "fil déjà rangé"
          : precedents.includes(sProd)
            ? "sujet précédent"
            : rangProd >= 0
              ? "candidat"
              : !avant.large &&
                  proposerCandidats({ ...proposition, large: true }).some(
                    (k) => k.sujet === sProd,
                  )
                ? "candidat non donné"
                : "aucun indice";
    const c = contexteLecture({
      compte: comptes.get(f.compte)!,
      conversation: {
        genre: f.genre,
        nom: f.nom,
        objet: f.objet,
        participants: f.adresses.length,
        nature: f.nature,
      },
      actualite: f.actualite,
      sujetActu,
      precedents,
      sujetDuFil: sFil,
      candidats,
      taches: f.taches,
      messages: e.messages.map((m) => ({
        sens: m.sens,
        nom: m.nom ?? m.exp,
        objet: m.objet,
        texte: m.texte,
        pieces: m.piecesNoms,
        at: m.at,
      })),
      at: e.at,
    });

    for (let essai = 1; ; essai++) {
      try {
        const r = await o.lire({ compte: e.compte, contexte: c.contexte });
        eur += r.eur;
        appels++;
        o.progres?.(appels, eur);
        const avant = {
          actualiteAvant: !!f.actualite,
          actualiteNative: !!f.actualite?.native,
          actuSansSujet: !!f.actualite && !sujetActu,
          tachesDonnees: c.tacheDe.size,
          precedents: c.montres.length,
          candidats: candidats.length,
          aPart: e.messages.filter((m) => etat.aPart.has(m.id)).length,
        };
        const actualiteAvant = f.actualite
          ? { titre: f.actualite.titre, sujet: sujetActu?.titre ?? null }
          : null;
        const d1 = deciderLecture<Sujet, Tache>({
          natureTenue: f.nature,
          aActualite: !!f.actualite,
          sujetActu,
          listes: c.listes,
          origine: c.origine,
          tacheDe: c.tacheDe,
          tachesOuvertes: f.taches.map((t) => t.titre),
          sortie: r.sortie,
        });
        const lie =
          d1.chemin === "entre-liaison"
            ? candidats.find((k) => k.sujet === d1.sujet)
            : undefined;
        const a = appliquer(etat, f, e, r.sortie, d1, numeros);
        const dit = (): string => {
          const s = r.sortie;
          if (montreProd === "actualité") return `continuité ${s.continuite}`;
          if (montreProd === "candidat") {
            if (referenceDans(s.liaison_sujet) === sProd!.ref)
              return `lien ${s.liaison_force}`;
            return s.liaison_sujet
              ? "un autre candidat désigné"
              : "aucun désigné";
          }
          if (
            montreProd === "fil déjà rangé" ||
            montreProd === "sujet précédent"
          )
            return referenceDans(s.precedent) === sProd!.ref
              ? "repris"
              : `non repris — continuité ${s.continuite}, actualité ${sujetActu ? "avec sujet" : "sans sujet"}`;
          return "non montré";
        };
        const prod = montreProd
          ? {
              montre: montreProd,
              rang: rangProd >= 0 ? rangProd + 1 : null,
              indices: rangProd >= 0 ? candidats[rangProd]!.indices : [],
              dit: dit(),
              rejoint: a.sujet === sProd,
            }
          : null;
        const sujetProd = prodId
          ? d.sujets.find((x) => x.id === prodId)
          : undefined;
        o.detail?.({
          at: new Date(e.at).toISOString(),
          genre: f.genre,
          qui: f.nom,
          objet: f.objet ?? e.messages.find((m) => m.objet)?.objet ?? null,
          messages: e.messages.slice(-6).map((m) => ({
            sens: m.sens,
            nom: m.nom ?? m.exp,
            objet: m.objet,
            texte: m.texte.trim().slice(0, 420),
            pieces: m.pieces,
          })),
          actualiteAvant,
          tachesOuvertes: [...c.tacheDe.values()].map((t) => t.titre),
          precedents: c.montres.map((s) => s.titre),
          candidats: candidats.map((k) => ({
            ref: k.sujet.ref,
            titre: k.sujet.titre,
            indices: k.indices,
          })),
          production: sujetProd
            ? {
                titre: sujetProd.titre,
                montre: montreProd ?? "né dans la fenêtre",
              }
            : null,
          sortie: r.sortie,
          decision: d1.chemin,
          preuve: d1.preuve,
          lienEcarte: d1.lienEcarte,
          sujet: a.sujet
            ? { ref: a.sujet.ref, titre: a.sujet.titre, simule: a.sujet.simule }
            : null,
          tachesCreees: d1.taches.map((t) => t.titre),
          tachesReglees: d1.reglees.map((t) => t.titre),
          tachesSansObjet: d1.sansObjet.map((t) => t.titre),
        });
        const s = r.sortie;
        return {
          ...base,
          issue: "appel",
          c0: s.continuite,
          creuxModele: s.creux,
          lien: !!s.lien,
          precedentDit: !!s.precedent,
          liaisonForce: s.liaison_sujet ? s.liaison_force : "aucun",
          indicesLiaison: lie?.indices ?? [],
          liaisonSimule:
            d1.chemin === "entre-liaison" ? !!d1.sujet?.simule : null,
          lienEcarte: d1.lienEcarte,
          prod,
          merite: d1.merite,
          meriteBrut: s.merite_sujet,
          critere: s.critere,
          nature: s.nature,
          action: s.action,
          taches: d1.taches.length,
          tachesAvecSujet: a.sujet ? d1.taches.length : 0,
          tachesEmportees: a.tachesEmportees,
          reglees: d1.reglees.length,
          sansObjet: d1.sansObjet.length,
          sujetRegle: d1.sujetRegle,
          ...avant,
          actualiteRecrite: !!s.actualite,
          resumeRecrit: !!s.resume_sujet,
          decision: d1.chemin,
          rouvre: d1.rouvre,
          emportes: a.emportes,
          sujet: a.sujet?.id ?? null,
          simule: a.sujet?.simule ?? false,
          faitFil: c.faitFil,
          fixe: estimerJetons(
            `${c.contexte.couches.produit}\n\n${c.contexte.couches.compte}`,
          ),
          jetons: r.jetons,
          eur: r.eur,
          ms: r.ms,
        };
      } catch (err) {
        if (essai >= essais) {
          return {
            ...base,
            issue: "echec",
            motif: String((err as Error)?.message ?? err).slice(0, 200),
            sujet: null,
          };
        }
        await new Promise((r) => setTimeout(r, (o.attenteMs ?? 2000) * essai));
      }
    }
  };

  const compte = async (id: string) => {
    const file = (etat.parCompte.get(id) ?? []).slice(0, o.limite ?? Infinity);
    const occupes = new Set<string>();
    const attente: Evenement[] = [];
    let i = 0;
    const prochain = (): Evenement | null => {
      while (attente.length < 40 && i < file.length) attente.push(file[i++]!);
      const j = attente.findIndex((e) => !occupes.has(e.cle));
      return j < 0 ? null : attente.splice(j, 1)[0]!;
    };
    const ouvrier = async () => {
      for (;;) {
        const e = prochain();
        if (!e) {
          if (!attente.length && i >= file.length) return;
          await new Promise((r) => setTimeout(r, 20));
          continue;
        }
        occupes.add(e.cle);
        try {
          lignes.push(await traiter(e));
        } finally {
          occupes.delete(e.cle);
        }
      }
    };
    await Promise.all(Array.from({ length: o.parallele ?? 5 }, ouvrier));
  };
  await Promise.all(d.comptes.map((c) => compte(c.id)));

  return {
    lignes,
    appels,
    eur,
    sujetsSimules: [...etat.sujets.values()]
      .filter((s) => s.simule)
      .map((s) => ({
        compte: s.compte,
        conversations: s.cles.size,
        evenements: s.evenements,
        procheDe: s.procheDe,
        critere: s.critere,
      })),
    filsFin: [...etat.fils.values()].map((f) => ({
      compte: f.compte,
      genre: f.genre,
      ignoree: f.ignoree,
      tachesOuvertes: f.taches.length,
      tachesSansSujet: f.taches.filter((t) => !t.sujet).length,
      tachesSimulees: f.taches.filter((t) => t.simule).length,
    })),
  };
}
