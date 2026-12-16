import type { TacheProposee } from "../schemas";

// LA RETENUE (M7, tranche 5) — de ce que le modèle propose à ce que Relvo a
// le droit d'écrire : les tâches d'une lecture, les sources d'un brouillon.
// Module PUR, testé sans base : les plafonds, les règles de date, la
// résolution des provenances et ce qui est écarté sont ici, en un seul endroit.
//
// Ce que la retenue garantit, et que rien d'autre ne garantit :
//   1. Aucune tâche vide, en double, ni au-delà du plafond — un message n'a
//      jamais dix choses à faire (05 §2.2 : ne rien proposer vaut autant).
//   2. Les dates respectent la sémantique asymétrique (02, Task) : la deadline
//      vit dans le début ; une fin sans début, une heure sans date, une heure
//      de fin sans heure de début sont retirées.
//   3. Une provenance est RÉSOLUE contre ce que le modèle a eu sous les yeux —
//      la référence d'un précédent, le titre d'une instruction ou d'un
//      document — et devient lisible : « d'après SUB-0042 · Ouverture Béziers ».
//      Ce qui ne se résout pas reste une source libre, jamais inventée en
//      référence.

/** Tâches créées au plus par lecture — un message n'a jamais six choses de plus à faire. */
export const PLAFOND_TACHES = 4;

export type Provenance = {
  type: "precedent" | "instruction" | "document" | "autre";
  reference: string | null;
  libelle: string;
};

export type DecisionRetenue = {
  id: string;
  question: string;
  precision: string | null;
  options: string[];
};

export type TacheRetenue = {
  titre: string;
  type: TacheProposee["type"];
  date: string | null;
  heure: string | null;
  dateFin: string | null;
  heureFin: string | null;
  raison: string;
  provenance: Provenance | null;
  /** Les décisions retenues — seulement sur une tâche qui se répond (05 §3.1). */
  decisions: DecisionRetenue[];
};

/** Décisions par tâche, et options par décision : un formulaire se lit d'un coup d'œil. */
export const PLAFOND_DECISIONS = 3;
export const PLAFOND_OPTIONS = 4;
const TYPES_QUI_SE_REPONDENT: readonly TacheProposee["type"][] = [
  "reply",
  "decision",
];

/**
 * Les décisions retenues d'une tâche : sur une tâche qui se répond seulement,
 * au plus trois, chacune avec une question et de deux à quatre options
 * distinctes et courtes ; le reste est écarté, et dit.
 */
export function retenirDecisions(
  proposees: readonly TacheProposee["decisions"][number][],
  type: TacheProposee["type"],
  titre: string,
  ecarts: string[],
): DecisionRetenue[] {
  if (proposees.length === 0) return [];
  if (!TYPES_QUI_SE_REPONDENT.includes(type)) {
    ecarts.push(`${titre} : décisions sur une tâche qui ne se répond pas`);
    return [];
  }
  const retenues: DecisionRetenue[] = [];
  for (const d of proposees) {
    const question = nonVide(d.question);
    if (!question) {
      ecarts.push(`${titre} : décision sans question`);
      continue;
    }
    if (retenues.length >= PLAFOND_DECISIONS) {
      ecarts.push(
        `${titre} : plafond de ${PLAFOND_DECISIONS} décisions : ${question}`,
      );
      continue;
    }
    const options: string[] = [];
    for (const o of d.options) {
      const v = nonVide(o)?.slice(0, 80);
      if (!v || options.some((x) => cle(x) === cle(v))) continue;
      if (options.length >= PLAFOND_OPTIONS) {
        ecarts.push(
          `${question} : plafond de ${PLAFOND_OPTIONS} options : ${v}`,
        );
        continue;
      }
      options.push(v);
    }
    if (options.length < 2) {
      ecarts.push(`${question} : moins de deux options`);
      continue;
    }
    retenues.push({
      id: `d${retenues.length + 1}`,
      question: question.slice(0, 200),
      precision: nonVide(d.precision)?.slice(0, 200) ?? null,
      options,
    });
  }
  return retenues;
}

/** Ce que le modèle avait sous les yeux — de quoi résoudre une provenance. */
export type CadreRetenue = {
  precedents: readonly { reference: string; titre: string }[];
  instructions: readonly string[];
  documents: readonly string[];
};

function nonVide(s: string | null | undefined): string | null {
  const t = s?.trim();
  return t ? t : null;
}

