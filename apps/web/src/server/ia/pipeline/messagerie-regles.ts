import { LECTURE_GROUPES, MESSAGERIE } from "../config";

// Les RÈGLES de la messagerie, pures et testées sans base : l'ancre de
// l'écoute, la fenêtre autour d'une mention, la série d'avis qui fait ignorer,
// les passes de la lecture des groupes. Le pipeline les applique ; il ne les
// redéfinit pas. La reconnaissance
// d'un message d'historique est celle de l'e-mail (`estHistorique`,
// `./rattrapage-regles`), appliquée à la date de connexion du canal.

export type MessageDeSalve = {
  id: string;
  /** ISO 8601. */
  recuLe: string;
  /** Sans sujet et non ignoré : ce que l'écoute peut emporter. */
  orphelin: boolean;
};

/**
 * L'ANCRE de l'écoute que le tri pose : le plus ancien message orphelin daté
 * de moins de `fenetreMs` avant le déclencheur, parmi ceux que le modèle a
 * lus ; à défaut, le déclencheur lui-même. Un message plus vieux que la
 * fenêtre est un bavardage que le tri avait laissé sans sujet : il n'entre
 * pas dans celle-ci.
 */
export function ancreDeLaSalve(
  messages: readonly MessageDeSalve[],
  declencheur: { id: string; recuLe: string },
  fenetreMs: number = MESSAGERIE.fenetreSalveMs,
): string {
  const fin = Date.parse(declencheur.recuLe);
  if (Number.isNaN(fin)) return declencheur.id;
  const debut = fin - fenetreMs;
  const candidats = messages
    .filter((m) => m.orphelin)
    .map((m) => ({ id: m.id, t: Date.parse(m.recuLe) }))
    .filter((m) => !Number.isNaN(m.t) && m.t > debut && m.t <= fin)
    .sort((a, b) => a.t - b.t || a.id.localeCompare(b.id));
  return candidats[0]?.id ?? declencheur.id;
}

/** Ce que le tri lit d'un groupe autour d'une mention : avant, et après. */
export const MENTION_AVANT = 6;
export const MENTION_APRES = 2;

/**
 * La fenêtre d'un GROUPE lue sur une mention du dirigeant (M29.4) : les
 * messages qui précèdent la mention — ce dont on lui parle —, la mention, et
 * les deux suivants — ce que son auteur ajoute. Un groupe est un flux : le
 * début du fil et ses derniers messages n'ont rien à voir avec la demande.
 */
export function autourDeLaMention<T extends { id: string; recuLe: string }>(
  messages: readonly T[],
  mentionId: string,
): T[] {
  const tries = [...messages].sort(
    (a, b) =>
      Date.parse(a.recuLe) - Date.parse(b.recuLe) || a.id.localeCompare(b.id),
  );
  const i = tries.findIndex((m) => m.id === mentionId);
  if (i < 0) return tries;
  return tries.slice(Math.max(0, i - MENTION_AVANT), i + MENTION_APRES + 1);
}

/**
 * Relvo a-t-il assez d'avis pour IGNORER un groupe (M25.11) ? Ignorer, c'est ne
 * plus importer : il faut une série de lectures « rien à faire » sûres — celle
 * qui vient d'être posée comprise. Hors groupe, la série est celle de la
 * lecture (`serieFaitIgnorer`, `../lecture/sans-appel`).
 */
export function assezDAvisPourIgnorer(args: {
  /** La série de « rien à faire » sûrs, avis courant compris. */
  serie: number;
  seuil?: number;
}): boolean {
  return args.serie >= (args.seuil ?? MESSAGERIE.verdictsAvantIgnorance);
}

/**
 * Une passe de la lecture des groupes (M29.5) coupée par son budget en
 * appelle-t-elle une autre ? Oui s'il reste des groupes ET qu'elle en a lu :
 * une passe qui n'a rien lu ne se relance pas — le fournisseur est en panne,
 * le cron suivant reprendra. Jamais au-delà de `passesMax`.
 */
export function passeSuivante(
  bilan: { restants: number; lus: number },
  passe: number,
  passesMax: number = LECTURE_GROUPES.passesMax,
): number | null {
  if (bilan.restants === 0 || bilan.lus === 0) return null;
  return passe < passesMax ? passe + 1 : null;
}
