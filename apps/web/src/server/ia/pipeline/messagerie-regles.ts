import { LECTURE_GROUPES } from "../config";

// Les passes de la lecture des groupes au matin et à la mi-journée, pures et
// testées sans base. Le moment où un groupe se lit aussitôt, sa série de
// lectures hors du champ professionnel et le reste vivent avec la lecture
// (`../lecture/sans-appel`). La reconnaissance d'un message d'historique est
// celle de l'e-mail (`estHistorique`, `./rattrapage-regles`), appliquée à la
// date de connexion du canal.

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
