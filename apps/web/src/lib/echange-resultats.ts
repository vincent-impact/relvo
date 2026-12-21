import type { Annulation } from "@relvo/db";
import type { RelvoUIMessage, SortieOutil } from "@/server/ia/echange/outils";
import { ficheDeLActivite, sujetsDuDossier } from "@/lib/construction";
import { premiersMots } from "@/lib/echanges-regles";

// CE QUI EST SORTI D'UN ÉCHANGE (M43.3, M43.5) — pur, tenu par
// `test/echange-resultats.test.ts`. Un geste de Relvo se dit d'UNE phrase, la
// même dans le fil (son bloc, avec « Voir » et « Annuler »), en tête d'un
// échange relu (« Ce qui en est sorti ») et, compté, sur sa ligne dans
// l'historique (« 2 sujets modifiés »). Ce module lit les sorties d'outil ; il
// n'écrit rien et ne connaît pas la base.

type Compte =
  | "tache-creee"
  | "tache-modifiee"
  | "tache-cochee"
  | "tache-retiree"
  | "sujet-ouvert"
  | "sujet-modifie"
  | "reponse-preparee"
  | "reponse-envoyee"
  | "instruction-ajoutee"
  | "instruction-modifiee"
  | "instruction-retiree"
  | "dossier-cree"
  | "dossier-deplace"
  | "activite-creee"
  | "activite-deplacee";

/** Chaque compte, au singulier puis au pluriel — dans l'ordre où le résumé les dit. */
const MOTS: Record<Compte, [string, string]> = {
  "sujet-ouvert": ["sujet ouvert", "sujets ouverts"],
  "sujet-modifie": ["sujet modifié", "sujets modifiés"],
  "tache-creee": ["tâche créée", "tâches créées"],
  "tache-modifiee": ["tâche modifiée", "tâches modifiées"],
  "tache-cochee": ["tâche cochée", "tâches cochées"],
  "tache-retiree": ["tâche retirée", "tâches retirées"],
  "reponse-preparee": ["réponse préparée", "réponses préparées"],
  "reponse-envoyee": ["réponse envoyée", "réponses envoyées"],
  "instruction-ajoutee": ["instruction ajoutée", "instructions ajoutées"],
  "instruction-modifiee": ["instruction modifiée", "instructions modifiées"],
  "instruction-retiree": ["instruction retirée", "instructions retirées"],
  "dossier-cree": ["dossier créé", "dossiers créés"],
  "dossier-deplace": ["dossier déplacé", "dossiers déplacés"],
  "activite-creee": ["activité créée", "activités créées"],
  "activite-deplacee": ["activité déplacée", "activités déplacées"],
};

export type GesteDeRelvo = {
  /** Ce que Relvo a fait, en une phrase, point compris. */
  phrase: string;
  /** Où le voir, ou null quand rien n'y mène. */
  voir: string | null;
  /** De quoi le défaire — null pour ce qui ne se défait pas (un message parti). */
  annulation: Annulation | null;
  compte: Compte;
  /** Ce que le geste a touché : deux gestes sur le même sujet en modifient un seul. */
  objet: string;
};

/** Le geste que porte une sortie d'outil, ou null : une lecture n'en est pas un. */
export function gesteDeLaSortie(s: SortieOutil): GesteDeRelvo | null {
  switch (s.type) {
    case "tache-creee":
    case "tache-modifiee":
    case "tache-cochee": {
      const t = s.tache;
      const verbe =
        s.type === "tache-creee"
          ? "J’ai créé la tâche"
          : s.type === "tache-modifiee"
            ? "J’ai modifié la tâche"
            : "J’ai coché la tâche";
      const ou =
        s.type === "tache-creee" && t.subjectTitle
          ? ` dans ${t.subjectTitle}`
          : "";
      return {
        phrase: `${verbe} « ${t.title} »${ou}.`,
        voir: s.efface ? null : t.subjectId ? `/sujets/${t.subjectId}` : "/",
        annulation: s.annulation,
        compte: s.type,
        objet: t.id,
      };
    }
    case "tache-supprimee":
      return {
        phrase: `J’ai retiré la tâche « ${s.titre} ».`,
        voir: null,
        annulation: s.annulation,
        compte: "tache-retiree",
        objet: s.annulation.a + s.titre,
      };
    case "affaire-creee":
      return {
        phrase: `J’ai ouvert le sujet « ${s.sujet.title} ».`,
        voir: s.efface ? null : `/sujets/${s.sujet.id}`,
        annulation: s.annulation,
        compte: "sujet-ouvert",
        objet: s.sujet.id,
      };
    case "affaire-modifiee":
      return {
        phrase: `${s.sujet.title} ${s.geste}.`,
        voir: s.efface ? null : `/sujets/${s.sujet.id}`,
        annulation: s.annulation,
        compte: "sujet-modifie",
        objet: s.sujet.id,
      };
    case "brouillon":
      return {
        phrase: `J’ai préparé une réponse pour ${s.contact}. Rien n’est envoyé : vous la relisez, puis vous l’envoyez.`,
        voir: `/conversations/${s.conversationId}?repondre=${s.taskId}&from=%2Frelvo`,
        annulation: s.annulation,
        compte: "reponse-preparee",
        objet: s.taskId,
      };
    case "message-envoye":
      return {
        phrase: `J’ai envoyé ce message à ${s.destinataire}, par ${s.canal === "email" ? "e-mail" : "WhatsApp"}.`,
        voir: s.efface
          ? null
          : `/conversations/${s.conversationId}?message=${s.messageId}&from=%2Frelvo`,
        annulation: null,
        compte: "reponse-envoyee",
        objet: s.messageId,
      };
    case "note":
      return {
        phrase:
          s.geste === "créée"
            ? s.partout
              ? `J’ai ajouté l’instruction « ${s.titre} », qui vaut partout.`
              : `J’ai ajouté l’instruction « ${s.titre} » dans ${s.domaine}.`
            : s.geste === "modifiée"
              ? `J’ai modifié l’instruction « ${s.titre} ».`
              : `J’ai retiré l’instruction « ${s.titre} ».`,
        // Celle d'une activité se voit dans sa fiche, à l'onglet Instructions
        // (M45.3) ; celle qui vaut partout, sur la page de Relvo (M43.7).
        // Celle d'un dossier de l'arbre d'avant n'a plus d'écran (M37.8).
        voir: s.activityId
          ? ficheDeLActivite(s.activityId, "instructions")
          : s.partout && s.geste !== "supprimée"
            ? "/relvo/instructions"
            : null,
        annulation: s.annulation,
        compte:
          s.geste === "créée"
            ? "instruction-ajoutee"
            : s.geste === "modifiée"
              ? "instruction-modifiee"
              : "instruction-retiree",
        objet: s.annulation.a + s.titre,
      };
    case "dossier":
      return {
        phrase:
          s.geste === "créé"
            ? `J’ai créé le dossier ${s.chemin}.`
            : `Le dossier ${s.nom} est maintenant ici : ${s.chemin}.`,
        // Un dossier s'ouvre sur ses sujets ; celui de l'arbre d'avant n'a
        // plus d'écran (M37.8).
        voir: s.activityId ? sujetsDuDossier(s.activityId, s.folderId) : null,
        annulation: s.annulation,
        compte: s.geste === "créé" ? "dossier-cree" : "dossier-deplace",
        objet: s.folderId,
      };
    case "activite":
      return {
        phrase:
          s.geste === "créée"
            ? `J’ai créé l’activité ${s.nom}.`
            : `J’ai déplacé l’activité ${s.nom}.`,
        voir: null,
        annulation: s.annulation,
        compte: s.geste === "créée" ? "activite-creee" : "activite-deplacee",
        objet: s.nom,
      };
    default:
      return null;
  }
}

