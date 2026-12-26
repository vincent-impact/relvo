import {
  canalDeLEtapeDeMigration,
  canalDeLEtapeDePassage,
  ETAPE_RELEVE_IGNOREES,
  ETAPES,
} from "./questions";
import { ETAPE_DOMAINE_PROPOSE } from "./folders";
import { QuestionStatus } from "../generated/prisma/enums";
import type { TenantDb } from "../tenant";

// LES ÉCHANGES DE RELVO (05 §11.12, recette de l'alpha) — pur, tenu par
// `test/echanges-relvo.test.ts`. Relvo ne mélange pas ce qu'il a à dire avec
// la discussion du dirigeant : chaque chose est un ÉCHANGE À PART, avec son
// titre, regroupé par son ORIGINE — l'étape du script → « Prise en main », la
// lecture d'une boîte → « Lecture de … », une question née d'un sujet →
// l'échange de ce sujet, qui porte son nom, un dossier proposé par le courrier → « Des dossiers
// pour votre courrier », la migration d'une boîte → la boîte. Rien ne change
// au persisté : la `RelvoQuestion` reste l'état, c'est sa VUE qui se regroupe.
// Le disque ouvre toujours un échange vide ; ce que Relvo attend se lit en
// tête, une ligne par échange ; le badge compte les échanges qui attendent
// une réponse ; la notification et l'accueil mènent à l'échange concerné.

/** L'échange du passage de WhatsApp (M51.15) : `whatsapp:<canal>`. */
export const CLE_ECHANGE_WHATSAPP = "whatsapp:";
const TITRE_DU_PASSAGE = "Votre WhatsApp";

export type NatureEchangeRelvo =
  | "releve"
  | "migration"
  | "prise-en-main"
  | "lecture"
  | "dossiers"
  | "sujet"
  | "question";

export type QuestionPourEchange = {
  id: string;
  text: string;
  status: "open" | "answered" | "dismissed";
  answer: string | null;
  originStep: string | null;
  subjectId: string | null;
  originSubjectId: string | null;
  /** Le titre du sujet concerné, pour nommer l'échange. */
  subjectTitle?: string | null;
  askedAt: Date;
  answeredAt: Date | null;
};

export type LecturePourEchange = {
  id: string;
  channelName: string | null;
  status: string;
  messagesImported: number;
  subjectsOpened: number;
  requestedAt: Date;
  /** Ce qu'elle a mis de côté, et quand elle a fini — pour l'historique. */
  conversationsIgnored?: number;
  finishedAt?: Date | null;
};

export type EchangeRelvo = {
  /** La clé, stable, qui nomme l'échange dans l'adresse et la notification. */
  cle: string;
  nature: NatureEchangeRelvo;
  titre: string;
  /** Une ligne grise sous le titre : où on en est. */
  sousTitre: string;
  /** Les questions ouvertes, dans l'ordre où l'on y répond. */
  ouvertes: string[];
  /** Les questions répondues ou écartées de cet échange, les plus anciennes d'abord. */
  passees: string[];
  lectureId: string | null;
  channelId: string | null;
  subjectId: string | null;
  /** Relvo TRAVAILLE dans cet échange (une lecture qui tourne) : la ligne respire. */
  enCours: boolean;
  /** Le début de l'échange, ISO 8601. */
  depuis: string;
};

const PREFIXE_SCRIPT = "prise-en-main/";
/** L'échange qui porte tous les relevés de ce que Relvo a ignoré (M25.11). */
export const CLE_ECHANGE_IGNOREES = "ignorees";

/**
 * La clé de l'échange qui porte une question — pure, d'après la question
 * seule : la notification qui naît avec elle sait où mener.
 */
export function cleDeLaQuestion(q: {
  id: string;
  originStep: string | null;
  subjectId: string | null;
  originSubjectId: string | null;
}): string {
  const step = q.originStep;
  if (step) {
    if (step.startsWith(`${ETAPE_RELEVE_IGNOREES}/`))
      return CLE_ECHANGE_IGNOREES;
    const canal = canalDeLEtapeDeMigration(step);
    if (canal) return `boite:${canal}`;
    const whatsapp = canalDeLEtapeDePassage(step);
    if (whatsapp) return `${CLE_ECHANGE_WHATSAPP}${whatsapp}`;
    if (step.startsWith(`${ETAPES.finDeLecture}/`)) {
      return `lecture:${step.slice(ETAPES.finDeLecture.length + 1)}`;
    }
    if (step.startsWith(PREFIXE_SCRIPT)) return "prise-en-main";
    if (step.startsWith(`${ETAPE_DOMAINE_PROPOSE}/`)) return "dossiers";
  }
  const sujet = q.subjectId ?? q.originSubjectId;
  if (sujet) return `sujet:${sujet}`;
  return `question:${q.id}`;
}

