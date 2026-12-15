import { GROUPE_MONTRE } from "../../../src/server/ia/lecture";
import type { Donnees } from "./donnees";
import type { DonneesGroupes } from "./donnees-groupes";
import type {
  EtatGroupes,
  LigneGroupe,
  LigneGroupeAppel,
  RaisonLecture,
  ResultatGroupes,
} from "./groupes";

// LE RAPPORT DES GROUPES (M34.2) — DES AGRÉGATS, et rien d'autre : des comptes,
// des parts, des coûts. Aucun titre de groupe, aucun nom, aucun texte ; les
// comptes n'y sont jamais nommés. C'est ce qui permet de l'imprimer quel que
// soit le compte lu. Module PUR.
//
// Il répond aux trois inconnues de l'étude (`backlog/etudes/groupes-et-lecture`) :
// ce que coûte un groupe lu à la salve, combien de sujets la lecture ouvre
// contre l'ancien chemin, et ce que deviennent les messages qu'elle désigne.

const pct = (a: number, b: number) =>
  b ? `${Math.round((100 * a) / b)} %` : "—";
const somme = <T>(xs: readonly T[], f: (x: T) => number) =>
  xs.reduce((n, x) => n + f(x), 0);
function compter<T>(
  xs: Iterable<T>,
  cle: (x: T) => string,
): [string, number][] {
  const c = new Map<string, number>();
  for (const x of xs) c.set(cle(x), (c.get(cle(x)) ?? 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1]);
}
const dire = (paires: [string, number][]) =>
  paires.length ? paires.map(([k, n]) => `${k} ${n}`).join(" · ") : "—";
function mediane(xs: number[]): number {
  if (!xs.length) return 0;
  const t = [...xs].sort((a, b) => a - b);
  const m = Math.floor(t.length / 2);
  return t.length % 2 ? t[m]! : (t[m - 1]! + t[m]!) / 2;
}

const RAISONS: { cle: RaisonLecture; nom: string }[] = [
  { cle: "mention", nom: "sur mention" },
  { cle: "salve", nom: "à la salve (sujet en cours ou tâche ouverte)" },
  { cle: "jour", nom: "matin et mi-journée" },
];

