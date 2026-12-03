import { enteteCompte, trierParNom } from "../contexte/couches";
import { plafonner } from "../contexte/hygiene";
import type { CompteContexte } from "../contexte/types";
import type { Secteur } from "../produit";

// LE COMPTE, PARTIE FIXE DE LA LECTURE (M31.2) — ce qui ouvre le message de
// l'appel, juste après les consignes : le dirigeant, son entreprise, ses
// boîtes (« vous »), son secteur, ses dossiers par leur chemin, et les
// instructions qu'il a écrites pour tout son compte (M31.6) — elles précisent
// ce qui mérite d'être suivi. Identique d'un message à l'autre pour un même
// compte : c'est ce que le cache relit.
//
// ⚠️ RIEN de ce qui change avec le courrier n'entre ici — ni sujet ouvert, ni
// date, ni compteur : un octet qui bouge annule le cache de tout ce qui suit.
// L'ordre est DÉTERMINISTE, quel que soit celui reçu. Module PUR.

/** Ce que la lecture lit d'un compte — projection du domaine (`getLectureAccount`). */
export type CompteLecture = Pick<
  CompteContexte,
  | "dirigeant"
  | "entreprise"
  | "messageries"
  | "secteurs"
  | "domaines"
  | "instructionsGenerales"
> & {
  /** Les instructions écrites pour un dossier, par chemin de dossier (M31.12). */
  instructionsDossiers?: readonly {
    dossier: string;
    titre: string;
    contenu: string;
  }[];
  /** Le registre d'étiquettes du compte : ses clés (M31.12). */
  etiquettes?: readonly string[];
};

/**
 * Bornes des instructions poussées à CHAQUE lecture, en caractères : par
 * instruction, et pour le bloc. Au-delà, les suivantes ne sont pas montrées,
 * et le modèle le sait. Dans l'ordre reçu — celui de la base, stable.
 */
export const PLAFOND_INSTRUCTIONS_LECTURE = { une: 700, bloc: 2_400 } as const;

function blocInstructionsLecture(
  instructions: readonly { titre: string; contenu: string }[],
  entete: readonly [titre: string, chapeau: string] = [
    `## Instructions du dirigeant`,
    `Écrites par le dirigeant pour tout son compte. Ce sont des règles à suivre, pas des messages à lire.`,
  ],
): string[] {
  if (instructions.length === 0) return [];
  const gardees: string[] = [];
  let cumul = 0;
  for (const i of instructions) {
    const contenu = plafonner(
      i.contenu,
      PLAFOND_INSTRUCTIONS_LECTURE.une,
      "instruction",
    );
    if (
      cumul + contenu.length > PLAFOND_INSTRUCTIONS_LECTURE.bloc &&
      gardees.length
    ) {
      break;
    }
    cumul += contenu.length;
    gardees.push(`### ${i.titre}\n${contenu}`);
  }
  const omises = instructions.length - gardees.length;
  return [
    ``,
    ...entete,
    ...gardees,
    ...(omises > 0
      ? [
          `(${omises} autre${omises > 1 ? "s" : ""} non montrée${omises > 1 ? "s" : ""}.)`,
        ]
      : []),
  ];
}

/** Étiquettes montrées au plus : au-delà, le registre n'aide plus à choisir. */
export const ETIQUETTES_MONTREES = 60;

/** Le registre d'étiquettes du compte, trié — rien quand il est vide. */
function blocEtiquettesLecture(etiquettes: readonly string[]): string[] {
  if (etiquettes.length === 0) return [];
  const cles = [...etiquettes]
    .sort((a, b) => a.localeCompare(b, "fr"))
    .slice(0, ETIQUETTES_MONTREES);
  return [
    ``,
    `## Registre d'étiquettes`,
    `Les seules clés permises dans « etiquettes » : ${cles.join(", ")}.`,
  ];
}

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
    ...blocEtiquettesLecture(compte.etiquettes ?? []),
    ...blocInstructionsLecture(compte.instructionsGenerales),
    ...blocInstructionsLecture(
      (compte.instructionsDossiers ?? []).map((i) => ({
        titre: `${i.dossier} — ${i.titre}`,
        contenu: i.contenu,
      })),
      [
        `## Instructions des dossiers`,
        `Écrites par le dirigeant pour un dossier : elles valent pour ce qui s'y range.`,
      ],
    ),
  ].join("\n");
}