/** La nature d'un échange, lue dans sa clé. */
export function natureDeLaCle(cle: string): NatureEchangeRelvo {
  if (cle === CLE_ECHANGE_IGNOREES) return "releve";
  if (cle === "prise-en-main") return "prise-en-main";
  if (cle === "dossiers") return "dossiers";
  if (cle.startsWith("boite:")) return "migration";
  if (cle.startsWith(CLE_ECHANGE_WHATSAPP)) return "migration";
  if (cle.startsWith("lecture:")) return "lecture";
  if (cle.startsWith("sujet:")) return "sujet";
  return "question";
}

const RANG: Record<NatureEchangeRelvo, number> = {
  migration: 0,
  releve: 3,
  "prise-en-main": 1,
  lecture: 2,
  dossiers: 3,
  sujet: 4,
  question: 4,
};

function pluriel(n: number, un: string, plusieurs: string): string {
  return `${n} ${n > 1 ? plusieurs : un}`;
}

/** Le titre d'une question quand il nomme l'échange : la question, bornée. */
export function titreDeQuestion(text: string, max = 80): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const coupe = t.slice(0, max);
  const espace = coupe.lastIndexOf(" ");
  return `${(espace > max / 2 ? coupe.slice(0, espace) : coupe).replace(/[\s,;:.!?]+$/, "")}…`;
}

/** Sous le nom d'une lecture finie dont l'annonce n'a pas été vue. */
export const LECTURE_A_VOIR = "C'est lu : voici ce qui en est sorti";

function sousTitreLecture(l: LecturePourEchange): string {
  const compteurs = [
    pluriel(l.subjectsOpened, "sujet ouvert", "sujets ouverts"),
    pluriel(l.messagesImported, "message lu", "messages lus"),
  ].join(", ");
  switch (l.status) {
    case "pending":
      return "Ça commence";
    case "running":
      return `En cours · ${compteurs}`;
    case "done":
    case "capped":
      return `Terminée · ${compteurs}`;
    default:
      return `Interrompue · ${compteurs}`;
  }
}

/**
 * Regroupe les questions — ouvertes et passées — et les lectures en échanges
 * de Relvo, dans l'ordre où on les ouvre : la migration d'une boîte d'abord
 * (elle a été poussée au dirigeant), la prise en main, les lectures, les
 * dossiers proposés, puis le reste, les plus anciens d'abord. Un échange sans
 * question ouverte ni lecture vivante n'existe pas : ce qui est fini ne se
 * montre plus.
 */
