import { enteteCompte, trierParNom } from "../contexte/couches";
import type { CompteContexte } from "../contexte/types";
import type { Secteur } from "../produit";

// LE COMPTE, PARTIE FIXE DE LA LECTURE (M31.2) — ce qui ouvre le message de
// l'appel, juste après les consignes : le dirigeant, son entreprise, ses
// boîtes (« vous »), son secteur, ses dossiers par leur chemin. Identique d'un
// message à l'autre pour un même compte : c'est ce que le cache relit.
//
// ⚠️ RIEN de ce qui change avec le courrier n'entre ici — ni sujet ouvert, ni
// date, ni compteur : un octet qui bouge annule le cache de tout ce qui suit.
// L'ordre est DÉTERMINISTE, quel que soit celui reçu. Module PUR.

/** Ce que la lecture lit d'un compte — projection du domaine (`getLectureAccount`). */
export type CompteLecture = Pick<
  CompteContexte,
  "dirigeant" | "entreprise" | "messageries" | "secteurs" | "domaines"
>;

/** Ordre CANONIQUE des secteurs, et le mot que le modèle en lit. */
const SECTEURS: readonly [Exclude<Secteur, "other">, string][] = [
  ["food", "restauration et métiers de bouche"],
  ["construction", "bâtiment"],
];

export function blocCompteLecture(compte: CompteLecture): string {
  const secteurs = SECTEURS.filter(([s]) => compte.secteurs.includes(s)).map(
    ([, mot]) => mot,
  );
  const dossiers = trierParNom(compte.domaines)
    .filter((d) => d.nom !== "Général")
    .map((d) => `- ${d.nom}${d.description ? ` — ${d.description}` : ""}`);
  return [
    `# Le compte`,
    ...enteteCompte({
      ...compte,
      messageries: [...compte.messageries].sort(),
    }),
    `Secteur : ${secteurs.join(", ") || "non précisé"}.`,
    ``,
    `## Dossiers du compte`,
    dossiers.length
      ? `Les dossiers du dirigeant, par leur chemin (un dossier rangé dans un autre s'écrit « Père › Fils »). Le champ « dossier » de ta sortie doit être l'un de ces chemins, EXACTEMENT, ou null.`
      : `Ce compte n'a encore aucun dossier : laisse « dossier » à null.`,
    ...dossiers,
  ].join("\n");
}
