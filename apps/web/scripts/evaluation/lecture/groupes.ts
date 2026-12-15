import { LECTURE_GROUPES } from "../../../src/server/ia/config";
import {
  GROUPE_MONTRE,
  avantLecture,
  contexteLecture,
  deciderLecture,
  proposerCandidats,
  sansOuverture,
  tacheDansLeSujet,
  type CheminLecture,
  type ContexteLecture,
  type NatureLecture,
  type SortieLectureGroupe,
} from "../../../src/server/ia/lecture";
import { estimerJetons } from "../../../src/server/ia/produit";
import type { Donnees } from "./donnees";
import type { DonneesGroupes, MsgGroupe } from "./donnees-groupes";
import {
  ECART_DE_SALVE_MS,
  natureDe,
  type Etat,
  type Fil,
  type Sujet,
  type Tache,
} from "./etat";
import { appliquer, comptesDeLecture, type Jetons } from "./passe";

// LES GROUPES SUR LE BANC D'ESSAI (M34.2) — rejoue, compte par compte et dans
// l'ordre du temps, ce que la lecture ferait des groupes de messagerie :
//
//   · QUAND un groupe se lit : aussitôt (à la fin de la salve) quand le
//     dirigeant est mentionné ou qu'on répond à l'un de ses messages ; à la
//     fin de chaque salve quand le groupe porte un sujet en cours ou une tâche
//     ouverte ; sinon aux deux lectures du jour, le matin et à la mi-journée ;
//   · CE QUI se lit : tout ce qui s'est dit depuis la dernière lecture — les
//     quarante derniers messages au plus sont montrés ;
//   · le GARDE-FOU : six sujets nés des groupes au plus, par compte et par
//     lecture du jour ;
//   · le SILENCE : un groupe personnel ou indésirable à sa première lecture
//     est ignoré aussitôt ; un groupe gardé, après trois lectures de suite hors
//     du champ professionnel. Ignorer, c'est ne plus importer.
//
// ⚠️ RIEN n'est écrit en base : ce module ne reçoit aucun client de base, et
// l'état vit en mémoire. Le modèle est injecté (`lire`).
//
// Ce que le banc ne sait pas : la taille d'un groupe (l'agrégateur la donne,
// pas la base), et ce que le dirigeant a validé ou fermé pendant la fenêtre —
// un sujet ouvert au début le reste jusqu'au bout.

/** Les deux lectures du jour, en heures UTC : celles des deux crons (`vercel.json`). */
export const LECTURES_DU_JOUR_UTC = [6, 11] as const;

export type RaisonLecture = "mention" | "salve" | "jour";

export type LireGroupe = (a: {
  compte: string;
  contexte: ContexteLecture<unknown, unknown>["contexte"];
  /** Une lecture du jour n'attend personne : tarif différé. */
  lot: boolean;
}) => Promise<{
  sortie: SortieLectureGroupe;
  eur: number;
  jetons: Jetons;
  ms: number;
}>;

/** Un groupe, dans l'état en mémoire : une conversation, et ce qui attend d'être lu. */
export type FilGroupe = Fil & {
  conv: string;
  /** Depuis quand son canal est relié (ms) : avant, c'est de l'historique. Null : rien ne se lit. */
  connecteLe: number | null;
  /** Ce qui s'est dit depuis la dernière lecture. */
  nonLus: MsgGroupe[];
};

export type EtatGroupes = {
  groupes: Map<string, FilGroupe>;
  /** Les salves de chaque compte, dans l'ordre de leur fin. */
  salves: Map<string, { cle: string; at: number; messages: MsgGroupe[] }[]>;
};

