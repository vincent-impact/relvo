// LA CARTE VIVANTE — l'avancement de Relvo qui lit le courrier d'une boîte
// (05-ia §11.11, « l'avancement est une carte vivante, pas une suite de
// messages ») : ce qu'elle porte, et ce qu'elle dit dans ses mots. Tant que
// l'import n'est pas fermé, le total n'est pas connu et la carte le dit ; dès
// qu'il l'est, l'avancement se lit en fraction ; « rien trouvé encore » est une
// étape, jamais une impasse. Pur : son rendu vit dans l'échange
// (`relvo-chat/lecture-vivante.tsx`) et dans le parcours « Relier une boîte
// e-mail » ; sa logique — le rattrapage, `channel_catchups` — ne vit pas ici.

export type CarteVivanteData = {
  status: string;
  messagesImported: number;
  messagesTriaged: number;
  subjectsOpened: number;
  conversationsIgnored: number;
  /** Les candidats au tri quand l'import s'est fermé ; null tant qu'on ne les connaît pas. */
  candidatesTotal?: number | null;
  importDone?: boolean;
  stopReason?: string | null;
  /** Le nom de la boîte, quand plusieurs cartes se suivent. */
  channelName?: string | null;
};

/** Ce que Relvo dit de la lecture, selon son état — la même phrase sur l'accueil. */
export function phraseLecture(c: CarteVivanteData): string {
  const ou = c.channelName ? ` de ${c.channelName}` : "";
  switch (c.status) {
    case "pending":
      return `Je commence à lire le courrier des deux dernières semaines${ou}.`;
    case "running": {
      if (c.messagesImported === 0) {
        return `Je lis le courrier des deux dernières semaines${ou}. Je n’ai rien trouvé encore : la boîte se synchronise.`;
      }
      if (c.importDone && c.candidatesTotal != null && c.candidatesTotal > 0) {
        return `Je lis le courrier des deux dernières semaines${ou} : ${Math.min(c.messagesTriaged, c.candidatesTotal)} fils lus sur ${c.candidatesTotal}.`;
      }
      return `Je lis le courrier des deux dernières semaines${ou}. Je ne connais pas encore le total : les chiffres montent à mesure.`;
    }
    case "done":
      if (c.subjectsOpened === 0) {
        return `J’ai lu le courrier récent${ou} : rien à ouvrir pour l’instant. Je lirai chaque message qui arrive ; reliez une autre adresse si votre courrier arrive ailleurs.`;
      }
      return `J’ai lu le courrier récent${ou}. Le reste arrive au fil de l’eau.`;
    case "capped":
      if (
        c.stopReason === "nuits-epuisees" ||
        c.stopReason === "tranches-epuisees"
      ) {
        return `J’ai lu le courrier récent${ou} jusqu’où je pouvais. Le reste se trie au fil de l’eau.`;
      }
      return `J’ai lu le courrier récent${ou} jusqu’au garde-fou. Je continuerai cette nuit.`;
    default:
      return `La lecture du courrier${ou} s’est interrompue. Je reprends dans quelques minutes.`;
  }
}

/** La projection d'une ligne de rattrapage vers la carte — la même pour l'échange et le parcours. */
export function carteDepuisRattrapage(
  r: {
    status: string;
    messagesImported: number;
    messagesTriaged: number;
    subjectsOpened: number;
    conversationsIgnored: number;
    candidatesTotal: number | null;
    importDone: boolean;
    stopReason: string | null;
  },
  channelName: string | null,
): CarteVivanteData {
  return {
    status: r.status,
    messagesImported: r.messagesImported,
    messagesTriaged: r.messagesTriaged,
    subjectsOpened: r.subjectsOpened,
    conversationsIgnored: r.conversationsIgnored,
    candidatesTotal: r.candidatesTotal,
    importDone: r.importDone,
    stopReason: r.stopReason,
    channelName,
  };
}
