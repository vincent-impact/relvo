import type { SubjectRowData } from "@/components/shared/subject-row";
import type { TaskItemData } from "@/components/subject/task-item";
import type { ConversationRowData } from "@/lib/conversation-row";
import { gesteDeLaSortie } from "@/lib/echange-resultats";
import type {
  ConversationLigne,
  OutilsRelvoUI,
  RelvoUIMessage,
  SortieOutil,
} from "@/server/ia/echange/outils";

// CE QUE LE FIL MONTRE D'UN TOUR DE RELVO (M43.5, planches `R-Action`,
// `R-Messages`) — pur, tenu par `test/echange-fil.test.ts`. Un tour est une
// suite de morceaux — du texte, des outils appelés ; ce module dit comment ils
// se regroupent et se nomment :
//
//   - ce que Relvo est EN TRAIN de faire tient en une ligne, sous un anneau ;
//   - ses RECHERCHES de messages qui se suivent se comptent en une ligne grise
//     (R19 : ce qu'il trouve en cherchant est sa matière, pas sa réponse) ;
//   - ses GESTES qui se suivent se lisent d'abord, un bloc chacun, puis ce
//     qu'ils ont touché — un sujet, une tâche —, une seule fois, dans son
//     dernier état.

/** Ce que Relvo dit pendant qu'un outil tourne. */
export const EN_COURS: Record<keyof OutilsRelvoUI, string> = {
  list_subjects: "Je regarde vos sujets",
  get_subject: "Je lis la fiche",
  list_tasks: "Je regarde vos tâches",
  get_kpis: "Je compte",
  list_contacts: "Je cherche dans l’annuaire",
  get_contact: "Je cherche dans l’annuaire",
  search_messages: "Je cherche dans vos messages",
  get_message: "Je relis la conversation",
  show_messages: "Je vous montre le message",
  list_conversations: "Je regarde vos conversations",
  search_knowledge: "Je cherche dans vos dossiers",
  get_mail_reading: "Je regarde où j’en suis",
  propose_parcours: "Je cherche le bon parcours",
  create_task: "Je crée la tâche",
  update_task: "Je modifie la tâche",
  mark_task_done: "Je coche la tâche",
  mark_task_deleted: "Je retire la tâche",
  create_subject: "J’ouvre le sujet",
  update_subject_status: "Je change l’état du sujet",
  update_subject_priority: "Je change la priorité",
  update_subject_summary: "Je récris le résumé",
  create_message_draft: "Je prépare la réponse",
  send_message: "J’envoie le message",
  list_folders: "Je regarde vos dossiers",
  create_activity: "Je crée l’activité",
  move_activity: "Je déplace l’activité",
  create_folder: "Je crée le dossier",
  move_folder: "Je range le dossier",
  move_subject: "Je range le sujet",
  create_knowledge_note: "J’écris l’instruction",
  update_knowledge_note: "Je modifie l’instruction",
  delete_knowledge_note: "Je retire l’instruction",
};

/** Le morceau d'un message, vu d'ici : ce qu'il faut pour le ranger. */
type Morceau = {
  type: string;
  text?: string;
  state?: string;
  toolCallId?: string;
  input?: unknown;
  output?: unknown;
};

const estOutil = (p: Morceau) => p.type.startsWith("tool-");
const nomDOutil = (p: Morceau) => p.type.slice("tool-".length);
const sortieDe = (p: Morceau): SortieOutil | null =>
  estOutil(p) && p.state === "output-available"
    ? (p.output as SortieOutil)
    : null;

const sansAccent = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

/**
 * Les intitulés des sujets que l'échange a déjà montrés — de quoi nommer celui
 * que Relvo rouvre (« Je regarde le sujet Ouverture Nîmes… »).
 */
export function titresConnus(messages: readonly RelvoUIMessage[]): string[] {
  const titres = new Set<string>();
  for (const m of messages) {
    for (const p of m.parts as Morceau[]) {
      const s = sortieDe(p);
      if (!s) continue;
      if (s.type === "affaires") s.sujets.forEach((a) => titres.add(a.title));
      else if (s.type === "contact")
        s.sujets.forEach((a) => titres.add(a.title));
      else if (
        s.type === "affaire" ||
        s.type === "affaire-creee" ||
        s.type === "affaire-modifiee"
      )
        titres.add(s.sujet.title);
    }
  }
  return [...titres];
}

/**
 * Ce que Relvo fait, pendant qu'il le fait. Il nomme le sujet qu'il rouvre
 * quand l'échange le connaît déjà — jamais d'après le bout de titre que le
 * modèle cherche, qui n'est pas un nom.
 */
