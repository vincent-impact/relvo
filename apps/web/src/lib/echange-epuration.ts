import type { RelvoUIMessage, SortieOutil } from "@/server/ia/echange/outils";

// L'ÉPURATION D'UN ÉCHANGE RELU (M43.3, 04 §11) — pure, tenue par
// `test/echange-resultats.test.ts`. L'historique garde un échange tant que le
// compte existe, mais Relvo n'est pas l'archive du courrier : un message que le
// nettoyage a effacé, un sujet parti de la corbeille, ne se relisent pas dans
// l'échange qui les avait montrés. Avant de rendre un échange, on retire de
// ses sorties d'outil ce qui n'existe plus — la carte, le texte, la porte — et
// il en reste la mention. Ce que Relvo a DIT reste : c'est le dialogue.

export type References = {
  messages: string[];
  sujets: string[];
  taches: string[];
  conversations: string[];
};

/** Ce qui existe encore, parmi ce que l'échange cite. */
export type Vivants = {
  messages: ReadonlySet<string>;
  sujets: ReadonlySet<string>;
  taches: ReadonlySet<string>;
  conversations: ReadonlySet<string>;
};

type Partie = {
  type: string;
  state?: string;
  output?: unknown;
};

function sorties(messages: readonly RelvoUIMessage[]): SortieOutil[] {
  const out: SortieOutil[] = [];
  for (const m of messages) {
    if (m.role !== "assistant") continue;
    for (const p of m.parts as Partie[]) {
      if (p.type.startsWith("tool-") && p.state === "output-available") {
        out.push(p.output as SortieOutil);
      }
    }
  }
  return out;
}

/** Tout ce qu'un échange cite et qui peut avoir disparu depuis. */
export function referencesDeLEchange(
  messages: readonly RelvoUIMessage[],
): References {
  const r = {
    messages: new Set<string>(),
    sujets: new Set<string>(),
    taches: new Set<string>(),
    conversations: new Set<string>(),
  };
  for (const s of sorties(messages)) {
    switch (s.type) {
      case "affaires":
        s.sujets.forEach((x) => r.sujets.add(x.id));
        break;
      case "affaire":
        r.sujets.add(s.sujet.id);
        s.taches.forEach((x) => r.taches.add(x.id));
        break;
      case "taches":
        s.taches.forEach((x) => r.taches.add(x.id));
        break;
      case "contact":
        s.sujets.forEach((x) => r.sujets.add(x.id));
        break;
      case "messages":
      case "messages-montres":
        s.messages.forEach((x) => r.messages.add(x.id));
        break;
      case "message":
        r.messages.add(s.message.id);
        s.fil.forEach((x) => r.messages.add(x.id));
        break;
      case "conversations":
        s.conversations.forEach((x) => r.conversations.add(x.id));
        break;
      case "tache-creee":
      case "tache-modifiee":
      case "tache-cochee":
        r.taches.add(s.tache.id);
        break;
      case "affaire-creee":
      case "affaire-modifiee":
        r.sujets.add(s.sujet.id);
        break;
      case "message-envoye":
        r.messages.add(s.messageId);
        break;
      default:
        break;
    }
  }
  return {
    messages: [...r.messages],
    sujets: [...r.sujets],
    taches: [...r.taches],
    conversations: [...r.conversations],
  };
}

/** Garde ce qui vit ; dit combien sont partis, en comptant ceux d'avant. */
function tri<T extends { id: string }>(
  liste: T[],
  vivants: ReadonlySet<string>,
  deja: number | undefined,
): { garde: T[]; effaces: number | undefined; change: boolean } {
  const garde = liste.filter((x) => vivants.has(x.id));
  const partis = liste.length - garde.length;
  return {
    garde,
    effaces: partis + (deja ?? 0) || undefined,
    change: partis > 0,
  };
}