export function regrouperEchangesRelvo(input: {
  questions: QuestionPourEchange[];
  lectures: LecturePourEchange[];
  /** L'adresse des boîtes à migrer, par canal, pour nommer leur échange. */
  boites?: Record<string, string>;
}): EchangeRelvo[] {
  const groupes = new Map<string, EchangeRelvo>();
  const questionsParCle = new Map<string, QuestionPourEchange[]>();

  for (const l of input.lectures) {
    const cle = `lecture:${l.id}`;
    groupes.set(cle, {
      cle,
      nature: "lecture",
      titre: l.channelName
        ? `Lecture de ${l.channelName}`
        : "Lecture de votre boîte",
      sousTitre: sousTitreLecture(l),
      ouvertes: [],
      passees: [],
      lectureId: l.id,
      channelId: null,
      subjectId: null,
      enCours: l.status === "pending" || l.status === "running",
      depuis: l.requestedAt.toISOString(),
    });
  }

  const triees = [...input.questions].sort(
    (a, b) => a.askedAt.getTime() - b.askedAt.getTime(),
  );
  for (const q of triees) {
    const cle = cleDeLaQuestion(q);
    const liste = questionsParCle.get(cle) ?? [];
    liste.push(q);
    questionsParCle.set(cle, liste);
  }

  for (const [cle, qs] of questionsParCle) {
    const ouvertes = qs.filter((q) => q.status === "open");
    const passees = qs.filter((q) => q.status !== "open");
    const nature = natureDeLaCle(cle);
    const existant = groupes.get(cle);
    if (existant) {
      // Une lecture porte l'annonce de sa fin (M46.6) : finie, elle dit
      // qu'il y a de quoi faire plutôt que ce qu'elle a compté.
      existant.ouvertes = ouvertes.map((q) => q.id);
      existant.passees = passees.map((q) => q.id);
      if (ouvertes.length > 0 && !existant.enCours) {
        existant.sousTitre = LECTURE_A_VOIR;
      }
      continue;
    }
    if (ouvertes.length === 0) continue;
    const premiere = ouvertes[0]!;
    const base = {
      cle,
      nature,
      ouvertes: ouvertes.map((q) => q.id),
      passees: passees.map((q) => q.id),
      lectureId: null,
      channelId: null,
      subjectId: null,
      enCours: false,
      depuis: qs[0]!.askedAt.toISOString(),
    };
    switch (nature) {
      case "prise-en-main": {
        groupes.set(cle, {
          ...base,
          titre: "Prise en main",
          sousTitre:
            ouvertes.length === 1
              ? "Il reste une étape"
              : `Il reste ${ouvertes.length} étapes`,
        });
        break;
      }
      case "migration": {
        // WhatsApp à passer au serveur de l'organisation (M51.15).
        if (cle.startsWith(CLE_ECHANGE_WHATSAPP)) {
          groupes.set(cle, {
            ...base,
            channelId: cle.slice(CLE_ECHANGE_WHATSAPP.length),
            titre: TITRE_DU_PASSAGE,
            sousTitre: "À relier à nouveau",
          });
          break;
        }
        const canal = cle.slice("boite:".length);
        const adresse = input.boites?.[canal];
        groupes.set(cle, {
          ...base,
          channelId: canal,
          titre: adresse ? `Votre boîte ${adresse}` : "Votre boîte e-mail",
          sousTitre: "À relier à nouveau avec Google",
        });
        break;
      }
      case "lecture": {
        // L'annonce d'une lecture finie depuis longtemps, pas encore vue :
        // l'échange reste, tant qu'elle attend.
        groupes.set(cle, {
          ...base,
          lectureId: cle.slice("lecture:".length),
          titre: "Lecture de votre boîte",
          sousTitre: LECTURE_A_VOIR,
        });
        break;
      }
      case "releve":
        groupes.set(cle, {
          ...base,
          titre: "Ce que j'ai mis de côté",
          sousTitre: "Le relevé de la semaine",
        });
        break;
      case "dossiers":
        groupes.set(cle, {
          ...base,
          titre: "Des dossiers pour votre courrier",
          sousTitre: pluriel(ouvertes.length, "proposition", "propositions"),
        });
        break;
      case "sujet": {
        const subjectId = cle.slice("sujet:".length);
        const sujet = qs.find((q) => q.subjectTitle)?.subjectTitle ?? null;
        groupes.set(cle, {
          ...base,
          subjectId,
          // Nommé par son sujet : c'est à lui qu'on le reconnaît.
          titre: sujet ?? titreDeQuestion(premiere.text),
          sousTitre: sujet
            ? pluriel(
                ouvertes.length,
                "question sur ce sujet",
                "questions sur ce sujet",
              )
            : pluriel(ouvertes.length, "question", "questions"),
        });
        break;
      }
      default:
        groupes.set(cle, {
          ...base,
          titre: titreDeQuestion(premiere.text),
          sousTitre: pluriel(ouvertes.length, "question", "questions"),
        });
    }
  }

  return [...groupes.values()].sort(
    (a, b) =>
      RANG[a.nature] - RANG[b.nature] || a.depuis.localeCompare(b.depuis),
  );
}

/**
 * Le nombre d'échanges qui ATTENDENT une réponse — le badge du disque
 * (invariant 36) : d'après les questions ouvertes seules, sans la base des
 * lectures, parce qu'une lecture qui tourne n'attend rien du dirigeant.
 */
export function compterEchangesEnAttente(
  questions: {
    id: string;
    originStep: string | null;
    subjectId: string | null;
    originSubjectId: string | null;
  }[],
): number {
  return new Set(questions.map(cleDeLaQuestion)).size;
}

/** Le badge du disque, lu en base : les échanges qui attendent une réponse. */
export async function countEchangesEnAttente(db: TenantDb): Promise<number> {
  const rows = await db.relvoQuestion.findMany({
    where: { status: QuestionStatus.open },
    select: {
      id: true,
      originStep: true,
      subjectId: true,
      originSubjectId: true,
    },
  });
  return compterEchangesEnAttente(rows);
}

/** Un échange de Relvo TERMINÉ, tel que l'historique le garde (M43.4). */
export type EchangeRelvoTermine = {
  cle: string;
  nature: NatureEchangeRelvo;
  titre: string;
  /** Ce qui en est sorti, en une ligne. */
  resume: string;
  /** Ses questions, répondues ou écartées, les plus anciennes d'abord. */
  passees: string[];
  /** La lecture qu'il suivait, avec ce qu'elle a compté. */
  lecture: {
    id: string;
    status: string;
    messagesImported: number;
    subjectsOpened: number;
    conversationsIgnored: number;
  } | null;
  subjectId: string | null;
  /** Quand il s'est terminé, ISO 8601 : sa dernière réponse, ou la fin de sa lecture. */
  finLe: string;
};

