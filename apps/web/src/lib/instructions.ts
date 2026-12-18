import { premiersMots } from "@/lib/echanges-regles";

// UNE INSTRUCTION, TELLE QU'ON LA LIT ET QU'ON L'ÉCRIT (M43.7, planche
// `R-Instructions`) — pur, tenu par `test/instructions.test.ts`. Pour le
// dirigeant, une instruction est UNE PHRASE : ce que Relvo doit savoir ou
// faire. Le modèle, lui, garde un nom et un texte (`KnowledgeDocument`) : le
// texte est l'instruction, le nom ses premiers mots — sauf quand quelqu'un lui
// a donné un vrai titre, que l'on garde.

export type InstructionData = {
  id: string;
  name: string;
  content: string | null;
  /** Relvo l'applique. Désactivée, elle reste écrite et ne compte plus. */
  active: boolean;
};

type Ecrite = Pick<InstructionData, "name" | "content">;

/** Ce que l'instruction dit — à défaut de texte, son titre : c'est alors lui, l'instruction. */
export function texteDInstruction(n: Ecrite): string {
  return n.content?.trim() || n.name.trim();
}

/** Le nom qu'une instruction prend de son texte : ses premiers mots. */
export function nomDInstruction(texte: string): string {
  return premiersMots(texte);
}

/**
 * Ce qu'on enregistre du texte saisi. Le nom suit le texte tant qu'il n'était
 * que ses premiers mots ; un titre écrit à part — par le dirigeant autrefois,
 * par Relvo dans un échange — reste.
 */
export function instructionAEcrire(
  texte: string,
  avant?: Ecrite,
): { name: string; content: string } | null {
  const saisi = texte.trim();
  if (!saisi) return null;
  const titreAPart =
    avant?.content?.trim() &&
    avant.name.trim() !== nomDInstruction(avant.content);
  return {
    name: titreAPart ? avant!.name.trim() : nomDInstruction(saisi),
    content: saisi,
  };
}

/** La phrase sous le titre de la page : ce que ces instructions sont, et où sont les autres. */
export function introDesInstructions(avecActivites: boolean): string {
  return avecActivites
    ? "Ce que Relvo doit savoir ou faire partout. Une activité peut avoir les siennes en plus."
    : "Ce que Relvo doit savoir ou faire partout. Un dossier peut avoir les siennes en plus.";
}