type BaseLigne = {
  compte: string;
  cle: string;
  at: number;
  raison: RaisonLecture;
  /** Messages lus par cette lecture, et combien ont été montrés. */
  lus: number;
  montres: number;
  /** Parmi les messages lus, combien la production a rangés dans un sujet. */
  prodRanges: number;
};
export type LigneGroupeAppel = BaseLigne & {
  issue: "appel";
  /** La première lecture de ce groupe : il ne tenait aucune nature. */
  premiere: boolean;
  nature: NatureLecture;
  chemin: CheminLecture;
  critere: SortieLectureGroupe["critere"];
  c0: SortieLectureGroupe["continuite"];
  liaisonForce: SortieLectureGroupe["liaison_force"] | "aucun";
  creuxModele: boolean;
  /** Le modèle voulait un sujet. */
  meriteBrut: boolean;
  /** Messages désignés qui entrent dans le sujet. */
  designes: number;
  sansDesignation: boolean;
  /** Le garde-fou a retenu l'ouverture d'un sujet. */
  garde: boolean;
  sujet: string | null;
  simule: boolean;
  taches: number;
  tachesDansLeSujet: number;
  /** Tâches dont le numéro de message ne désignait rien. */
  tachesSansMessage: number;
  reglees: number;
  sansObjet: number;
  /** Ce que cette lecture fait du groupe : rien, ou le faire taire. */
  silence: "aussitot" | "serie" | null;
  lot: boolean;
  fixe: number;
  jetons: Jetons;
  eur: number;
  ms: number;
};
export type LigneGroupe =
  | (BaseLigne & { issue: "creux" | "notice" })
  | (BaseLigne & { issue: "echec"; motif: string })
  | LigneGroupeAppel;

/** Le détail d'une lecture — jamais imprimé : écrit dans un fichier, sur son propre compte seulement. */
export type DetailGroupe = {
  at: string;
  groupe: string;
  raison: RaisonLecture;
  messages: { n: number; sens: string; auteur: string | null; texte: string }[];
  actualiteAvant: { titre: string; sujet: string | null } | null;
  tachesOuvertes: string[];
  precedents: string[];
  candidats: { ref: string; titre: string; indices: string[] }[];
  /** Les sujets où la production a rangé ces messages. */
  production: string[];
  sortie: SortieLectureGroupe;
  decision: CheminLecture;
  designes: number[];
  preuve: string | null;
  garde: boolean;
  silence: "aussitot" | "serie" | null;
  sujet: { ref: string; titre: string; simule: boolean } | null;
  taches: { titre: string; message: number | null; dansLeSujet: boolean }[];
  tachesReglees: string[];
};

export type ResultatGroupes = {
  lignes: LigneGroupe[];
  appels: number;
  eur: number;
  /** Messages arrivés dans un groupe ignoré : non importés. */
  nonImportes: number;
  /** Messages d'avant la connexion du numéro : jamais lus. */
  historique: number;
  /** Messages qui attendaient encore une lecture à la fin de la fenêtre. */
  enAttente: number;
  /** Groupes que la passe a fait taire. */
  ignores: { compte: string; comment: "aussitot" | "serie" }[];
  sujetsSimules: { compte: string; critere: string | null; lectures: number }[];
};

export type OptionsGroupes = {
  lire: LireGroupe;
  plafondEur?: number;
  /** Groupes lus de front à une lecture du jour. */
  parallele?: number;
  essais?: number;
  attenteMs?: number;
  detail?: (d: DetailGroupe) => void;
  progres?: (appels: number, eur: number) => void;
};

/**
 * L'état de départ des groupes, au début de la fenêtre : ce que chacun tient
 * (nature, ignoré ou non), les sujets qu'il portait, ses tâches ouvertes, et
 * son ACTUALITÉ DE DÉPART — le titre et le résumé du sujet ouvert le plus
 * récent, comme au passage (M34.5). Les sujets sont ceux de l'état du banc.
 */