/** Ce qu'une lecture finie a donné, en une ligne. */
export function resumeDeLecture(l: {
  subjectsOpened: number;
  conversationsIgnored: number;
}): string {
  const morceaux = [
    l.subjectsOpened > 0
      ? pluriel(l.subjectsOpened, "sujet ouvert", "sujets ouverts")
      : null,
    l.conversationsIgnored > 0
      ? pluriel(
          l.conversationsIgnored,
          "conversation ignorée",
          "conversations ignorées",
        )
      : null,
  ].filter(Boolean);
  return morceaux.length > 0 ? morceaux.join(", ") : "Rien à ouvrir";
}

/** Le nom d'un échange terminé : son origine, comme quand il attendait. */
function titreDuTermine(
  cle: string,
  nature: NatureEchangeRelvo,
  qs: QuestionPourEchange[],
  boites: Record<string, string> | undefined,
): string {
  switch (nature) {
    case "prise-en-main":
      return "Prise en main";
    case "dossiers":
      return "Des dossiers pour votre courrier";
    case "releve":
      return "Ce que j'ai mis de côté";
    case "lecture":
      return "Lecture de votre boîte";
    case "migration": {
      if (cle.startsWith(CLE_ECHANGE_WHATSAPP)) return TITRE_DU_PASSAGE;
      const adresse = boites?.[cle.slice("boite:".length)];
      return adresse ? `Votre boîte ${adresse}` : "Votre boîte e-mail";
    }
    default:
      return (
        qs.find((q) => q.subjectTitle)?.subjectTitle ??
        titreDeQuestion(qs[0]?.text ?? "Une question de Relvo")
      );
  }
}

/**
 * Les échanges de Relvo TERMINÉS (M43.4) — ceux que `regrouperEchangesRelvo`
 * ne montre plus : plus aucune question ouverte, plus de lecture qui tourne.
 * Terminé, un échange rejoint l'historique, avec ce qui en est sorti : ce
 * qu'une lecture a compté, ou le nombre de réponses notées. Les plus récents
 * d'abord. Rien n'est persisté pour cela : la question et la lecture sont
 * l'état, c'est leur vue qui se regroupe.
 */
export function echangesTerminesDeRelvo(input: {
  questions: QuestionPourEchange[];
  lectures: LecturePourEchange[];
  boites?: Record<string, string>;
}): EchangeRelvoTermine[] {
  const questionsParCle = new Map<string, QuestionPourEchange[]>();
  const triees = [...input.questions].sort(
    (a, b) => a.askedAt.getTime() - b.askedAt.getTime(),
  );
  for (const q of triees) {
    const cle = cleDeLaQuestion(q);
    questionsParCle.set(cle, [...(questionsParCle.get(cle) ?? []), q]);
  }

  const termines: EchangeRelvoTermine[] = [];
  const dernierTemps = (qs: QuestionPourEchange[]) =>
    Math.max(...qs.map((q) => (q.answeredAt ?? q.askedAt).getTime()));

  const lectures = new Set<string>();
  for (const l of input.lectures) {
    const cle = `lecture:${l.id}`;
    lectures.add(cle);
    const qs = questionsParCle.get(cle) ?? [];
    if (l.status === "pending" || l.status === "running") continue;
    if (qs.some((q) => q.status === "open")) continue;
    const fin = Math.max(
      (l.finishedAt ?? l.requestedAt).getTime(),
      qs.length > 0 ? dernierTemps(qs) : 0,
    );
    const compte = {
      subjectsOpened: l.subjectsOpened,
      conversationsIgnored: l.conversationsIgnored ?? 0,
    };
    termines.push({
      cle,
      nature: "lecture",
      titre: l.channelName
        ? `Lecture de ${l.channelName}`
        : "Lecture de votre boîte",
      resume: resumeDeLecture(compte),
      passees: qs.map((q) => q.id),
      lecture: {
        id: l.id,
        status: l.status,
        messagesImported: l.messagesImported,
        ...compte,
      },
      subjectId: null,
      finLe: new Date(fin).toISOString(),
    });
  }

  for (const [cle, qs] of questionsParCle) {
    if (lectures.has(cle)) continue;
    if (qs.some((q) => q.status === "open")) continue;
    const nature = natureDeLaCle(cle);
    const repondues = qs.filter(
      (q) => q.status === QuestionStatus.answered,
    ).length;
    termines.push({
      cle,
      nature,
      titre: titreDuTermine(cle, nature, qs, input.boites),
      resume:
        repondues > 0
          ? pluriel(repondues, "réponse notée", "réponses notées")
          : "Sans réponse",
      passees: qs.map((q) => q.id),
      lecture: null,
      subjectId: nature === "sujet" ? cle.slice("sujet:".length) : null,
      finLe: new Date(dernierTemps(qs)).toISOString(),
    });
  }

  return termines.sort((a, b) => b.finLe.localeCompare(a.finLe));
}
