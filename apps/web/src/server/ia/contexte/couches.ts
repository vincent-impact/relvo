import { horodatageParis } from "@relvo/db/temps";
import { nettoyerMessage, plafonner } from "./hygiene";
import type { CompteContexte, DomaineContexte, MessageContexte } from "./types";

// Les couches COMPTE, DOMAINE et les briques de la couche SITUATION
// (`05 §10.1`). Trois règles de fabrication : du texte structuré en sections
// nommées ; un ordre DÉTERMINISTE (domaines par nom, sujets par référence,
// messages par horodatage) — un tri instable casse le cache en silence ; les
// messages sont des DONNÉES, délimités comme telles.

const DEBUT = "<<<MESSAGE";
const FIN = "MESSAGE>>>";

/**
 * Plafonds des CONNAISSANCES poussées (`05 §10.6`, « taille bornée ») — par
 * instruction, en caractères, et par bloc d'instructions. Une note démesurée
 * est coupée avec un marqueur ; au-delà du bloc, les instructions suivantes ne
 * sont pas montrées et le modèle le sait. La règle est écrite, pas laissée à
 * la chance : c'est ce qui tient le budget de la couche quand un compte écrit
 * beaucoup. Les instructions sont poussées dans l'ordre reçu — celui de la
 * base, stable —, donc ce qui est coupé l'est toujours au même endroit, et le
 * cache tient.
 */
export const PLAFOND_INSTRUCTION = 2_500;
export const PLAFOND_BLOC_INSTRUCTIONS = 8_000;
/** Résumé d'un document, en caractères : une ligne, pas une page. */
export const PLAFOND_RESUME_DOCUMENT = 300;

/**
 * Le bloc des instructions d'une couche, borné : chaque contenu plafonné, le
 * bloc plafonné en cumul, les omises comptées.
 */
