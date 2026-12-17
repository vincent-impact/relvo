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
// UN COMPTE QUI A DES ACTIVITÉS (M36.6) : à la place de ses dossiers, le bloc
// porte les activités où ranger ce que LA BOÎTE du message reçoit — une seule,
// ou plusieurs si elle est partagée —, chacune avec ses dossiers et ses
// instructions, qui ne valent que pour elle (invariant n° 42). Il est donc le
// même d'un message à l'autre pour une même BOÎTE.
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
  /**
   * Les activités où ranger ce que la BOÎTE du message reçoit (M36.6), dans
   * l'ordre du dirigeant : une seule, la boîte la sert ; plusieurs, elle est
   * partagée. Absent ou vide : le compte n'a pas d'activité, et ses dossiers
   * sont ceux de l'ancien arbre.
   */
  activites?: readonly ActiviteLecture[];
};

/** Une activité telle que la lecture la montre : ses dossiers, ses instructions. */
export type ActiviteLecture = {
  nom: string;
  /** Ses dossiers, par leur nom. */
  dossiers: readonly string[];
  instructions: readonly { titre: string; contenu: string }[];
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
  plafond: { une: number; bloc: number } = PLAFOND_INSTRUCTIONS_LECTURE,
): string[] {
  if (instructions.length === 0) return [];
  const gardees: string[] = [];
  let cumul = 0;
  for (const i of instructions) {
    const contenu = plafonner(i.contenu, plafond.une, "instruction");
    if (cumul + contenu.length > plafond.bloc && gardees.length) {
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

/** Ordre CANONIQUE des secteurs, et le mot que le modèle en lit. */
const SECTEURS: readonly [Exclude<Secteur, "other">, string][] = [
  ["food", "restauration et métiers de bouche"],
  ["construction", "bâtiment"],
];

/**
 * LES ACTIVITÉS DE LA BOÎTE (M36.6) — où ranger, et dans quels dossiers. Les
 * instructions de plusieurs activités se partagent le plafond d'un bloc : une
 * boîte partagée ne pèse pas plus qu'une autre.
 */
function blocActivites(activites: readonly ActiviteLecture[]): string[] {
  const dossiersDe = (a: ActiviteLecture) =>
    [...a.dossiers].sort((x, y) => x.localeCompare(y, "fr"));
  const [seule] = activites;
  if (activites.length === 1 && seule) {
    const dossiers = dossiersDe(seule).map((d) => `- ${d}`);
    return [
      `## L'activité de cette boîte`,
      `Tout ce que cette boîte reçoit relève de l'activité « ${seule.nom} ».`,
      dossiers.length
        ? `Ses dossiers — le champ « dossier » de ta sortie doit être l'un de ces noms, EXACTEMENT, ou null :`
        : `Elle n'a encore aucun dossier : laisse « dossier » à null.`,
      ...dossiers,
    ];
  }
  return [
    `## Les activités de cette boîte`,
    `Cette boîte sert plusieurs activités du dirigeant. Chacune a ses dossiers : le champ « dossier » de ta sortie doit être un dossier de l'activité que tu retiens, par son nom EXACT, ou null.`,
    ...activites.flatMap((a) => {
      const dossiers = dossiersDe(a);
      return [
        `### ${a.nom}`,
        ...(dossiers.length
          ? dossiers.map((d) => `- ${d}`)
          : [`(aucun dossier)`]),
      ];
    }),
  ];
}

function blocInstructionsActivites(
  activites: readonly ActiviteLecture[],
): string[] {
  const plafond = {
    une: PLAFOND_INSTRUCTIONS_LECTURE.une,
    bloc: Math.floor(PLAFOND_INSTRUCTIONS_LECTURE.bloc / activites.length),
  };
  return activites.flatMap((a) =>
    blocInstructionsLecture(
      a.instructions,
      [
        `## Instructions de l'activité « ${a.nom} »`,
        `Écrites par le dirigeant pour cette activité : elles ne valent QUE pour ce qui relève d'elle.`,
      ],
      plafond,
    ),
  );
}

export function blocCompteLecture(compte: CompteLecture): string {
  const secteurs = SECTEURS.filter(([s]) => compte.secteurs.includes(s)).map(
    ([, mot]) => mot,
  );
  if (compte.activites?.length) {
    return [
      `# Le compte`,
      ...enteteCompte({
        ...compte,
        messageries: [...compte.messageries].sort(),
      }),
      `Secteur : ${secteurs.join(", ") || "non précisé"}.`,
      ``,
      ...blocActivites(compte.activites),
      ...blocInstructionsLecture(compte.instructionsGenerales),
      ...blocInstructionsActivites(compte.activites),
    ].join("\n");
  }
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