function cle(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const REFERENCE = /\b([A-Z]{2,5}-\d{3,6})\b/;

/**
 * Résout une provenance libre contre le cadre : une référence de précédent,
 * le titre d'une instruction ou d'un document. Insensible à la casse et aux
 * accents ; une référence inconnue du cadre n'est PAS reconnue comme un
 * précédent — le modèle ne cite que ce qu'il a lu.
 */
export function resoudreProvenance(
  brut: string | null,
  cadre: CadreRetenue,
): Provenance | null {
  const texte = nonVide(brut);
  if (!texte) return null;
  const ref = texte.match(REFERENCE)?.[1];
  if (ref) {
    const p = cadre.precedents.find((x) => x.reference === ref);
    if (p)
      return { type: "precedent", reference: p.reference, libelle: p.titre };
  }
  const k = cle(texte);
  const instruction = cadre.instructions.find(
    (i) =>
      cle(i) === k ||
      (k.length >= 6 && cle(i).includes(k)) ||
      k.includes(cle(i)),
  );
  if (instruction) {
    return { type: "instruction", reference: null, libelle: instruction };
  }
  const document = cadre.documents.find(
    (d) =>
      cle(d) === k ||
      (k.length >= 6 && cle(d).includes(k)) ||
      k.includes(cle(d)),
  );
  if (document) return { type: "document", reference: null, libelle: document };
  return { type: "autre", reference: null, libelle: texte.slice(0, 300) };
}

/** Sources citées par un brouillon, au plus : un « Basé sur » se lit d'un coup d'œil. */
export const PLAFOND_SOURCES = 3;

/**
 * Les SOURCES d'un brouillon (05 §10.4) : chaque citation du modèle est
 * résolue contre le cadre — précédent, instruction, document — et rien
 * d'autre n'est retenu. Une source « libre », que le cadre ne connaît pas,
 * n'est PAS une citation : on ne cite que ce qu'on a lu. Sans doublon,
 * plafonnées ; ce qui est écarté est dit.
 */
export function retenirSources(
  proposees: readonly string[],
  cadre: CadreRetenue,
  ecarts: string[],
): Provenance[] {
  const sources: Provenance[] = [];
  for (const brut of proposees) {
    const p = resoudreProvenance(brut, cadre);
    if (!p) continue;
    if (p.type === "autre") {
      ecarts.push(`source inconnue du cadre : ${p.libelle}`);
      continue;
    }
    if (
      sources.some(
        (x) => x.type === p.type && cle(x.libelle) === cle(p.libelle),
      )
    ) {
      continue;
    }
    if (sources.length >= PLAFOND_SOURCES) {
      ecarts.push(`plafond de ${PLAFOND_SOURCES} sources : ${p.libelle}`);
      continue;
    }
    sources.push(p);
  }
  return sources;
}

/** Les dates d'une tâche, mises en conformité avec 02 (Task) ; dit ce qui a été retiré. */
export function retenirDates(
  t: Pick<TacheProposee, "date" | "heure" | "date_fin" | "heure_fin">,
): {
  date: string | null;
  heure: string | null;
  dateFin: string | null;
  heureFin: string | null;
  retire: string[];
} {
  const retire: string[] = [];
  const date = t.date;
  const heure = t.heure;
  let dateFin = t.date_fin;
  let heureFin = t.heure_fin;
  if (!date) {
    if (heure || dateFin || heureFin) retire.push("heure ou fin sans date");
    return { date: null, heure: null, dateFin: null, heureFin: null, retire };
  }
  if (dateFin && dateFin < date) {
    retire.push("date de fin avant le début");
    dateFin = null;
  }
  if (dateFin === date) dateFin = null;
  if (heureFin && !heure) {
    retire.push("heure de fin sans heure de début");
    heureFin = null;
  }
  if (heureFin && heure && !dateFin && heureFin <= heure) {
    retire.push("heure de fin avant l'heure de début");
    heureFin = null;
  }
  return { date, heure, dateFin, heureFin, retire };
}

/**
 * Les tâches retenues d'une proposition : titre non vide, sans doublon —
 * entre elles et avec les tâches DÉJÀ OUVERTES du sujet —, plafonnées, dates
 * conformes, provenance résolue. Ce qui est écarté est dit.
 */
export function retenirTaches(
  proposees: readonly TacheProposee[],
  cadre: CadreRetenue,
  options: { plafond: number; dejaOuvertes?: readonly string[] },
  ecarts: string[],
): TacheRetenue[] {
  const vus = new Set((options.dejaOuvertes ?? []).map(cle));
  const taches: TacheRetenue[] = [];
  for (const t of proposees) {
    const titre = nonVide(t.titre);
    if (!titre) {
      ecarts.push("tâche sans titre");
      continue;
    }
    const k = cle(titre);
    if (vus.has(k)) {
      ecarts.push(`tâche en double : ${titre}`);
      continue;
    }
    if (taches.length >= options.plafond) {
      ecarts.push(`plafond de ${options.plafond} tâches : ${titre}`);
      continue;
    }
    vus.add(k);
    const dates = retenirDates(t);
    for (const r of dates.retire) ecarts.push(`${titre} : ${r}`);
    taches.push({
      titre: titre.slice(0, 300),
      type: t.type,
      date: dates.date,
      heure: dates.heure,
      dateFin: dates.dateFin,
      heureFin: dates.heureFin,
      raison: (nonVide(t.raison) ?? "").slice(0, 1000),
      provenance: resoudreProvenance(t.provenance, cadre),
      decisions: retenirDecisions(t.decisions, t.type, titre, ecarts),
    });
  }
  return taches;
}