export function rapportDesGroupes(
  d: Donnees,
  g: DonneesGroupes,
  eg: EtatGroupes,
  r: ResultatGroupes,
): string[] {
  const R = r.lignes;
  const A = R.filter((l): l is LigneGroupeAppel => l.issue === "appel");
  const jours = (d.fin.getTime() - d.debut.getTime()) / 86_400_000;
  const v: string[] = [];

  // ── Volume ────────────────────────────────────────────────────────────────
  const parlants = new Set(g.messages.map((m) => m.conv));
  const lus = somme(R, (l) => l.lus);
  v.push(
    "== GROUPES · VOLUME ==",
    `groupes connus : ${g.groupes.length} | qui ont parlé dans la fenêtre : ${parlants.size} | messages de la fenêtre : ${g.messages.length}`,
    `messages lus : ${lus} | non importés (groupe ignoré) : ${r.nonImportes} | d'avant la connexion du numéro : ${r.historique} | encore à lire à la fin : ${r.enAttente}`,
    `groupes lus au moins une fois : ${new Set(R.map((l) => l.cle)).size}`,
  );

  // ── Quand ─────────────────────────────────────────────────────────────────
  v.push("", "== QUAND RELVO LIT ==");
  for (const { cle, nom } of RAISONS) {
    const L = R.filter((l) => l.raison === cle);
    const appels = L.filter((l) => l.issue === "appel") as LigneGroupeAppel[];
    v.push(
      `  ${nom} : ${L.length} lectures, ${somme(L, (l) => l.lus)} messages, ${appels.length} appels, ${somme(appels, (l) => l.eur).toFixed(3)} € | groupes : ${new Set(L.map((l) => l.cle)).size}`,
    );
  }
  v.push(
    `sans appel — rien qui apporte quoi que ce soit : ${R.filter((l) => l.issue === "creux").length} | rien à lire : ${R.filter((l) => l.issue === "notice").length}`,
    `messages par lecture : médiane ${mediane(R.map((l) => l.lus))}, max ${Math.max(0, ...R.map((l) => l.lus))} | lectures au-delà des ${GROUPE_MONTRE.messages} messages montrés : ${R.filter((l) => l.lus > l.montres).length} (${somme(R, (l) => l.lus - l.montres)} messages non montrés)`,
  );
  const echecs = R.filter(
    (l): l is Extract<LigneGroupe, { issue: "echec" }> => l.issue === "echec",
  );
  if (echecs.length)
    v.push(`échecs : ${dire(compter(echecs, (l) => l.motif.slice(0, 60)))}`);

  // ── Coût ──────────────────────────────────────────────────────────────────
  v.push("", "== COÛT ==");
  if (A.length) {
    const J = (k: keyof LigneGroupeAppel["jetons"]) =>
      somme(A, (l) => l.jetons[k]) / A.length;
    const entree = J("entree") + J("cacheLecture") + J("cacheEcriture");
    const parCompte = new Map<string, number>();
    for (const l of A)
      parCompte.set(l.compte, (parCompte.get(l.compte) ?? 0) + l.eur);
    const tri = [...parCompte.values()].sort((a, b) => b - a);
    const parGroupe = new Map<string, number>();
    for (const l of A)
      parGroupe.set(l.cle, (parGroupe.get(l.cle) ?? 0) + l.eur);
    const groupes = [...parGroupe.values()].sort((a, b) => b - a);
    const differe = A.filter((l) => l.lot);
    v.push(
      `appels : ${A.length} | total : ${r.eur.toFixed(3)} € | par appel : ${((100 * r.eur) / A.length).toFixed(4)} centime | au tarif différé : ${differe.length} appels, ${somme(differe, (l) => l.eur).toFixed(3)} €`,
      `entrée moyenne : ${entree.toFixed(0)} jetons (relus en cache ${J("cacheLecture").toFixed(0)} = ${pct(J("cacheLecture"), entree)}) | sortie moyenne : ${J("sortie").toFixed(0)} (dont raisonnement ${J("raisonnement").toFixed(0)}) | durée moyenne : ${(somme(A, (l) => l.ms) / A.length / 1000).toFixed(1)} s`,
      `partie fixe (consignes + compte, estimée) : ${(somme(A, (l) => l.fixe) / A.length).toFixed(0)} jetons par appel`,
      `par compte sur la fenêtre (€) : ${tri.map((x) => x.toFixed(3)).join(", ")}`,
      `par groupe sur la fenêtre (€) : max ${groupes[0]!.toFixed(3)}, médiane ${mediane(groupes).toFixed(4)} | les trois plus chers : ${groupes
        .slice(0, 3)
        .map((x) => x.toFixed(3))
        .join(", ")}`,
      `projeté sur 30 jours : max par compte ${((tri[0]! * 30) / jours).toFixed(2)} €, total ${((r.eur * 30) / jours).toFixed(2)} €`,
    );
  } else v.push("aucun appel");
  const p = g.production;
  v.push(
    `PRODUCTION, même fenêtre, sur les groupes (tri, structuration, relecture rattachés à un message de groupe) : ${p.appels} appels, ${p.eur.toFixed(3)} €`,
  );
  if (!A.length) return v;

  // ── Où vont les messages ──────────────────────────────────────────────────
  const avecSujet = A.filter((l) => l.sujet);
  const montres = somme(A, (l) => l.montres);
  const designes = somme(A, (l) => l.designes);
  const prodRanges = g.messages.filter((m) => m.sujetProd).length;
  v.push(
    "",
    "== OÙ VONT LES MESSAGES ==",
    `chemins : ${dire(compter(A, (l) => l.chemin))}`,
    `lectures qui rangent dans un sujet : ${avecSujet.length} / ${A.length} (${pct(avecSujet.length, A.length)})`,
    `messages désignés : ${designes} sur ${montres} montrés (${pct(designes, montres)}) | par lecture qui range : médiane ${mediane(avecSujet.map((l) => l.designes))}, part médiane des messages montrés ${Math.round(100 * mediane(avecSujet.map((l) => l.designes / l.montres)))} %`,
    `lectures qui désignent TOUS les messages montrés : ${avecSujet.filter((l) => l.designes === l.montres).length} (dont d'un seul message : ${avecSujet.filter((l) => l.designes === l.montres && l.montres === 1).length})`,
    `le modèle voulait un sujet sans désigner aucun message : ${A.filter((l) => l.sansDesignation).length}`,
    `PRODUCTION : ${prodRanges} messages de groupe rangés dans un sujet sur la fenêtre (${pct(prodRanges, g.messages.length)}) — la lecture en range ${designes} (${pct(designes, lus)} des messages lus)`,
  );

  // ── Sujets ────────────────────────────────────────────────────────────────
  const debut = d.debut.getTime();
  const neAvant = new Map(
    d.sujets.map((s) => [s.id, new Date(s.cree).getTime() < debut]),
  );
  const sujetsProd = new Set(
    g.messages.map((m) => m.sujetProd).filter((x): x is string => !!x),
  );
  const ouvertsProd = [...sujetsProd].filter((id) => neAvant.get(id) === false);
  const nes = r.sujetsSimules;
  const parCompteNes = compter(nes, (s) => s.compte).map(([, n]) => n);
  const gardes = A.filter((l) => l.garde);
  // D'où viennent les naissances : d'un message seul ou d'un échange, d'un
  // groupe qui en ouvre un ou plusieurs, de messages que la production tenait
  // déjà dans un sujet — et ce que le sujet né reçoit ensuite.
  const naissances = A.filter(
    (l) => l.simule && l.chemin.startsWith("nouveau"),
  );
  const nesParGroupe = compter(naissances, (l) => l.cle).map(([, n]) => n);
  v.push(
    "",
    "== SUJETS ==",
    `sujets nés des groupes : ${nes.length} (${((nes.length * 7) / jours).toFixed(0)} par semaine) | par compte : ${parCompteNes.join(", ") || "—"}`,
    `ce qui les fait mériter : ${dire(compter(nes, (s) => s.critere ?? "—"))}`,
    `nés sur mention : ${A.filter((l) => l.simule && l.chemin.startsWith("nouveau") && l.raison === "mention").length} | à la salve : ${A.filter((l) => l.simule && l.chemin.startsWith("nouveau") && l.raison === "salve").length} | matin et mi-journée : ${A.filter((l) => l.simule && l.chemin.startsWith("nouveau") && l.raison === "jour").length}`,
    `lectures qui rejoignent un sujet existant : ${A.filter((l) => l.sujet && !l.chemin.startsWith("nouveau")).length} (${dire(
      compter(
        A.filter((l) => l.sujet && !l.chemin.startsWith("nouveau")),
        (l) => l.chemin,
      ),
    )})`,
    `groupes qui font naître un sujet : ${nesParGroupe.length} | par groupe : médiane ${mediane(nesParGroupe)}, max ${nesParGroupe[0] ?? 0} | groupes qui en ouvrent trois ou plus : ${nesParGroupe.filter((n) => n >= 3).length} (${somme(
      nesParGroupe.filter((n) => n >= 3),
      (n) => n,
    )} sujets)`,
    `nés d'un seul message lu : ${naissances.filter((l) => l.lus === 1).length} | de deux à cinq : ${naissances.filter((l) => l.lus >= 2 && l.lus <= 5).length} | de plus de cinq : ${naissances.filter((l) => l.lus > 5).length}`,
    `nés de messages que la production tenait déjà dans un sujet : ${naissances.filter((l) => l.prodRanges > 0).length} | de messages qu'elle avait laissés sans sujet : ${naissances.filter((l) => l.prodRanges === 0).length}`,
    `ce que devient un sujet né : une seule lecture ${nes.filter((s) => s.lectures <= 1).length} | relu ensuite ${nes.filter((s) => s.lectures > 1).length} (médiane ${mediane(nes.filter((s) => s.lectures > 1).map((s) => s.lectures))} lectures)`,
    `garde-fou — ouvertures retenues : ${gardes.length} | le modèle voulait un sujet : ${A.filter((l) => l.meriteBrut).length} lectures`,
    `PRODUCTION : ${ouvertsProd.length} sujets ouverts depuis un groupe sur la fenêtre | ${sujetsProd.size - ouvertsProd.length} sujets d'avant la fenêtre ont reçu des messages de groupe`,
  );

  // ── Tâches ────────────────────────────────────────────────────────────────
  const taches = somme(A, (l) => l.taches);
  const dedans = somme(A, (l) => l.tachesDansLeSujet);
  v.push(
    "",
    "== TÂCHES ==",
    `créées : ${taches} | dans un sujet : ${dedans} | portées par la conversation : ${taches - dedans} | sans message désigné par le modèle : ${somme(A, (l) => l.tachesSansMessage)}`,
    `lectures qui créent une tâche : ${A.filter((l) => l.taches).length} (sur mention : ${A.filter((l) => l.taches && l.raison === "mention").length}) | réglées : ${somme(A, (l) => l.reglees)} | sans objet : ${somme(A, (l) => l.sansObjet)}`,
    `PRODUCTION : ${p.tachesCreees} tâches nées d'un message de groupe sur la fenêtre, dont ${p.tachesAvecSujet} dans un sujet`,
  );

  // ── Nature et silence ─────────────────────────────────────────────────────
  const premieres = A.filter((l) => l.premiere);
  const aussitot = r.ignores.filter((x) => x.comment === "aussitot").length;
  v.push(
    "",
    "== NATURE ET SILENCE ==",
    `premières lectures d'un groupe : ${premieres.length} | ce qu'elles disent : ${dire(compter(premieres, (l) => l.nature))}`,
    `groupes ignorés aussitôt (personnel ou indésirable à la première lecture) : ${aussitot} | après trois lectures hors du champ professionnel : ${r.ignores.length - aussitot}`,
    `groupes lus, par nature tenue à la fin : ${dire(
      compter(
        [...eg.groupes.values()].filter((f) => R.some((l) => l.cle === f.cle)),
        (f) => f.nature ?? "aucune",
      ),
    )}`,
    `PRODUCTION : ${p.ignores} groupes ignorés par Relvo sur la fenêtre`,
  );

  return v;
}
