import type { MatiereDAnalyse } from "@relvo/db";
import { z } from "zod";

// L'ANALYSE D'UNE LECTURE (M46.5, 05 §9.6) — ce que Relvo dit au modèle quand
// il a fini de lire une boîte, et ce qu'il en attend. Une seule question :
// « ce que tu viens de lire, est-ce que l'activité est bien décrite pour le
// ranger ? ». Pur — `analyse-de-lecture.test.ts` le tient.
//
// LE MODÈLE PROPOSE, LE DOMAINE DISPOSE : ce qu'il rend est passé au crible de
// l'état du compte avant d'être gardé (`garderLAnalyse`), et rien ne se fait
// sans le dirigeant. La consigne le dit quand même : une proposition qu'on ne
// peut pas tenir est une proposition de trop.

const Proposition = z.object({
  /** Le nom du dossier, ou le mot du métier. */
  nom: z.string(),
  /** Pourquoi, en une phrase courte, dite au dirigeant. */
  raison: z.string(),
});

/** Un dossier à ajouter, et les sujets de la liste qui y entreraient. */
const DossierAAjouter = Proposition.extend({
  /** Leurs numéros dans la liste des sujets : 1 pour « S1 ». */
  sujets: z.array(z.number().int()),
});

/** Ce que le modèle rend : tout y est, vide quand il n'y a rien à dire. */
export const SortieAnalyse = z.object({
  /** Ce que Relvo a compris de l'activité, en une phrase, dite au dirigeant. */
  constat: z.string(),
  dossiers_a_ajouter: z.array(DossierAAjouter),
  dossiers_a_retirer: z.array(Proposition),
  mots_a_ajouter: z.array(Proposition),
  mots_a_retirer: z.array(Proposition),
});
export type SortieAnalyse = z.infer<typeof SortieAnalyse>;

export const CONSIGNE_D_ANALYSE = `Tu es Relvo. Tu viens de lire les deux dernières semaines de courrier d'une boîte e-mail, pour UNE activité d'un dirigeant. Une activité est ce qu'il mène : une entreprise, un magasin, une association, sa vie personnelle. Elle a un MÉTIER, dit en quelques mots — c'est avec ces mots que tu liras ses prochains messages —, et des DOSSIERS, où se rangent ses sujets.

Dis si l'activité est bien décrite pour ranger ce que tu as lu, et propose de l'ajuster. Tu PROPOSES : le dirigeant décide, rien ne se fait sans lui.

constat — UNE phrase, adressée au dirigeant (« vous ») : ce que tu as compris de cette activité d'après son courrier. Concrète : de quoi parlent ses messages, avec qui. Jamais un compliment, jamais une généralité.

dossiers_a_ajouter — un dossier qui manque : plusieurs conversations ou sujets parlent d'une même chose qu'aucun dossier ne couvre. Un nom court, au pluriel quand il range plusieurs choses (« Assurances », « Véhicules », « Banque »). Jamais un dossier pour un seul message isolé ; jamais un dossier qui recouvre un dossier existant ; jamais le nom d'une personne ni d'une entreprise précise. Quatre au plus. Pour chacun, sujets : les numéros des sujets de la liste qui y entreraient (1 pour S1) — le dossier créé, ils y seront rangés. D'abord ceux qui sont sans dossier ; un sujet déjà rangé seulement si ce dossier lui convient nettement mieux que le sien. Un sujet n'entre que dans UN dossier. Liste vide si aucun sujet de la liste n'y va.

dossiers_a_retirer — un dossier existant où RIEN n'est rangé (0 sujet) ET dont rien, dans ce que tu as lu, ne parle. Donne son nom exact. Si le courrier lu est trop mince pour le dire, n'en propose aucun. Trois au plus.

mots_a_ajouter — un mot qui manque au métier : ce que le courrier montre que l'activité fait, et que ses mots ne disent pas. Un mot ou deux, pas une phrase (« Traiteur », « Location de salle »). Trois au plus.

mots_a_retirer — un mot du métier que rien, dans ce que tu as lu, ne confirme, ET qui ferait mal lire ses messages. Donne le mot exact. Dans le doute, garde-le. Deux au plus.

Chaque raison : une phrase COURTE — douze mots au plus —, adressée au dirigeant, qui cite ce que tu as vu (« Trois conversations parlent de votre contrat d'assurance. »). Jamais le nom d'une personne.

Ce qui est ignoré (publicités, notifications, lettres d'information) ne décrit pas l'activité : n'en tire ni dossier ni mot.

Si l'activité est bien décrite, rends des listes vides : ne propose rien pour proposer. Tu écris en français.`;

/**
 * Les sujets que le modèle désigne, rendus à leur identifiant : un numéro qui
 * ne nomme aucun sujet de la liste ne désigne rien.
 */
export function sujetsDesignes(
  numeros: readonly number[],
  sujets: readonly { id: string }[],
): string[] {
  return [
    ...new Set(
      numeros.flatMap((n) => (sujets[n - 1] ? [sujets[n - 1]!.id] : [])),
    ),
  ];
}

/** Ce que le modèle lit : l'activité telle qu'elle est, puis ce que la lecture a trouvé. */
export function matiereEnClair(m: MatiereDAnalyse): string {
  const a = m.activite;
  const dossiers =
    a.dossiers.length > 0
      ? a.dossiers
          .map(
            (d) => `- ${d.nom} (${d.sujets} sujet${d.sujets > 1 ? "s" : ""})`,
          )
          .join("\n")
      : "(aucun)";
  const sujets =
    m.sujets.length > 0
      ? m.sujets
          .map((s, i) => {
            const ou = s.dossier
              ? `rangé dans « ${s.dossier} »`
              : s.dossierPropose
                ? `sans dossier — il lui faudrait « ${s.dossierPropose} »`
                : "sans dossier";
            return `- S${i + 1} — ${s.titre} (${ou})${s.resume ? ` : ${s.resume}` : ""}`;
          })
          .join("\n")
      : "(aucun)";
  const conversations =
    m.conversations.length > 0
      ? m.conversations
          .map(
            (c) =>
              `- ${c.ignoree ? "[ignorée] " : ""}${c.de ? `${c.de} — ` : ""}${c.titre}`,
          )
          .join("\n")
      : "(aucune)";
  return [
    `L'ACTIVITÉ : ${a.nom}`,
    `Son métier : ${a.mots.length > 0 ? a.mots.join(", ") : "(aucun mot : ce n'est pas un métier, ou il n'est pas dit)"}`,
    `Ses dossiers :\n${dossiers}`,
    `CE QUE J'AI LU : ${m.messages} messages.`,
    `Les sujets que j'ai ouverts :\n${sujets}`,
    `Les conversations de ces deux semaines (qui écrit — à quel propos) :\n${conversations}`,
  ].join("\n\n");
}