export function phraseEnCours(
  outil: string,
  entree: unknown,
  titres: readonly string[] = [],
): string {
  if (outil === "get_subject") {
    const bout = (entree as { titre?: unknown } | null | undefined)?.titre;
    if (typeof bout === "string" && bout.trim()) {
      const cherche = sansAccent(bout);
      const trouves = titres.filter((t) => sansAccent(t).includes(cherche));
      if (trouves.length === 1) return `Je regarde le sujet ${trouves[0]}`;
    }
  }
  return EN_COURS[outil as keyof OutilsRelvoUI] ?? "Je regarde";
}

/** Les recherches qui se suivent, en une ligne. */
export function motDesRecherches(n: number): string {
  return n > 1
    ? `${n} recherches dans vos messages`
    : "1 recherche dans vos messages";
}

/** Les outils par lesquels Relvo CHERCHE un message : leur résultat ne se montre pas (R19). */
const OUTILS_DE_RECHERCHE = new Set(["search_messages", "get_message"]);

export type BlocDuTour<P> =
  | { genre: "texte"; part: P }
  | { genre: "outil"; part: P }
  | { genre: "recherches"; parts: P[] }
  | { genre: "gestes"; parts: P[] };

/**
 * Un tour, en blocs : les recherches abouties qui se suivent se fondent en un
 * bloc, les gestes qui se suivent aussi. Une recherche en cours garde son « je
 * cherche… » ; un texte vide ne compte pas.
 */
export function blocsDuTour<P extends Morceau>(
  parts: readonly P[],
): BlocDuTour<P>[] {
  const blocs: BlocDuTour<P>[] = [];
  for (const p of parts) {
    if (p.type === "text") {
      if (p.text?.trim()) blocs.push({ genre: "texte", part: p });
      continue;
    }
    if (!estOutil(p)) continue;
    const s = sortieDe(p);
    const genre =
      s && OUTILS_DE_RECHERCHE.has(nomDOutil(p))
        ? "recherches"
        : s && gesteDeLaSortie(s)
          ? "gestes"
          : null;
    const dernier = blocs[blocs.length - 1];
    if (!genre) blocs.push({ genre: "outil", part: p });
    else if (dernier?.genre === genre) dernier.parts.push(p);
    else blocs.push({ genre, parts: [p] });
  }
  return blocs;
}

/**
 * Ce que des gestes ont touché, à montrer sous leurs blocs : chaque sujet et
 * chaque tâche une seule fois, dans l'état où le dernier geste l'a laissé. Ce
 * qui a été effacé depuis ne se montre plus.
 */
export function objetsDesGestes(sorties: readonly SortieOutil[]): {
  sujets: SubjectRowData[];
  taches: TaskItemData[];
} {
  const sujets = new Map<string, SubjectRowData>();
  const taches = new Map<string, TaskItemData>();
  for (const s of sorties) {
    if (s.type === "affaire-creee" || s.type === "affaire-modifiee") {
      if (!s.efface) sujets.set(s.sujet.id, s.sujet);
    } else if (
      s.type === "tache-creee" ||
      s.type === "tache-modifiee" ||
      s.type === "tache-cochee"
    ) {
      if (!s.efface) taches.set(s.tache.id, s.tache);
    }
  }
  return { sujets: [...sujets.values()], taches: [...taches.values()] };
}

/** « 19 oct. » depuis un horodatage français « AAAA-MM-JJ HH:MM » (PITFALLS #55), sans parser d'instant. */
export function jourCourt(horodatage: string): string {
  return new Date(`${horodatage.slice(0, 10)}T12:00:00Z`).toLocaleDateString(
    "fr-FR",
    { day: "numeric", month: "short", timeZone: "UTC" },
  );
}

/**
 * Une conversation que Relvo liste, en ligne de la page Conversations
 * (invariant 31 : Relvo rend les composants du produit). Elle ne se balaie pas
 * d'ici, et ne dit ni sa tâche ni la couleur de ses sujets : l'outil ne les
 * porte pas.
 */
export function ligneDeConversation(c: ConversationLigne): ConversationRowData {
  return {
    id: c.id,
    title: c.titre,
    preview: c.apercu,
    time: c.dernierMessageLe ? jourCourt(c.dernierMessageLe) : "",
    channelType: c.canal,
    boite: c.boite ?? (c.canal === "whatsapp" ? "WhatsApp" : "E-mail"),
    type:
      c.canal !== "whatsapp"
        ? "email_subject"
        : c.genre === "groupe"
          ? "whatsapp_group"
          : "whatsapp_direct",
    contactId: null,
    interlocutorName: c.interlocuteur,
    interlocutorRaw: null,
    unreadCount: c.nonLus,
    mentioned: false,
    ignored: false,
    sujets: c.sujets.map((title, i) => ({
      id: `${c.id}:${i}`,
      title,
      folderSlug: null,
      folderColor: null,
    })),
    tache: null,
    genre: c.genre ?? "personne",
    participants: [],
    ignore: null,
  };
}