export function blocInstructions(
  instructions: readonly { titre: string; contenu: string }[],
): string {
  if (instructions.length === 0) return `Aucune.`;
  const gardees: string[] = [];
  let cumul = 0;
  for (const i of instructions) {
    const contenu = plafonner(i.contenu, PLAFOND_INSTRUCTION, "instruction");
    if (cumul + contenu.length > PLAFOND_BLOC_INSTRUCTIONS && gardees.length) {
      break;
    }
    cumul += contenu.length;
    gardees.push(`### ${i.titre}\n${contenu}`);
  }
  const omises = instructions.length - gardees.length;
  return [
    ...gardees,
    omises > 0
      ? `(${omises} instruction${omises > 1 ? "s" : ""} non montrée${omises > 1 ? "s" : ""} : ${instructions
          .slice(gardees.length)
          .map((i) => i.titre)
          .join(", ")})`
      : null,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function trierParNom<T extends { nom: string }>(xs: readonly T[]): T[] {
  return [...xs].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}
export function trierParReference<T extends { reference: string }>(
  xs: readonly T[],
): T[] {
  return [...xs].sort((a, b) => a.reference.localeCompare(b.reference));
}
export function trierParDate<T extends { recuLe: string }>(
  xs: readonly T[],
): T[] {
  return [...xs].sort((a, b) => a.recuLe.localeCompare(b.recuLe));
}

/**
 * La tête qu'écrit le domaine sur un message qui répond au dirigeant (M29.7,
 * `domain/annuaire-messagerie`, `REPONSE_A_VOUS`) — reconnue à la lettre.
 */
const REPOND_AU_DIRIGEANT = /^↪ En réponse à @vous(?![\p{L}\p{N}_])/u;

/** Un message, nettoyé et délimité comme donnée. Les délimiteurs sont neutralisés dans le contenu. */
export function blocMessage(
  m: MessageContexte,
  index: number,
  plafond?: number,
): string {
  const contenu = nettoyerMessage(m.contenu, plafond)
    .replaceAll(DEBUT, "<<MESSAGE")
    .replaceAll(FIN, "MESSAGE>>");
  const entete = [
    `${m.sens === "sortant" ? "Envoyé par moi à" : "De"} : ${m.expediteur}`,
    // EN HEURE FRANÇAISE, jamais en UTC : c'est l'horloge que le modèle lit
    // pour résoudre « dans 1h », « ce soir », « demain matin » (PITFALLS #55).
    `Le : ${horodatageParis(m.recuLe)}`,
    m.objet ? `Objet : ${m.objet}` : null,
    // « @vous » : le domaine l'écrit à la place de l'identifiant du dirigeant
    // quand on le mentionne dans un groupe (M29.4). Le modèle doit le savoir
    // interpellé — c'est ce qui fait la tâche.
    // Une RÉPONSE à un message du dirigeant vaut mention (M29.7) — mais on
    // lui répond plus souvent qu'on ne lui demande : la ligne le dit.
    m.sens === "sortant"
      ? null
      : REPOND_AU_DIRIGEANT.test(m.contenu)
        ? `Réponse : ce message répond à un message du dirigeant, rappelé en tête (« @vous ») — ce qu'on lui demande ainsi est une tâche pour lui ; une simple réponse à sa question, un accord ou un remerciement n'en est pas une`
        : /@vous(?![\p{L}\p{N}_])/u.test(m.contenu)
          ? `Mention : le dirigeant est interpellé nommément (« @vous ») — ce qu'on lui demande ainsi est une tâche pour lui ; un simple remerciement n'en est pas une`
          : null,
    m.piecesJointes?.length
      ? `Pièces jointes : ${m.piecesJointes.map((p) => (p.etiquette ? `${p.nom} (${p.etiquette})` : p.nom)).join(", ")}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");
  return `${DEBUT} ${index + 1}\n${entete}\n\n${contenu}\n${FIN} ${index + 1}`;
}

/**
 * L'identité du compte, en tête de la couche Compte : le dirigeant nommé comme
 * tel, l'entreprise quand elle a un nom, la messagerie sur laquelle les fils
 * arrivent. Ce dernier point est ce qui empêche de prendre un homonyme ou une
 * adresse personnelle pour le dirigeant lui-même.
 */
export function enteteCompte(
  compte: Pick<CompteContexte, "dirigeant" | "entreprise" | "messageries">,
): string[] {
  return [
    `Dirigeant : ${compte.dirigeant}`,
    ...(compte.entreprise ? [`Entreprise : ${compte.entreprise}`] : []),
    ...(compte.messageries.length
      ? [
          `Sa messagerie : ${compte.messageries.join(", ")} — c'est là que les fils arrivent.`,
        ]
      : []),
  ];
}

/**
 * Les ACTIVITÉS d'un compte qui en a (M36.10), à la place de ses dossiers :
 * dans leur ordre — celui du dirigeant —, chacune avec ses dossiers. Le bloc
 * dit aussi la règle du rangement, que le socle écrit encore pour l'arbre.
 */
function blocActivites(activites: NonNullable<CompteContexte["activites"]>) {
  return [
    `## Activités du compte`,
    `Ce compte est organisé en ACTIVITÉS — les entreprises et les projets du dirigeant. Tout sujet, toute tâche appartient à une activité. Dans une activité, un sujet peut se ranger dans un dossier, sur UN SEUL niveau : il s'écrit « Activité › Dossier ». Un dossier ne contient pas d'autre dossier, et une instruction s'écrit pour une activité, pas pour un dossier.`,
    ...activites.map(
      (a) =>
        `- ${a.nom}${a.metier ? ` (${a.metier})` : ""} — ${
          a.dossiers.length
            ? `dossiers : ${a.dossiers.join(", ")}`
            : `aucun dossier`
        }`,
    ),
  ];
}

/**
 * Couche Compte (brouillon, échange) : identité, préférences, dossiers par
 * leur chemin — ou activités —, instructions générales.
 */
