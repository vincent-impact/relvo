import { slugify } from "./helpers";

// LE RANGEMENT QUE LE DIRIGEANT DIT (M36.10) — dans le modèle des activités,
// un sujet se range dans une ACTIVITÉ, et s'il le faut dans un de ses
// dossiers : « Le Comptoir », « Le Comptoir › Fournisseurs », ou « Fournisseurs »
// quand un seul dossier porte ce nom. Pur : de l'arbre des activités et d'un
// texte à un rangement.
//
// Un nom que plusieurs rangements portent n'est jamais tranché en silence :
// ils reviennent en candidats, et c'est à qui demande de préciser
// (PITFALLS #68) — la même règle que `resoudreDossier` dans l'ancien arbre.

export type ArbreDActivites = readonly {
  id: string;
  name: string;
  dossiers: readonly { id: string; name: string }[];
}[];

export type RangementDit = {
  activite: { id: string; name: string };
  /** Nul : dans l'activité, sans dossier. */
  dossier: { id: string; name: string } | null;
};

/** « Activité › Dossier », ou « Activité ». */
export function cheminDuRangement(r: RangementDit): string {
  return r.dossier ? `${r.activite.name} › ${r.dossier.name}` : r.activite.name;
}

/** L'arbre, à plat : chaque activité, puis chacun de ses dossiers. */
export function rangementsDe(arbre: ArbreDActivites): RangementDit[] {
  return arbre.flatMap((a) => {
    const activite = { id: a.id, name: a.name };
    return [
      { activite, dossier: null },
      ...a.dossiers.map((d) => ({
        activite,
        dossier: { id: d.id, name: d.name },
      })),
    ];
  });
}

/**
 * RÉSOUT un rangement d'après ce qu'on en dit : « Activité › Dossier »
 * (« › », « > », « / »), le nom d'une activité, ou celui d'un dossier quand il
 * ne désigne qu'un rangement. La casse et les accents ne comptent pas ; un
 * bout de nom suffit s'il ne désigne qu'un rangement.
 */
export function resoudreRangement(
  arbre: ArbreDActivites,
  texte: string | null | undefined,
): { rangement: RangementDit | null; candidats: RangementDit[] } {
  const segments = (texte ?? "")
    .split(/\s*(?:›|>|\/|»)\s*/)
    .map((s) => slugify(s))
    .filter(Boolean);
  if (segments.length === 0) return { rangement: null, candidats: [] };
  const tous = rangementsDe(arbre);
  const seul = (liste: RangementDit[]) =>
    liste.length === 1
      ? { rangement: liste[0]!, candidats: [] }
      : { rangement: null, candidats: liste };

  if (segments.length >= 2) {
    const [a, d] = [segments[0]!, segments[segments.length - 1]!];
    const dossiers = tous.filter((r) => r.dossier);
    const exact = dossiers.filter(
      (r) => slugify(r.activite.name) === a && slugify(r.dossier!.name) === d,
    );
    if (exact.length === 1) return seul(exact);
    return seul(
      dossiers.filter(
        (r) =>
          slugify(r.activite.name).includes(a) &&
          slugify(r.dossier!.name).includes(d),
      ),
    );
  }

  const s = segments[0]!;
  const nomDe = (r: RangementDit) => slugify((r.dossier ?? r.activite).name);
  const exact = tous.filter((r) => nomDe(r) === s);
  if (exact.length > 0) return seul(exact);
  return seul(tous.filter((r) => nomDe(r).includes(s)));
}