/** Un geste d'un échange, avec l'appel d'outil qui l'a fait. */
export type GesteDansLEchange = GesteDeRelvo & { appel: string };

/**
 * Les gestes d'un échange, dans l'ordre où Relvo les a faits — sans ceux qui
 * ont été annulés depuis.
 */
export function gestesDeLEchange(
  messages: readonly RelvoUIMessage[],
  annules: readonly string[] = [],
): GesteDansLEchange[] {
  const ecartes = new Set(annules);
  const gestes: GesteDansLEchange[] = [];
  for (const m of messages) {
    if (m.role !== "assistant") continue;
    for (const p of m.parts) {
      const part = p as {
        type: string;
        state?: string;
        toolCallId?: string;
        output?: unknown;
      };
      if (!part.type.startsWith("tool-")) continue;
      if (part.state !== "output-available" || !part.toolCallId) continue;
      if (ecartes.has(part.toolCallId)) continue;
      const geste = gesteDeLaSortie(part.output as SortieOutil);
      if (geste) gestes.push({ ...geste, appel: part.toolCallId });
    }
  }
  return gestes;
}

export type ResultatDeLEchange = { texte: string; href: string | null };

/** Sans le point final : une ligne de « Ce qui en est sorti » n'est pas une phrase du fil. */
const sansPoint = (phrase: string) => phrase.replace(/\.$/, "");

/** Combien de fois Relvo a répondu. */
function reponses(messages: readonly RelvoUIMessage[]): number {
  return messages.filter(
    (m) =>
      m.role === "assistant" &&
      m.parts.some((p) => p.type === "text" && p.text.trim()),
  ).length;
}

/**
 * Ce qui est sorti d'un échange : une ligne par geste, à relire en tête
 * (`resultats`), et le tout en une ligne pour l'historique (`resume`) — des
 * comptes, dans l'ordre de `MOTS` ; sans geste, combien de réponses.
 */
export function resultatsDeLEchange(
  messages: readonly RelvoUIMessage[],
  annules: readonly string[] = [],
): { resultats: ResultatDeLEchange[]; resume: string } {
  const gestes = gestesDeLEchange(messages, annules);
  const resultats = gestes.map((g) => ({
    texte: sansPoint(g.phrase),
    href: g.voir,
  }));
  if (gestes.length === 0) {
    const n = reponses(messages);
    return {
      resultats,
      resume:
        n === 0
          ? "Rien de modifié"
          : n === 1
            ? "Une réponse, rien de modifié"
            : `${n} réponses, rien de modifié`,
    };
  }
  const objets = new Map<Compte, Set<string>>();
  for (const g of gestes) {
    const vus = objets.get(g.compte) ?? new Set<string>();
    vus.add(g.objet);
    objets.set(g.compte, vus);
  }
  const resume = (Object.keys(MOTS) as Compte[])
    .filter((c) => objets.has(c))
    .map((c) => {
      const n = objets.get(c)!.size;
      return `${n} ${MOTS[c][n > 1 ? 1 : 0]}`;
    })
    .join(", ");
  return { resultats, resume };
}

/** Le texte d'un message de l'interface, ou null. */
export function texteDuMessage(m: RelvoUIMessage | undefined): string | null {
  if (!m) return null;
  const t = m.parts
    .filter((p) => p.type === "text")
    .map((p) => p.text)
    .join("\n")
    .trim();
  return t || null;
}

/** L'intitulé d'un échange : les premiers mots du dirigeant. */
export function intituleDeLEchange(
  messages: readonly RelvoUIMessage[],
): string {
  return premiersMots(
    texteDuMessage(messages.find((m) => m.role === "user")) ?? "",
  );
}
