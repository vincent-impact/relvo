import type { Donnees } from "./donnees";
import type { Etat } from "./etat";
import type { Ligne, LigneAppel, ResultatPasse } from "./passe";

// LE RAPPORT D'UNE PASSE (M31.1) — DES AGRÉGATS, et rien d'autre : des comptes,
// des parts, des coûts. Aucun titre, aucun nom, aucun texte de message ; les
// comptes n'y sont jamais nommés, seulement rangés du plus au moins actif.
// C'est ce qui permet de l'imprimer quel que soit le compte lu. Module PUR.

const pct = (a: number, b: number) =>
  b ? `${Math.round((100 * a) / b)} %` : "—";
const somme = <T>(xs: readonly T[], f: (x: T) => number) =>
  xs.reduce((n, x) => n + f(x), 0);

/** Compte par clé, du plus fréquent au moins fréquent. */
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

const GENRES = ["whatsapp", "email-personne", "email-fil"] as const;

export function rapportDeLaPasse(
  d: Donnees,
  etat: Etat,
  r: ResultatPasse,
): string[] {
  const R = r.lignes;
  const A = R.filter((l): l is LigneAppel => l.issue === "appel");
  const jours = (d.fin.getTime() - d.debut.getTime()) / 86_400_000;
  const v: string[] = [];

  // ── Volume ────────────────────────────────────────────────────────────────
  const messagesLus = somme(R, (l) => l.messages.length);
  const anciennes = compter(etat.conversationsAvant.values(), (x) => x);
  const nouvelles = new Map(R.map((l) => [l.cle, l.genre]));
  v.push(
    "== VOLUME ==",
    `messages de la fenêtre : ${d.messages.length} | joués : ${messagesLus} | événements : ${R.length}`,
    `conversations touchées — aujourd'hui : ${etat.conversationsAvant.size} (${dire(anciennes)}) | nouveau modèle : ${nouvelles.size} (${dire(compter(nouvelles.values(), (x) => x))})`,
  );

  // ── Ce qui ne coûte aucun appel ───────────────────────────────────────────
  v.push("", "== ISSUES ==");
  for (const [issue, n] of compter(R, (l) => l.issue)) {
    const ms = somme(
      R.filter((l) => l.issue === issue),
      (l) => l.messages.length,
    );
    v.push(
      `  ${issue} : ${n} événements (${pct(n, R.length)}), ${ms} messages`,
    );
  }
  const echecs = R.filter(
    (l): l is Extract<Ligne, { issue: "echec" }> => l.issue === "echec",
  );
  if (echecs.length)
    v.push(`  échecs : ${dire(compter(echecs, (l) => l.motif.slice(0, 60)))}`);

  // ── Coût ──────────────────────────────────────────────────────────────────
  v.push("", "== COÛT ==");
  if (A.length) {
    const J = (k: keyof LigneAppel["jetons"]) =>
      somme(A, (l) => l.jetons[k]) / A.length;
    const entree = J("entree") + J("cacheLecture") + J("cacheEcriture");
    const parCompte = new Map<string, number>();
    for (const l of A)
      parCompte.set(l.compte, (parCompte.get(l.compte) ?? 0) + l.eur);
    const tri = [...parCompte.values()].sort((a, b) => b - a);
    v.push(
      `appels : ${A.length} | total : ${r.eur.toFixed(3)} € | par appel : ${((100 * r.eur) / A.length).toFixed(4)} centime`,
      `entrée moyenne : ${entree.toFixed(0)} jetons (relus en cache ${J("cacheLecture").toFixed(0)} = ${pct(J("cacheLecture"), entree)}) | sortie moyenne : ${J("sortie").toFixed(0)} (dont raisonnement ${J("raisonnement").toFixed(0)}) | durée moyenne : ${(somme(A, (l) => l.ms) / A.length / 1000).toFixed(1)} s`,
      `partie fixe (consignes + compte, estimée) : ${(somme(A, (l) => l.fixe) / A.length).toFixed(0)} jetons par appel — ce que le cache devrait relire`,
      `par compte sur la fenêtre (€) : ${tri.map((x) => x.toFixed(3)).join(", ")}`,
      `projeté sur 30 jours : max ${((tri[0]! * 30) / jours).toFixed(2)} €, médiane ${((mediane(tri) * 30) / jours).toFixed(2)} €, total ${((r.eur * 30) / jours).toFixed(2)} €`,
    );
  } else v.push("aucun appel");
  const p = d.production;
  v.push(
    `PRODUCTION, même fenêtre, hors groupes (tri, structuration, relecture) : ${p.appels} appels, ${p.eur.toFixed(3)} €${p.appels ? ` (${((100 * p.eur) / p.appels).toFixed(4)} centime par appel)` : ""}`,
  );
  if (!A.length) return v;

  // ── 1 · Continuité ────────────────────────────────────────────────────────
  const natives = A.filter((l) => l.actualiteNative);
  const fortes = A.filter((l) => l.c0 === "forte");
  v.push(
    "",
    "== QUESTION 1 · CONTINUITÉ ==",
    `continuité avec l'actualité, tous les appels : ${dire(compter(A, (l) => l.c0))}`,
    `… quand l'actualité a été écrite par la lecture (${natives.length}) : ${dire(compter(natives, (l) => l.c0))}`,
    `forte avec lien cité : ${fortes.filter((l) => l.lien).length} / ${fortes.length}`,
    `appels sans actualité : ${A.filter((l) => !l.actualiteAvant).length} | forte dite sans actualité : ${A.filter((l) => !l.actualiteAvant && l.c0 === "forte").length}`,
    `actualité sans sujet au moment de l'appel : ${A.filter((l) => l.actuSansSujet).length} | dont continuité forte : ${A.filter((l) => l.actuSansSujet && l.c0 === "forte").length}`,
    `appels avec sujets précédents montrés : ${A.filter((l) => l.precedents).length} | précédent désigné : ${A.filter((l) => l.precedentDit).length}`,
  );

  // ── 2 · Liaison ───────────────────────────────────────────────────────────
  const L = A.filter((l) => l.candidats);
  const E = A.filter((l) => l.decision === "entre-liaison");
  const indice = (i: string) => {
    if (!i.startsWith("actif")) return i;
    if (i === "actif aujourd'hui" || i === "actif hier") return "actif ≤ 7 j";
    return Number(i.split(" ").at(-2)) <= 7 ? "actif ≤ 7 j" : "actif > 7 j";
  };
  const fortNonRetenu = A.filter(
    (l) => l.liaisonForce === "fort" && l.decision !== "entre-liaison",
  );
  const faibles = A.filter((l) => l.liaisonForce === "faible");
  v.push(
    "",
    "== QUESTION 2 · LIAISON ==",
    `appels avec candidats montrés : ${L.length} (${dire(compter(L, (l) => l.genre))}) | candidats en moyenne : ${L.length ? (somme(L, (l) => l.candidats) / L.length).toFixed(1) : "—"}`,
    `force du lien, appels avec candidats : ${dire(compter(L, (l) => l.liaisonForce))}`,
    `entrées par liaison : ${E.length} (${dire(compter(E, (l) => l.genre))}) | vers un sujet né dans la passe : ${E.filter((l) => l.liaisonSimule).length} | vers un sujet d'avant : ${E.filter((l) => !l.liaisonSimule).length}`,
    `indices des sujets rejoints : ${dire(
      compter(
        E.flatMap((l) => l.indicesLiaison),
        indice,
      ),
    )}`,
    `lien fort dit mais non retenu : ${fortNonRetenu.length} (${dire(compter(fortNonRetenu, (l) => `${l.lienEcarte ?? "?"} → ${l.decision}`))})`,
    `lien faible : ${faibles.length} (${dire(compter(faibles, (l) => l.decision))})`,
    `messages en tête-à-tête gardés dans un fil à plusieurs : ${somme(A, (l) => l.aPart)}`,
  );

  // ── Le rappel de la liaison, contre la production ─────────────────────────
  // Sans modèle pour la première ligne : le code a-t-il MONTRÉ le sujet que la
  // production avait choisi ? Puis ce que le modèle en a dit. La production
  // n'a pas raison d'office — elle rattache sur un titre proche — : c'est une
  // mesure de ce qui sépare les deux, pas une note.
  const P = A.filter((l) => l.prod);
  const K = P.filter((l) => l.prod!.montre === "candidat");
  v.push(
    "",
    "== LIAISON · LE RAPPEL, contre la production ==",
    `lectures dont la production rangeait les messages dans un sujet d'avant la fenêtre : ${P.length}`,
    `ce sujet était montré par : ${dire(compter(P, (l) => l.prod!.montre))}`,
    `… et rejoint : ${dire(
      compter(P, (l) => l.prod!.montre).map(([k, n]): [string, number] => [
        `${k} ${P.filter((l) => l.prod!.montre === k && l.prod!.rejoint).length} /`,
        n,
      ]),
    )}`,
  );
  for (const g of GENRES) {
    const du = P.filter((l) => l.genre === g);
    if (du.length)
      v.push(`  ${g} : ${dire(compter(du, (l) => l.prod!.montre))}`);
  }
  v.push(
    `montré comme candidat (${K.length}) — rang : ${dire(compter(K, (l) => (l.prod!.rang! <= 3 ? `rang ${l.prod!.rang}` : "rang 4 à 8")))} | indices : ${dire(
      compter(
        K.flatMap((l) => l.prod!.indices),
        indice,
      ),
    )}`,
    `… ce que le modèle en a dit : ${dire(compter(K, (l) => l.prod!.dit))}`,
    `montré comme sujet précédent ou fil déjà rangé — ce que le modèle en a dit : ${dire(
      compter(
        P.filter(
          (l) =>
            l.prod!.montre === "sujet précédent" ||
            l.prod!.montre === "fil déjà rangé",
        ),
        (l) => l.prod!.dit,
      ),
    )}`,
    `montré comme actualité — ce que le modèle en a dit : ${dire(
      compter(
        P.filter((l) => l.prod!.montre === "actualité"),
        (l) => l.prod!.dit,
      ),
    )}`,
  );

  // ── Décisions ─────────────────────────────────────────────────────────────
  v.push("", "== DÉCISIONS ==");
  for (const [k, n] of compter(A, (l) => l.decision))
    v.push(`  ${k} : ${n} (${pct(n, A.length)})`);
  for (const g of GENRES) {
    const du = A.filter((l) => l.genre === g);
    if (du.length) v.push(`  ${g} : ${dire(compter(du, (l) => l.decision))}`);
  }
  v.push(
    `réouvertures d'un sujet validé : ${A.filter((l) => l.rouvre).length}`,
  );

  // ── 3 · Ouverture ─────────────────────────────────────────────────────────
  const N = A.filter((l) => l.decision.startsWith("nouveau"));
  const cree = new Map(d.sujets.map((s) => [s.id, new Date(s.cree).getTime()]));
  const compteDe = new Map(d.sujets.map((s) => [s.id, s.compte]));
  const debut = d.debut.getTime();
  const sujetsProd = new Set(
    d.messages.map((m) => m.sujetProd).filter((x): x is string => !!x),
  );
  const neufsProd = new Set(
    [...sujetsProd].filter((id) => (cree.get(id) ?? 0) >= debut),
  );
  const parCompteSim = new Map(compter(r.sujetsSimules, (s) => s.compte));
  const parCompteProd = new Map(
    compter(neufsProd, (id) => compteDe.get(id) ?? "?"),
  );
  const couples = [
    ...new Set([...parCompteSim.keys(), ...parCompteProd.keys()]),
  ]
    .map((c) => [parCompteSim.get(c) ?? 0, parCompteProd.get(c) ?? 0] as const)
    .sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  const existantsProd = [...sujetsProd].filter((id) => !neufsProd.has(id));
  const existantsSim = new Set(
    R.filter((l) => l.sujet && !("simule" in l && l.simule)).map(
      (l) => l.sujet,
    ),
  );
  const sansTache = N.filter((l) => l.taches === 0);
  v.push(
    "",
    "== QUESTION 3 · OUVERTURE ==",
    `nouveaux sujets : ${N.length} (${dire(compter(N, (l) => l.genre))}) | par critère : ${dire(compter(N, (l) => l.critere ?? "aucun"))}`,
    `nature : ${dire(compter(N, (l) => l.nature))}`,
    `avec tâche : ${N.length - sansTache.length} | sans tâche : ${sansTache.length} (${dire(compter(sansTache, (l) => l.critere ?? "aucun"))})`,
    `messages emportés par les sujets nés d'une actualité sans sujet : ${somme(N, (l) => l.emportes)} | tâches emportées : ${somme(N, (l) => l.tachesEmportees)}`,
    `mérite dit par le modèle mais non retenu : ${A.filter((l) => l.meriteBrut && !l.decision.startsWith("nouveau")).length}`,
    `sujets ouverts : ${r.sujetsSimules.length} | « proche de » : ${r.sujetsSimules.filter((s) => s.procheDe).length} | à une seule conversation : ${r.sujetsSimules.filter((s) => s.conversations === 1).length} | à un seul événement : ${r.sujetsSimules.filter((s) => s.evenements <= 1).length}`,
    `PRODUCTION : sujets créés dans la fenêtre et portant ces messages : ${neufsProd.size}`,
    `par compte, lecture / production : ${couples.map(([a, b]) => `${a}/${b}`).join(", ") || "—"}`,
    `sujets d'avant la fenêtre qui ont reçu des messages — production : ${existantsProd.length} | lecture : ${existantsSim.size}`,
  );

  // ── 4 et 5 · Action, résolution ───────────────────────────────────────────
  const creees = somme(A, (l) => l.taches);
  const avecSujet = somme(A, (l) => l.tachesAvecSujet + l.tachesEmportees);
  const ouvertesFin = somme(r.filsFin, (f) => f.tachesOuvertes);
  v.push(
    "",
    "== QUESTIONS 4 ET 5 · ACTION, RÉSOLUTION ==",
    `tâches créées : ${creees} | événements qui en créent : ${A.filter((l) => l.taches).length} | dans un sujet : ${avecSujet} | sans sujet à la création : ${somme(A, (l) => l.taches - l.tachesAvecSujet)}`,
    `tâches créées par décision : ${dire(
      compter(
        A.flatMap((l) => Array.from({ length: l.taches }, () => l.decision)),
        (x) => x,
      ),
    )}`,
    `appels où des tâches ouvertes étaient données : ${A.filter((l) => l.tachesDonnees).length} | réglées : ${somme(A, (l) => l.reglees)} | sans objet : ${somme(A, (l) => l.sansObjet)} | événements qui en règlent : ${A.filter((l) => l.reglees || l.sansObjet).length}`,
    `sujets proposés à la validation : ${A.filter((l) => l.sujetRegle).length}`,
    `PRODUCTION, même fenêtre : créées ${p.tachesCreees} | avec sujet ${p.tachesAvecSujet} | terminées ${p.tachesTerminees} | dont par Relvo ${p.tachesTermineesParRelvo}`,
    `fin de fenêtre : tâches ouvertes ${ouvertesFin} | sans sujet ${somme(r.filsFin, (f) => f.tachesSansSujet)} | nées dans la passe ${somme(r.filsFin, (f) => f.tachesSimulees)} | conversations « à traiter » ${r.filsFin.filter((f) => f.tachesOuvertes).length} / ${r.filsFin.length}`,
    `conversations ignorées en fin de fenêtre : ${r.filsFin.filter((f) => f.ignoree).length} sur ${r.filsFin.length}`,
  );

  // ── Message par message : production × lecture ────────────────────────────
  const T = new Map<string, Map<string, number>>();
  for (const l of R) {
    for (const m of l.messages) {
      const P = !m.prod ? "aucun" : neufsProd.has(m.prod) ? "neuf" : "existant";
      const S =
        l.issue === "non-importe" || l.issue === "filtre"
          ? "écarté sans appel"
          : !l.sujet
            ? "aucun"
            : "simule" in l && l.simule
              ? "neuf"
              : l.sujet === m.prod
                ? "même sujet existant"
                : "autre sujet existant";
      const ligne = T.get(P) ?? T.set(P, new Map()).get(P)!;
      ligne.set(S, (ligne.get(S) ?? 0) + 1);
    }
  }
  v.push("", "== MESSAGE PAR MESSAGE : production × lecture ==");
  for (const P of ["existant", "neuf", "aucun"]) {
    const ligne = [...(T.get(P) ?? new Map<string, number>()).entries()].sort(
      (a, b) => b[1] - a[1],
    );
    v.push(`  production ${P} (${somme(ligne, (x) => x[1])}) : ${dire(ligne)}`);
  }
  const X = A.filter((l) =>
    l.messages.some((m) => m.prod && !neufsProd.has(m.prod)),
  );
  v.push(
    `là où la production rattachait à un sujet existant (${X.length} événements lus) : ${dire(compter(X, (l) => l.decision))}`,
  );

  // ── Creux, mémoire ────────────────────────────────────────────────────────
  const creux = A.filter((l) => l.creuxModele);
  v.push(
    "",
    "== CREUX, MÉMOIRE ==",
    `creux selon le modèle : ${creux.length} (${dire(compter(creux, (l) => `${l.genre}/${l.decision}`).slice(0, 8))})`,
    `actualité récrite : ${pct(A.filter((l) => l.actualiteRecrite).length, A.length)} | résumé de sujet récrit : ${pct(A.filter((l) => l.resumeRecrit).length, A.length)}`,
  );
  return v;
}