/** Une sortie sans ce qui n'existe plus, ou elle-même si rien n'a bougé. */
export function epurerLaSortie(s: SortieOutil, v: Vivants): SortieOutil {
  switch (s.type) {
    case "affaires": {
      const t = tri(s.sujets, v.sujets, s.effaces);
      return t.change ? { ...s, sujets: t.garde, effaces: t.effaces } : s;
    }
    case "affaire": {
      if (!v.sujets.has(s.sujet.id)) {
        return { type: "efface", quoi: "sujet", nombre: 1 };
      }
      const t = tri(s.taches, v.taches, undefined);
      return t.change ? { ...s, taches: t.garde } : s;
    }
    case "taches": {
      const t = tri(s.taches, v.taches, s.effaces);
      return t.change ? { ...s, taches: t.garde, effaces: t.effaces } : s;
    }
    case "contact": {
      const t = tri(s.sujets, v.sujets, undefined);
      return t.change ? { ...s, sujets: t.garde } : s;
    }
    case "messages": {
      const t = tri(s.messages, v.messages, s.effaces);
      return t.change ? { ...s, messages: t.garde, effaces: t.effaces } : s;
    }
    case "messages-montres": {
      const t = tri(s.messages, v.messages, s.effaces);
      if (!t.change) return s;
      return t.garde.length === 0
        ? { type: "efface", quoi: "message", nombre: t.effaces ?? 1 }
        : { ...s, messages: t.garde, effaces: t.effaces };
    }
    case "message": {
      if (!v.messages.has(s.message.id)) {
        return { type: "efface", quoi: "message", nombre: 1 };
      }
      const t = tri(s.fil, v.messages, undefined);
      return t.change ? { ...s, fil: t.garde } : s;
    }
    case "conversations": {
      const t = tri(s.conversations, v.conversations, s.effaces);
      return t.change
        ? { ...s, conversations: t.garde, effaces: t.effaces }
        : s;
    }
    case "tache-creee":
    case "tache-modifiee":
    case "tache-cochee":
      return s.efface || v.taches.has(s.tache.id) ? s : { ...s, efface: true };
    case "affaire-creee":
    case "affaire-modifiee":
      return s.efface || v.sujets.has(s.sujet.id) ? s : { ...s, efface: true };
    case "message-envoye":
      // Le texte parti n'est plus chez Relvo : la phrase reste, pas la copie.
      return s.efface || v.messages.has(s.messageId)
        ? s
        : { ...s, texte: "", efface: true };
    default:
      return s;
  }
}

/**
 * Un échange sans ce que le nettoyage a effacé depuis. `change` dit s'il faut
 * le récrire : épuré une fois, il ne garde plus la copie.
 */
export function epurerLesMessages(
  messages: readonly RelvoUIMessage[],
  vivants: Vivants,
): { messages: RelvoUIMessage[]; change: boolean } {
  let change = false;
  const epures = messages.map((m) => {
    if (m.role !== "assistant") return m;
    let touche = false;
    const parts = (m.parts as Partie[]).map((p) => {
      if (!p.type.startsWith("tool-") || p.state !== "output-available") {
        return p;
      }
      const sortie = epurerLaSortie(p.output as SortieOutil, vivants);
      if (sortie === p.output) return p;
      touche = true;
      return { ...p, output: sortie };
    });
    if (!touche) return m;
    change = true;
    return { ...m, parts } as RelvoUIMessage;
  });
  return { messages: epures, change };
}

/** Ce qu'un échange relu dit à la place de ce qui a été effacé. */
export function motDeLEfface(
  quoi: "message" | "sujet" | "conversation",
  nombre: number,
): string {
  if (nombre > 1) {
    return quoi === "sujet"
      ? `Ces ${nombre} sujets ont été effacés depuis.`
      : quoi === "conversation"
        ? `Ces ${nombre} conversations ont été effacées depuis.`
        : `Ces ${nombre} messages ont été effacés depuis.`;
  }
  return quoi === "sujet"
    ? "Ce sujet a été effacé depuis."
    : quoi === "conversation"
      ? "Cette conversation a été effacée depuis."
      : "Ce message a été effacé depuis.";
}