export function construireGroupes(
  d: Donnees,
  g: DonneesGroupes,
  etat: Etat,
): EtatGroupes {
  const debut = d.debut.getTime();
  const vivants = new Set(g.messages.map((m) => m.conv));
  const groupes = new Map<string, FilGroupe>();
  const parConv = new Map<string, FilGroupe>();

  for (const c of g.groupes) {
    const jugeAvant = !!c.jugeLe && new Date(c.jugeLe).getTime() < debut;
    const f: FilGroupe = {
      cle: `${c.compte}|grp:${c.id}`,
      compte: c.compte,
      canal: "whatsapp",
      genre: "whatsapp-groupe",
      adresses: [],
      contacts: new Set(),
      nom: c.titre,
      objet: null,
      nature: jugeAvant ? natureDe(c.nature) : null,
      serie: 0,
      // Un groupe dont un message de la fenêtre a été importé n'était pas ignoré alors.
      ignoree: c.etat === "ignored" && !vivants.has(c.id),
      convs: new Set([c.id]),
      filsVus: new Set(),
      actualite: null,
      actuId: 0,
      actuMsgs: 0,
      precedents: [],
      suivis: new Set(),
      taches: [],
      conv: c.id,
      connecteLe: c.connecteLe ? new Date(c.connecteLe).getTime() : null,
      nonLus: [],
    };
    groupes.set(f.cle, f);
    parConv.set(c.id, f);
  }

  // Les sujets qu'un groupe portait avant la fenêtre, du plus récent au plus ancien.
  const histo = new Map<string, [string, number][]>();
  for (const a of g.avant) {
    const f = parConv.get(a.conv);
    const s = etat.sujets.get(a.sujet);
    if (!f || !s) continue;
    const at = new Date(a.dernier).getTime();
    f.suivis.add(s.id);
    s.cles.add(f.cle);
    s.at = Math.max(s.at, at);
    (histo.get(f.cle) ?? histo.set(f.cle, []).get(f.cle)!).push([s.id, at]);
  }
  for (const [cle, h] of histo) {
    const f = groupes.get(cle)!;
    h.sort((a, b) => b[1] - a[1]);
    const ouvert = h.find(([id]) => etat.sujets.get(id)?.etat === "open");
    if (ouvert) {
      const s = etat.sujets.get(ouvert[0])!;
      f.actualite = {
        titre: s.titre.slice(0, 60),
        resume: s.resume.slice(0, 200),
        sujet: s.id,
        at: ouvert[1],
      };
    }
    f.precedents = h
      .map(([id]) => id)
      .filter((id) => id !== f.actualite?.sujet)
      .slice(0, 4);
  }
  for (const t of g.taches) {
    const f = parConv.get(t.conv);
    if (!f || (t.sujet && !etat.sujets.has(t.sujet))) continue;
    f.taches.push({
      id: t.id,
      titre: t.titre,
      date: t.date,
      sujet: t.sujet,
      sujetRef: null,
      at: new Date(t.cree).getTime(),
      actu: -1,
      simule: false,
    });
  }

  // Les salves : la lecture se joue une minute après le dernier message.
  const parGroupe = new Map<string, MsgGroupe[]>();
  for (const m of g.messages) {
    const f = parConv.get(m.conv);
    if (!f) continue;
    (parGroupe.get(f.cle) ?? parGroupe.set(f.cle, []).get(f.cle)!).push(m);
  }
  const salves: EtatGroupes["salves"] = new Map();
  for (const [cle, ms] of parGroupe) {
    const f = groupes.get(cle)!;
    const file =
      salves.get(f.compte) ?? salves.set(f.compte, []).get(f.compte)!;
    let courante: MsgGroupe[] = [];
    const fermer = () => {
      if (!courante.length) return;
      file.push({
        cle,
        at: new Date(courante.at(-1)!.at).getTime() + ECART_DE_SALVE_MS,
        messages: courante,
      });
      courante = [];
    };
    for (const m of ms) {
      const dernier = courante.at(-1);
      if (
        dernier &&
        new Date(m.at).getTime() - new Date(dernier.at).getTime() >
          ECART_DE_SALVE_MS
      ) {
        fermer();
      }
      courante.push(m);
    }
    fermer();
  }
  for (const file of salves.values()) file.sort((a, b) => a.at - b.at);
  return { groupes, salves };
}

/** Les instants des lectures du jour dans la fenêtre `]debut, fin]`. */
export function lecturesDuJour(debut: Date, fin: Date): number[] {
  const ticks: number[] = [];
  const jour = new Date(
    Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth(), debut.getUTCDate()),
  );
  for (
    ;
    jour.getTime() <= fin.getTime();
    jour.setUTCDate(jour.getUTCDate() + 1)
  ) {
    for (const h of LECTURES_DU_JOUR_UTC) {
      const t = jour.getTime() + h * 3_600_000;
      if (t > debut.getTime() && t <= fin.getTime()) ticks.push(t);
    }
  }
  return ticks;
}

