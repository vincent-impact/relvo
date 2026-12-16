// ─────────────────────────────────────────────────────────────
// UN NUMÉRO DE TÉLÉPHONE SE COMPARE PAR SES CHIFFRES, jamais par son écriture.
//
// « +33612345678 », « 0612345678 », « 06.12.34.56.78 » et « +33 (0)6 12 34 56
// 78 » sont le même numéro : le dirigeant l'écrit comme il le lit sur une
// carte de visite, la messagerie le livre au format international, et une
// signature le porte avec des espaces. Comparés caractère par caractère, la
// fiche et le fil d'une même personne ne se reconnaissent pas — le fil reste
// sans nom, Relvo ouvre une seconde fiche, et « écris à Karim » ne trouve
// aucune conversation (PITFALLS #89).
//
// La CLÉ d'un numéro est sa forme internationale en chiffres seuls. Tout ce
// qui rapproche un numéro d'un autre passe par elle — aucune comparaison de
// chaînes ailleurs. Fonctions pures.
// ─────────────────────────────────────────────────────────────

/** L'indicatif d'un numéro écrit sans lui : la France, le pays des comptes. */
const INDICATIF_PAR_DEFAUT = "33";

/**
 * La clé d'un numéro : ses chiffres au format international, sans « + ».
 * `null` quand ce n'est pas un numéro — une adresse, un identifiant opaque de
 * messagerie (`…@lid`), un texte.
 *
 * Un numéro écrit à la française (dix chiffres, un zéro devant) prend
 * l'indicatif du pays ; « 00 » vaut « + » ; le « (0) » d'un numéro
 * international s'efface.
 */
export function cleNumero(brut: string | null | undefined): string | null {
  let s = brut?.trim() ?? "";
  if (!s) return null;
  // L'identifiant d'une messagerie porte le numéro avant l'arobase ; tout
  // autre arobase est une adresse ou un identifiant opaque.
  const arobase = s.indexOf("@");
  if (arobase >= 0) {
    if (!/@(s\.whatsapp\.net|c\.us)$/i.test(s)) return null;
    s = s.slice(0, arobase);
  }
  if (/[^\d\s().+\-/]/.test(s)) return null;

  let international = s.startsWith("+");
  let chiffres = s.replace(/\D/g, "");
  if (!international && chiffres.startsWith("00")) {
    international = true;
    chiffres = chiffres.slice(2);
  }
  if (international) {
    // « +33 (0)6 12 34 56 78 » : le zéro de la forme nationale, gardé à tort.
    const local = chiffres.slice(INDICATIF_PAR_DEFAUT.length);
    if (
      chiffres.startsWith(INDICATIF_PAR_DEFAUT) &&
      local.length === 10 &&
      local.startsWith("0")
    ) {
      chiffres = INDICATIF_PAR_DEFAUT + local.slice(1);
    }
  } else if (chiffres.length === 10 && chiffres.startsWith("0")) {
    chiffres = INDICATIF_PAR_DEFAUT + chiffres.slice(1);
  }
  return chiffres.length >= 7 && chiffres.length <= 15 ? chiffres : null;
}

/** Deux écritures du même numéro. */
export function memeNumero(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  const cle = cleNumero(a);
  return cle !== null && cle === cleNumero(b);
}

/** Le numéro tel que la messagerie l'écrit (« +33612345678 »), ou `null`. */
export function numeroCanonique(
  brut: string | null | undefined,
): string | null {
  const cle = cleNumero(brut);
  return cle ? `+${cle}` : null;
}
