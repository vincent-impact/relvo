// LES GARDES DU BANC D'ESSAI (M31.1) — ce que la commande refuse, écrit en code
// plutôt que laissé à la consigne : elle lit le vrai courrier des comptes.
// Module PUR.

/** Jours rejoués par une passe, au plus. Le dirigeant n'a jamais autorisé davantage. */
export const JOURS_MAX = 7;

export class RefusDuBanc extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RefusDuBanc";
  }
}

/** Le nombre de jours d'une passe : un entier de 1 à `JOURS_MAX`, sinon un refus. */
export function joursDeLaPasse(brut: string | null): number {
  if (brut === null) return JOURS_MAX;
  const n = Number(brut);
  if (!Number.isInteger(n) || n < 1) {
    throw new RefusDuBanc(
      `--jours attend un nombre entier de jours, reçu « ${brut} ».`,
    );
  }
  if (n > JOURS_MAX) {
    throw new RefusDuBanc(
      `Une passe rejoue ${JOURS_MAX} jours au plus : ${n} jours ne sont pas autorisés.`,
    );
  }
  return n;
}

/**
 * Le DÉTAIL d'une passe — les messages et ce que la lecture en fait, un à un —
 * ne s'écrit que sur SON PROPRE COMPTE : il faut nommer un compte, un seul, et
 * que ce compte porte le rôle d'administrateur. Tout autre compte ne rend que
 * des agrégats.
 */
export function exigerDetailAutorise(args: {
  /** Le compte nommé par `--compte`, ou null. */
  demande: string | null;
  comptes: readonly { email: string; role: string }[];
}): void {
  if (!args.demande) {
    throw new RefusDuBanc(
      "--detail exige --compte <e-mail> : le détail ne s'écrit que sur son propre compte.",
    );
  }
  const compte = args.comptes.length === 1 ? args.comptes[0]! : null;
  if (!compte || compte.email !== args.demande) {
    throw new RefusDuBanc(`--detail : compte introuvable (${args.demande}).`);
  }
  if (compte.role !== "admin") {
    throw new RefusDuBanc(
      "--detail est réservé au compte d'un administrateur : sur le compte d'un testeur, la passe ne rend que des agrégats.",
    );
  }
}
