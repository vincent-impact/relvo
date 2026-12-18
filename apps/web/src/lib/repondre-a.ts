// À QUI part « Répondre à l'expéditeur », dans un fil d'e-mails à plusieurs.
//
// UNE source : le nom et l'adresse viennent du MÊME message — le dernier reçu.
// Le nom est d'abord celui que l'e-mail PORTE : la fiche contact a été choisie
// d'après l'adresse seule, et une adresse partagée (un accueil, un alias de
// groupe) ferait écrire un nom au-dessus de l'adresse d'un autre. La fiche ne
// parle que si l'e-mail ne porte aucun nom — rien ne la contredit alors.
// Quand l'e-mail demande qu'on lui réponde ailleurs (`Reply-To` : une liste de
// diffusion, un formulaire de contact), c'est là que la réponse part, sous le
// nom que cette adresse porte.
//
// Module PUR : aucune dépendance, testé à part (`test/repondre-a.test.ts`).

export type MessageARepondre = {
  direction: "incoming" | "outgoing";
  /** L'adresse de l'expéditeur. */
  senderRaw: string | null;
  /** Le nom que le message porte lui-même — pas celui de la fiche. */
  senderOwnName: string | null;
  /** Le nom affiché dans le fil : celui de la fiche liée, quand il y en a une. */
  senderName?: string | null;
  /** Où l'e-mail demande qu'on lui réponde, quand ce n'est pas son expéditeur. */
  replyTo: { raw: string; name: string | null } | null;
};

export type RepondreA = {
  /** L'adresse où part la réponse. */
  adresse: string;
  /** Le nom que le message donne à cette adresse — null s'il n'en donne pas. */
  nom: string | null;
};

/** Un nom qui n'en est pas un : vide, ou l'adresse recopiée à la place du nom. */
function nomUtile(nom: string | null | undefined, adresse: string) {
  const n = nom
    ?.trim()
    .replace(/^["'<]+|["'>]+$/g, "")
    .trim();
  if (!n || n.toLowerCase() === adresse || n.includes("@")) return null;
  return n;
}

/** Celui à qui répondre : d'après le dernier message REÇU qui dit d'où il vient. */
export function repondreA(
  messages: readonly MessageARepondre[],
): RepondreA | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]!;
    if (m.direction !== "incoming") continue;
    const ailleurs = m.replyTo?.raw.trim().toLowerCase();
    if (ailleurs) {
      return { adresse: ailleurs, nom: nomUtile(m.replyTo?.name, ailleurs) };
    }
    const adresse = m.senderRaw?.trim().toLowerCase();
    if (adresse) {
      return {
        adresse,
        nom:
          nomUtile(m.senderOwnName, adresse) ?? nomUtile(m.senderName, adresse),
      };
    }
  }
  return null;
}

/** Comment le désigner dans une phrase : son nom, sinon son adresse. */
export function designer(r: RepondreA): string {
  return r.nom ?? r.adresse;
}

/**
 * Le choix « un seul destinataire », court : « À Karim seulement ». L'adresse
 * se lit dans la feuille, sous le nom : c'est elle qui lève le doute. Sans
 * nom, « À l'expéditeur seulement ».
 */
export function aUnSeul(r: RepondreA): string {
  const premier = r.nom?.split(/\s+/)[0]?.replace(/[,;]+$/, "");
  return premier ? `À ${premier} seulement` : "À l'expéditeur seulement";
}