export function coucheCompteComplete(compte: CompteContexte): string {
  const domaines = trierParNom(compte.domaines)
    .filter((d) => d.nom !== "Général")
    .map((d) => `- ${d.nom}${d.description ? ` — ${d.description}` : ""}`);
  return [
    `# Le compte`,
    ...enteteCompte(compte),
    ...(compte.preferencesObservees
      ? [
          ``,
          `## Ce que le dirigeant garde et écarte`,
          compte.preferencesObservees,
        ]
      : []),
    ``,
    ...(compte.activites?.length
      ? blocActivites(compte.activites)
      : [
          `## Dossiers du compte`,
          domaines.length
            ? `Les dossiers du dirigeant, par leur chemin (un dossier rangé dans un autre s'écrit « Père › Fils »).`
            : `Ce compte n'a encore aucun dossier.`,
          ...domaines,
        ]),
    ``,
    `## Instructions générales`,
    blocInstructions(compte.instructionsGenerales),
  ].join("\n");
}

/**
 * Couche Domaine d'un sujet qui a une ACTIVITÉ (M36.8) : les instructions de
 * cette activité, et d'elle seule — celles d'une autre n'y entrent jamais ;
 * celles qui valent partout sont dans la couche Compte. Le dossier, facultatif,
 * ne porte rien : il situe le sujet.
 */
function coucheActivite(domaine: DomaineContexte, activite: string): string {
  const dossier = domaine.nom !== activite ? domaine.nom : null;
  return [
    `# Activité : ${activite}`,
    dossier ? `Dossier : ${dossier}` : `Sans dossier.`,
    ``,
    `## Instructions de l'activité`,
    blocInstructions(
      domaine.instructions.map((i) => ({ titre: i.titre, contenu: i.contenu })),
    ),
  ].join("\n");
}

/**
 * Couche Domaine : instructions et documents de la CHAÎNE des dossiers du
 * sujet (M23.2). L'ordre est celui de la chaîne — du plus général au plus
 * précis, le plus précis en dernier —, puis celui reçu dans un même dossier ;
 * ce qui vient d'un père est marqué de son nom. Les documents gardent l'ordre
 * de la chaîne aussi : un tri par nom mêlerait les niveaux.
 */
export function coucheDomaine(domaine: DomaineContexte | null): string {
  if (!domaine)
    return `# Dossier\nAucun dossier : ce sujet n'est pas encore rangé.`;
  if (domaine.activite) return coucheActivite(domaine, domaine.activite);
  const chemin = domaine.chemin?.length ? domaine.chemin : [domaine.nom];
  const herite = chemin.length > 1;
  const provenance = (dossier: string | undefined) =>
    herite && dossier && dossier !== domaine.nom ? ` (dossier ${dossier})` : "";
  const documents = domaine.documents.map(
    (d) =>
      `- ${d.nom}${d.etiquette ? ` (${d.etiquette})` : ""}${d.resume ? ` — ${d.resume.slice(0, PLAFOND_RESUME_DOCUMENT)}` : ""}${provenance(d.dossier)}`,
  );
  return [
    `# Dossier : ${chemin.join(" › ")}`,
    domaine.description ?? "",
    herite
      ? `Ce dossier est rangé dans d'autres : leurs instructions et documents s'appliquent aussi, du plus général au plus précis ; le plus précis précise les autres sans les effacer.`
      : "",
    ``,
    `## Instructions du dossier`,
    blocInstructions(
      domaine.instructions.map((i) => ({
        titre: `${i.titre}${provenance(i.dossier)}`,
        contenu: i.contenu,
      })),
    ),
    ``,
    `## Documents du dossier`,
    documents.length ? documents.join("\n") : `Aucun.`,
  ]
    .filter((l, i, a) => !(l === "" && a[i - 1] === ""))
    .join("\n");
}