/** Le groupe porte-t-il un sujet en cours ou une tâche ouverte ? C'est ce qui le fait lire à la salve. */
export function porteUnSuivi(f: Fil, etat: Etat): boolean {
  return (
    f.taches.length > 0 ||
    [...f.suivis].some((id) => etat.sujets.get(id)?.etat === "open")
  );
}

/** Joue les groupes sur l'état donné. Les comptes avancent de front ; dans un compte, le temps est suivi. */
export async function jouerGroupes(
  d: Donnees,
  eg: EtatGroupes,
  etat: Etat,
  o: OptionsGroupes,
): Promise<ResultatGroupes> {
  const comptes = comptesDeLecture(d);
  const numeros = { sujet: 0, tache: 0 };
  const lignes: LigneGroupe[] = [];
  const ignores: ResultatGroupes["ignores"] = [];
  const titreProd = new Map(d.sujets.map((s) => [s.id, s.titre]));
  const plafond = o.plafondEur ?? Infinity;
  const essais = o.essais ?? 3;
  let eur = 0;
  let appels = 0;
  let nonImportes = 0;
  let historique = 0;

  /** Une lecture : ce qui attend dans le groupe, lu en une fois. */
  const lireLeGroupe = async (
    f: FilGroupe,
    raison: RaisonLecture,
    at: number,
    /** Le garde-fou : prend une place pour un sujet à ouvrir, et dit s'il en restait une. */
    prendreUnSujet: () => boolean,
  ): Promise<void> => {
    const messages = f.nonLus;
    f.nonLus = [];
    if (!messages.length) return;
    const base: BaseLigne = {
      compte: f.compte,
      cle: f.cle,
      at,
      raison,
      lus: messages.length,
      montres: Math.min(messages.length, GROUPE_MONTRE.messages),
      prodRanges: messages.filter((m) => m.sujetProd).length,
    };
    const sujetActu = f.actualite?.sujet
      ? (etat.sujets.get(f.actualite.sujet) ?? null)
      : null;

    const avant = avantLecture({
      conversation: {
        genre: f.genre,
        ignoree: false,
        actualiteAvecSujet: !!sujetActu,
        tachesOuvertes: f.taches.length,
      },
      messages: messages.map((m) => ({
        sens: m.sens,
        texte: m.texte,
        pieces: m.pieces.length,
        bruit: null,
      })),
      nouveauFil: false,
    });
    // Rien à lire, ou rien qui apporte quoi que ce soit : le repère avance, sans appel.
    if (avant.issue === "creux" || avant.issue === "notice") {
      lignes.push({ ...base, issue: avant.issue });
      return;
    }
    if (avant.issue !== "lire") return;
    if (eur > plafond) {
      lignes.push({ ...base, issue: "echec", motif: "plafond" });
      return;
    }

    const precedents = f.precedents
      .map((id) => etat.sujets.get(id))
      .filter((s): s is Sujet => !!s && s !== sujetActu)
      .slice(0, 2);
    for (const t of f.taches) {
      t.sujetRef = t.sujet ? (etat.sujets.get(t.sujet)?.ref ?? null) : null;
    }
    // Dans un groupe, « le même contact » est l'auteur d'un message.
    const auteurs = [
      ...new Set(
        messages
          .filter((m) => m.sens === "incoming")
          .map((m) => m.exp?.trim().toLowerCase())
          .filter((x): x is string => !!x),
      ),
    ];
    const candidats = proposerCandidats({
      contact: auteurs,
      participants: [],
      contacts: f.contacts,
      objets: [],
      at,
      sujets: [...etat.sujets.values()].filter((s) => s.compte === f.compte),
      exclus: new Set([...(sujetActu ? [sujetActu] : []), ...precedents]),
      large: avant.large,
    });
    const c = contexteLecture<Sujet, Tache>({
      compte: comptes.get(f.compte)!,
      conversation: {
        genre: f.genre,
        nom: f.nom,
        objet: null,
        participants: 0,
        membres: null,
        nature: f.nature,
      },
      actualite: f.actualite,
      sujetActu,
      precedents,
      sujetDuFil: null,
      candidats,
      taches: f.taches,
      messages: messages.map((m) => ({
        sens: m.sens,
        nom: m.nom ?? m.exp,
        objet: null,
        texte: m.texte,
        pieces: m.pieces,
        at: m.at,
      })),
      at,
    });
    const montres = messages.slice(c.premier);
    const lot = raison === "jour";

    for (let essai = 1; ; essai++) {
      try {
        const r = await o.lire({ compte: f.compte, contexte: c.contexte, lot });
        eur += r.eur;
        appels++;
        o.progres?.(appels, eur);
        const premiere = f.nature === null;
        const actualiteAvant = f.actualite
          ? { titre: f.actualite.titre, sujet: sujetActu?.titre ?? null }
          : null;
        let d1 = deciderLecture<Sujet, Tache>({
          natureTenue: f.nature,
          aActualite: !!f.actualite,
          sujetActu,
          listes: c.listes,
          origine: c.origine,
          tacheDe: c.tacheDe,
          tachesOuvertes: f.taches.map((t) => t.titre),
          groupe: { montres: c.messagesMontres },
          sortie: r.sortie,
        });
        // Le garde-fou ne vaut que pour les lectures du jour.
        let garde = false;
        if (d1.ouvre && raison === "jour" && !prendreUnSujet()) {
          d1 = sansOuverture(d1);
          garde = true;
        }
        const a = appliquer(
          etat,
          f,
          { at, messages: [] },
          r.sortie,
          d1,
          numeros,
        );
        const designes = d1.designes ?? [];
        if (a.sujet) {
          // Le sujet porte désormais les auteurs des messages qu'il a pris.
          for (const n of designes) {
            const m = montres[n - 1];
            const auteur =
              m?.sens === "incoming" && m.exp?.trim().toLowerCase();
            if (auteur) a.sujet.adresses.add(auteur);
          }
        }
        // Le silence : aussitôt à la première lecture, sinon la série (dans `appliquer`).
        let silence: "aussitot" | "serie" | null = f.ignoree ? "serie" : null;
        if (
          !f.ignoree &&
          d1.ignorer &&
          f.suivis.size === 0 &&
          f.taches.length === 0
        ) {
          f.ignoree = true;
          silence = "aussitot";
        }
        if (silence) ignores.push({ compte: f.compte, comment: silence });

        const s = r.sortie;
        o.detail?.({
          at: new Date(at).toISOString(),
          groupe: f.nom,
          raison,
          messages: montres.map((m, i) => ({
            n: i + 1,
            sens: m.sens,
            auteur: m.nom ?? m.exp,
            texte: m.texte.trim().slice(0, 300),
          })),
          actualiteAvant,
          tachesOuvertes: [...c.tacheDe.values()].map((t) => t.titre),
          precedents: c.montres.map((x) => x.titre),
          candidats: candidats.map((k) => ({
            ref: k.sujet.ref,
            titre: k.sujet.titre,
            indices: k.indices,
          })),
          production: [
            ...new Set(
              messages
                .map((m) => m.sujetProd)
                .filter((x): x is string => !!x)
                .map((id) => titreProd.get(id) ?? "(sujet effacé)"),
            ),
          ],
          sortie: s,
          decision: d1.chemin,
          designes,
          preuve: d1.preuve,
          garde,
          silence,
          sujet: a.sujet
            ? { ref: a.sujet.ref, titre: a.sujet.titre, simule: a.sujet.simule }
            : null,
          taches: d1.taches.map((t) => ({
            titre: t.titre,
            message: t.message ?? null,
            dansLeSujet: !!a.sujet && tacheDansLeSujet(t, d1.designes),
          })),
          tachesReglees: d1.reglees.map((t) => t.titre),
        });
        lignes.push({
          ...base,
          issue: "appel",
          premiere,
          nature: d1.nature,
          chemin: d1.chemin,
          critere: s.critere,
          c0: s.continuite,
          liaisonForce: s.liaison_sujet ? s.liaison_force : "aucun",
          creuxModele: s.creux,
          meriteBrut: s.merite_sujet,
          designes: a.sujet ? designes.length : 0,
          sansDesignation: d1.sansDesignation,
          garde,
          sujet: a.sujet?.id ?? null,
          simule: a.sujet?.simule ?? false,
          taches: d1.taches.length,
          tachesDansLeSujet: a.sujet
            ? d1.taches.filter((t) => tacheDansLeSujet(t, d1.designes)).length
            : 0,
          tachesSansMessage: d1.taches.filter((t) => t.message === null).length,
          reglees: d1.reglees.length,
          sansObjet: d1.sansObjet.length,
          silence,
          lot,
          fixe: estimerJetons(
            `${c.contexte.couches.produit}\n\n${c.contexte.couches.compte}`,
          ),
          jetons: r.jetons,
          eur: r.eur,
          ms: r.ms,
        });
        return;
      } catch (err) {
        if (essai >= essais) {
          lignes.push({
            ...base,
            issue: "echec",
            motif: String((err as Error)?.message ?? err).slice(0, 200),
          });
          return;
        }
        await new Promise((r) => setTimeout(r, (o.attenteMs ?? 2000) * essai));
      }
    }
  };

  const ticks = lecturesDuJour(d.debut, d.fin);
  const toujours = () => true;

  const compte = async (id: string) => {
    const salves = eg.salves.get(id) ?? [];
    const siens = [...eg.groupes.values()].filter((f) => f.compte === id);
    let i = 0;
    /** Fait arriver les salves closes avant `jusqua`, et lit celles qui se lisent aussitôt. */
    const avancer = async (jusqua: number) => {
      for (; i < salves.length && salves[i]!.at <= jusqua; i++) {
        const sv = salves[i]!;
        const f = eg.groupes.get(sv.cle)!;
        // Ignorer, c'est ne plus importer.
        if (f.ignoree) {
          nonImportes += sv.messages.length;
          continue;
        }
        // L'historique d'avant la connexion du numéro ne se lit pas.
        const vivants = sv.messages.filter(
          (m) =>
            f.connecteLe !== null && new Date(m.at).getTime() >= f.connecteLe,
        );
        historique += sv.messages.length - vivants.length;
        if (!vivants.length) continue;
        f.nonLus.push(...vivants);
        const mention = vivants.some((m) => m.mention);
        if (mention) await lireLeGroupe(f, "mention", sv.at, toujours);
        else if (porteUnSuivi(f, etat))
          await lireLeGroupe(f, "salve", sv.at, toujours);
      }
    };
    for (const t of ticks) {
      await avancer(t);
      // La lecture du jour : les groupes qui ont parlé, le plus récemment actif d'abord.
      const dus = siens
        .filter((f) => !f.ignoree && f.nonLus.length > 0)
        .sort(
          (a, b) =>
            b.nonLus.at(-1)!.at.localeCompare(a.nonLus.at(-1)!.at) ||
            a.cle.localeCompare(b.cle),
        )
        .slice(0, LECTURE_GROUPES.parCompte);
      let pris = 0;
      const prendreUnSujet = () =>
        pris < LECTURE_GROUPES.sujetsParLecture ? (pris++, true) : false;
      let j = 0;
      const ouvrier = async () => {
        for (;;) {
          const f = dus[j++];
          if (!f) return;
          await lireLeGroupe(f, "jour", t, prendreUnSujet);
        }
      };
      await Promise.all(
        Array.from(
          { length: o.parallele ?? LECTURE_GROUPES.groupesDeFront },
          ouvrier,
        ),
      );
    }
    await avancer(Infinity);
  };
  await Promise.all(d.comptes.map((c) => compte(c.id)));

  return {
    lignes,
    appels,
    eur,
    nonImportes,
    historique,
    enAttente: [...eg.groupes.values()].reduce(
      (n, f) => n + f.nonLus.length,
      0,
    ),
    ignores,
    sujetsSimules: [...etat.sujets.values()]
      .filter((s) => s.simule)
      .map((s) => ({
        compte: s.compte,
        critere: s.critere,
        lectures: s.evenements,
      })),
  };
}
