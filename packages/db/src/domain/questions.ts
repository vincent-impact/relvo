import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import {
  Actor,
  QuestionScope,
  QuestionStatus,
} from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { assertFound, DomainError } from "./errors";
import { avecOrigine, EVENT_TYPES, logEvent, type Origine } from "./events";
import {
  createFolderFromProposal,
  ETAPE_DOMAINE_PROPOSE,
  getDefaultFolder,
  listFolderProposals,
} from "./folders";
import { createNote } from "./knowledge";

// Domaine QUESTIONS DE RELVO (M18.9, livré par M10 — 02 RelvoQuestion, 05
// §11.12) : l'objet par lequel Relvo parle en premier. Une question porte une
// portée — un contact, un domaine, un sujet, ou le COMPTE pour une étape de
// script —, un texte, des réponses proposées quand elle se pose en formulaire,
// et sa destination : une réponse structurée modifie un objet du compte par la
// même fonction que l'écran ; une réponse libre devient une INSTRUCTION, en
// couche Compte ou Domaine (05 §11.11) — jamais la couche Produit.
//
// ⚠️ Une question n'est jamais une tâche (02). Tant qu'elle est ouverte, elle
// porte le badge du bouton Relvo et la ligne de l'accueil ; répondue ou
// écartée, elle ne se repose pas.

export const proposedAnswerSchema = z.object({
  key: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1).max(80),
  hint: z.string().trim().max(120).optional(),
  /** La réponse s'écrit : le formulaire ouvre un champ libre sous cette clé. */
  libre: z.boolean().optional(),
});
export type ProposedAnswer = z.infer<typeof proposedAnswerSchema>;

export const askQuestionSchema = z
  .object({
    scope: z.enum(QuestionScope),
    contactId: z.uuid().optional().nullable(),
    folderId: z.uuid().optional().nullable(),
    subjectId: z.uuid().optional().nullable(),
    text: z.string().trim().min(1).max(500),
    proposedAnswers: z.array(proposedAnswerSchema).max(6).optional(),
    /** L'étape de script d'origine — une seule question ouverte par étape. */
    originStep: z.string().trim().max(80).optional().nullable(),
    originSubjectId: z.uuid().optional().nullable(),
  })
  .refine(
    (q) => {
      const cibles = [q.contactId, q.folderId, q.subjectId].filter(Boolean);
      if (q.scope === QuestionScope.account) return cibles.length === 0;
      const attendue =
        q.scope === QuestionScope.contact
          ? q.contactId
          : q.scope === QuestionScope.folder
            ? q.folderId
            : q.subjectId;
      return cibles.length === 1 && Boolean(attendue);
    },
    { message: "Une question a exactement une cible, celle de sa portée." },
  );
export type AskQuestionInput = z.input<typeof askQuestionSchema>;

/** Les réponses proposées d'une question, lues sans faire confiance à la colonne. */
export function readProposedAnswers(raw: unknown): ProposedAnswer[] {
  const parsed = z.array(proposedAnswerSchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

/**
 * Pose une question. Pour une étape de script, une question ouverte de la
 * même étape n'est pas reposée : la première reste.
 */
export async function askQuestion(db: TenantDb, input: AskQuestionInput) {
  const data = askQuestionSchema.parse(input);
  return db.$transaction(async (tx) => {
    if (data.originStep) {
      const deja = await tx.relvoQuestion.findFirst({
        where: { originStep: data.originStep, status: QuestionStatus.open },
      });
      if (deja) return deja;
    }
    const q = await tx.relvoQuestion.create({
      data: {
        scope: data.scope,
        contactId: data.contactId ?? null,
        folderId: data.folderId ?? null,
        subjectId: data.subjectId ?? null,
        text: data.text,
        proposedAnswers: data.proposedAnswers
          ? (data.proposedAnswers as Prisma.InputJsonValue)
          : Prisma.DbNull,
        originStep: data.originStep ?? null,
        originSubjectId: data.originSubjectId ?? null,
      } as Prisma.RelvoQuestionUncheckedCreateInput,
    });
    await logEvent(tx as Tx, {
      entityType: "system",
      entityId: q.id,
      subjectId: q.subjectId,
      eventType: EVENT_TYPES.questionAsked,
      title: `Question de Relvo : ${q.text}`,
      actor: Actor.ai,
      metadata: { scope: q.scope, originStep: q.originStep },
    });
    return q;
  });
}

export const answerQuestionSchema = z.object({
  /** La clé d'une réponse proposée, ou null pour une réponse libre. */
  key: z.string().trim().max(40).optional().nullable(),
  /** La réponse en clair — le libellé de la clé, ou le texte libre. */
  answer: z.string().trim().min(1).max(2_000),
});
export type AnswerQuestionInput = z.input<typeof answerQuestionSchema>;

/** Ce que la réponse a fait sur le compte, en langage client. */
export type QuestionOutcome =
  /**
   * Une instruction, et où elle vaut : `folderName` nomme son dossier ou son activité ;
   * `portee` dit lequel — « partout » quand elle n'a ni l'un ni l'autre (M43.7).
   */
  | {
      kind: "instruction";
      noteId: string;
      folderName: string;
      portee?: "activite" | "partout";
    }
  /** « Lisez deux semaines de plus » : l'application ouvre la lecture suivante sur ce canal. */
  | { kind: "lecture-etendue"; channelId: string; since: Date }
  /** Un domaine proposé par le courrier, créé, et ses sujets rangés. */
  | { kind: "folder-created"; name: string; reclassees: number }
  /** Le relevé de ce que Relvo a ignoré : l'application mène à la liste. */
  | { kind: "ignorees-a-revoir" }
  | { kind: "noted" };

/**
 * RÉPOND à une question : la ferme, et applique sa destination (05 §11.11,
 * §11.12) — par la fonction du domaine que l'écran appellerait. Les étapes de
 * script connues ont leur destination ; toute autre réponse libre devient une
 * instruction du domaine de la portée, sinon de « Général ».
 */
export async function answerQuestion(
  db: TenantDb,
  id: string,
  input: AnswerQuestionInput,
  origine?: Origine,
): Promise<{ question: { id: string }; outcome: QuestionOutcome }> {
  const data = answerQuestionSchema.parse(input);
  const q = assertFound(
    await db.relvoQuestion.findFirst({ where: { id } }),
    "Question",
  );
  if (q.status !== QuestionStatus.open) {
    throw new DomainError(
      "INVALID_STATE",
      "Cette question n'est plus ouverte.",
    );
  }

  const outcome = await appliquerDestination(db, q, data, origine);

  await db.relvoQuestion.update({
    where: { id },
    data: {
      status: QuestionStatus.answered,
      answer: data.answer,
      answeredAt: new Date(),
    },
  });
  await logEvent(db as Tx, {
    entityType: "system",
    entityId: q.id,
    subjectId: q.subjectId,
    eventType: EVENT_TYPES.questionAnswered,
    title: `Réponse à Relvo : ${q.text}`,
    description: data.answer,
    actor: Actor.user,
    metadata: avecOrigine(
      {
        key: data.key ?? null,
        outcome: outcome.kind,
        originStep: q.originStep,
      },
      origine,
    ),
  });
  return { question: { id: q.id }, outcome };
}

async function appliquerDestination(
  db: TenantDb,
  q: {
    id: string;
    accountId: string;
    scope: QuestionScope;
    folderId: string | null;
    subjectId: string | null;
    text: string;
    originStep: string | null;
  },
  data: z.infer<typeof answerQuestionSchema>,
  origine?: Origine,
): Promise<QuestionOutcome> {
  if (canalDeLEtapeDeMigration(q.originStep)) {
    // La migration d'une boîte (M24.9) se fait par le consentement Google, et
    // c'est la bascule qui ferme la question (`migrateChannelToGmail`).
    return { kind: "noted" };
  }
  if (q.originStep?.startsWith(`${ETAPE_RELEVE_IGNOREES}/`)) {
    // Le relevé ne change rien par lui-même : reprendre une conversation se
    // fait dans la liste, d'un geste, et c'est là que la réponse mène.
    return data.key === CLE_VOIR_IGNOREES
      ? { kind: "ignorees-a-revoir" }
      : { kind: "noted" };
  }
  if (q.originStep?.startsWith(`${ETAPES.finDeLecture}/`)) {
    return appliquerFinDeLecture(db, q, data, origine);
  }
  if (q.originStep?.startsWith(`${ETAPE_DOMAINE_PROPOSE}/`)) {
    if (data.key !== "oui") return { kind: "noted" };
    const r = await createFolderFromProposal(
      db,
      { name: nomProposeDe(q.text) },
      origine,
    );
    return { kind: "folder-created", name: r.name, reclassees: r.reclassees };
  }
  if (data.key && data.key !== CLE_AUTRE) {
    // Une réponse fermée hors script : notée, c'est tout — sa destination
    // appartient à celui qui a posé la question (M17).
    return { kind: "noted" };
  }
  return instruireDepuisReponse(
    db,
    q,
    titreInstruction(q.text),
    data.answer,
    origine,
  );
}

/**
 * Une réponse libre devient une INSTRUCTION (05 §11.11), là où elle vaut :
 * l'activité de la portée ou du sujet ; dans l'ancien arbre, le dossier de la
 * portée, celui du sujet, sinon « Général » ; et sans rien de tout cela, nulle
 * part — elle vaut alors partout (M43.7).
 */
async function instruireDepuisReponse(
  db: TenantDb,
  q: { folderId: string | null; subjectId: string | null },
  name: string,
  content: string,
  origine?: Origine,
): Promise<QuestionOutcome> {
  const sujet = q.subjectId
    ? await db.subject.findFirst({
        where: { id: q.subjectId },
        select: { folderId: true, activityId: true },
      })
    : null;
  const dossierId = q.folderId ?? sujet?.folderId ?? null;
  const dossier = dossierId
    ? await db.folder.findFirst({
        where: { id: dossierId },
        select: { id: true, name: true, activityId: true },
      })
    : null;
  // Dans une activité, un dossier ne porte rien : l'instruction est la sienne.
  const activityId = dossier?.activityId ?? sujet?.activityId ?? null;
  if (activityId) {
    const [note, activite] = await Promise.all([
      createNote(db, { activityId, name, content }, origine),
      db.activity.findFirst({
        where: { id: activityId },
        select: { name: true },
      }),
    ]);
    return {
      kind: "instruction",
      noteId: note.id,
      folderName: activite?.name ?? "",
      portee: "activite",
    };
  }
  const ou = dossier ?? (await getDefaultFolder(db));
  const note = await createNote(
    db,
    { ...(ou ? { folderId: ou.id } : {}), name, content },
    origine,
  );
  return {
    kind: "instruction",
    noteId: note.id,
    folderName: ou?.name ?? "",
    ...(ou ? {} : { portee: "partout" as const }),
  };
}

/**
 * La FIN DE LECTURE (05 §11.11) : « Oui, c'est ça » est noté ; « Il en
 * manque » et « Il y en a trop » s'écrivent et deviennent une instruction de
 * Général — ce que Relvo doit ouvrir, ou laisser ; « Lisez deux semaines de
 * plus » demande la lecture suivante sur le même canal, que l'application lance.
 */
async function appliquerFinDeLecture(
  db: TenantDb,
  q: {
    originStep: string | null;
    folderId: string | null;
    subjectId: string | null;
  },
  data: z.infer<typeof answerQuestionSchema>,
  origine?: Origine,
): Promise<QuestionOutcome> {
  if (data.key === "manque") {
    return instruireDepuisReponse(
      db,
      q,
      "Ce qui manquait à la première lecture",
      data.answer,
      origine,
    );
  }
  if (data.key === "trop") {
    return instruireDepuisReponse(
      db,
      q,
      "Ce qui était en trop à la première lecture",
      data.answer,
      origine,
    );
  }
  if (data.key === "deux-semaines") {
    const catchupId = q.originStep!.slice(`${ETAPES.finDeLecture}/`.length);
    const lecture = assertFound(
      await db.channelCatchup.findFirst({
        where: { id: catchupId },
        select: { channelId: true, since: true },
      }),
      "Rattrapage",
    );
    return {
      kind: "lecture-etendue",
      channelId: lecture.channelId,
      since: new Date(lecture.since.getTime() - FENETRE_SUIVANTE_MS),
    };
  }
  return { kind: "noted" };
}

/** La lecture suivante remonte d'autant que la première : deux semaines de plus. */
const FENETRE_SUIVANTE_MS = 14 * 86_400_000;

/** Le nom proposé, tel que la question le cite entre guillemets. */
export function nomProposeDe(question: string): string {
  const m = question.match(/«\s*([^»]+?)\s*»/);
  return (m?.[1] ?? question).trim();
}

/** Le titre d'une instruction née d'une question : la question, sans son point d'interrogation ni son exemple. */
export function titreInstruction(question: string): string {
  const t = question
    .split(/\s+Par exemple/i)[0]!
    .replace(/\s*\?+\s*$/, "")
    .trim();
  return (
    (t.length > 110 ? `${t.slice(0, 110).trimEnd()}…` : t) || "Instruction"
  );
}

/** ÉCARTE une question : jamais reposée. */
export async function dismissQuestion(
  db: TenantDb,
  id: string,
  origine?: Origine,
) {
  const q = assertFound(
    await db.relvoQuestion.findFirst({ where: { id } }),
    "Question",
  );
  if (q.status !== QuestionStatus.open) return q;
  const maj = await db.relvoQuestion.update({
    where: { id },
    data: { status: QuestionStatus.dismissed, answeredAt: new Date() },
  });
  await logEvent(db as Tx, {
    entityType: "system",
    entityId: q.id,
    subjectId: q.subjectId,
    eventType: EVENT_TYPES.questionDismissed,
    title: `Question écartée : ${q.text}`,
    actor: Actor.user,
    metadata: avecOrigine({ originStep: q.originStep }, origine),
  });
  return maj;
}

export type OpenQuestion = {
  id: string;
  scope: QuestionScope;
  text: string;
  proposedAnswers: ProposedAnswer[];
  originStep: string | null;
  /** La boîte à passer au relais Gmail (M24.9) : la réponse rouvre le consentement sur ce canal. */
  migreBoite: string | null;
  /** La fiche concernée, pour la nommer dans l'échange. */
  about: { kind: "subject" | "contact" | "folder"; label: string } | null;
  askedAt: string;
};

/**
 * Les questions ouvertes, dans l'ordre où l'on y répond : la migration d'une boîte
 * d'abord (M24.9), puis les étapes du
 * script dans l'ordre du script — les domaines typiques naissent après le
 * métier mais se posent avant la règle et la boîte —, puis les autres, les
 * plus anciennes d'abord.
 */
export async function listOpenQuestions(
  db: TenantDb,
  opts: { limit?: number } = {},
): Promise<OpenQuestion[]> {
  const rows = await db.relvoQuestion.findMany({
    where: { status: QuestionStatus.open },
    orderBy: { askedAt: "asc" },
    include: {
      subject: { select: { title: true } },
      contact: { select: { firstName: true, lastName: true } },
      folder: { select: { name: true } },
    },
  });
  // La migration d'une boîte (M24.9) passe devant tout : elle a été poussée
  // au dirigeant, c'est pour elle qu'il ouvre l'échange.
  const rang = (step: string | null) =>
    canalDeLEtapeDeMigration(step) ? -1 : 0;
  rows.sort(
    (a, b) =>
      rang(a.originStep) - rang(b.originStep) ||
      a.askedAt.getTime() - b.askedAt.getTime(),
  );
  return rows.slice(0, opts.limit ?? 5).map((r) => ({
    id: r.id,
    scope: r.scope,
    text: r.text,
    proposedAnswers: readProposedAnswers(r.proposedAnswers),
    originStep: r.originStep,
    migreBoite: canalDeLEtapeDeMigration(r.originStep),
    about: r.subject
      ? { kind: "subject", label: r.subject.title }
      : r.contact
        ? {
            kind: "contact",
            label: r.contact.firstName
              ? `${r.contact.firstName} ${r.contact.lastName}`
              : r.contact.lastName,
          }
        : r.folder
          ? { kind: "folder", label: r.folder.name }
          : null,
    askedAt: r.askedAt.toISOString(),
  }));
}

export function countOpenQuestions(db: TenantDb): Promise<number> {
  return db.relvoQuestion.count({ where: { status: QuestionStatus.open } });
}

// ─────────────────────────────────────────────────────────────
// Les étapes — ce qui a fait naître une question, hors d'un sujet
// ─────────────────────────────────────────────────────────────

export const CLE_AUTRE = "autre";

/**
 * La MIGRATION d'une boîte de l'agrégateur vers le relais Gmail (M24.9,
 * `migration-gmail.ts`) : une question par canal, hors script, dont l'étape
 * porte l'identifiant du canal ; sa clé ouvre le consentement Google — sur ce
 * canal, pas sur un nouveau.
 */
export const ETAPE_MIGRATION_GMAIL = "migration-gmail";
export const CLE_MIGRER_BOITE = "gmail";

export function etapeDeMigration(channelId: string): string {
  return `${ETAPE_MIGRATION_GMAIL}/${channelId}`;
}

/** Le canal que vise une étape de migration ; null pour toute autre étape. */
export function canalDeLEtapeDeMigration(step: string | null): string | null {
  const prefixe = `${ETAPE_MIGRATION_GMAIL}/`;
  return step?.startsWith(prefixe) ? step.slice(prefixe.length) : null;
}

/**
 * Préfixe : le RELEVÉ hebdomadaire de ce que Relvo a ignoré (M25.11) — l'étape
 * porte le jour où il est posé. Toutes ses semaines vivent dans un seul échange.
 */
export const ETAPE_RELEVE_IGNOREES = "releve-ignorees";
/** « Voir la liste » : la réponse qui mène aux conversations ignorées. */
export const CLE_VOIR_IGNOREES = "voir";

export const ETAPES = {
  /**
   * LA PRISE EN MAIN ÉTAIT UN SCRIPT (M13.2) ; ce sont des parcours (M46.4,
   * M46.5) : « Créer une activité » demande le métier et propose les dossiers,
   * « Relier une boîte e-mail » confie la boîte. Ces cinq étapes NE SE POSENT
   * PLUS ; elles nomment ce que des comptes ont répondu avant, et que leur
   * historique montre encore.
   */
  secteurs: "prise-en-main/secteurs",
  domainesTypiques: "prise-en-main/domaines-typiques",
  premiereInstruction: "prise-en-main/premiere-instruction",
  premiereBoite: "prise-en-main/premiere-boite",
  autreBoite: "prise-en-main/autre-boite",
  /** Préfixe : l'étape porte l'identifiant du rattrapage — une par lecture. */
  finDeLecture: "prise-en-main/fin-de-lecture",
} as const;

/**
 * Les DOMAINES PROPOSÉS PAR LE COURRIER (M17.10) : une question par
 * proposition que plusieurs sujets partagent — posée par la lecture après
 * chaque salve, et à l'ouverture de l'échange pour celles du fil de l'eau.
 * Idempotente : une proposition ouverte, répondue ou écartée ne revient pas.
 * Rend le nombre de questions posées.
 */
export async function ensureFolderProposalQuestions(
  db: TenantDb,
): Promise<number> {
  const propositions = await listFolderProposals(db);
  let n = 0;
  for (const p of propositions) {
    const step = `${ETAPE_DOMAINE_PROPOSE}/${p.slug}`;
    const deja = await db.relvoQuestion.findFirst({
      where: { originStep: step },
      select: { id: true },
    });
    if (deja) continue;
    await askQuestion(db, {
      scope: QuestionScope.account,
      text: `Plusieurs sujets parlent de « ${p.name} » (${p.count}). J'en fais un dossier et je les y range ?`,
      proposedAnswers: [
        { key: "oui", label: "Oui, créez-le" },
        {
          key: "non",
          label: "Non, pas celui-là",
          hint: "Je ne le proposerai plus",
        },
      ],
      originStep: step,
    });
    n++;
  }
  return n;
}

/** Le pluriel d'un compteur de la fin de lecture, en langage client. */
function compte(n: number, un: string, plusieurs: string): string {
  return `${n} ${n > 1 ? plusieurs : un}`;
}

/**
 * La FIN DE LECTURE du courrier (05 §11.11) : quand une ligne de rattrapage se
 * clôt avec au moins un sujet ouvert, Relvo le dit et demande si ça
 * ressemble à l'activité du dirigeant — c'est cette question qui porte le
 * badge et la notification (invariant 36). Une par lecture ; rien pour une
 * lecture vide. Rend la question, ou null.
 */
export async function poserFinDeLecture(
  db: TenantDb,
  lecture: {
    id: string;
    subjectsOpened: number;
    conversationsIgnored: number;
  },
) {
  if (lecture.subjectsOpened < 1) return null;
  const compteurs = [
    compte(lecture.subjectsOpened, "sujet ouvert", "sujets ouverts"),
    ...(lecture.conversationsIgnored > 0
      ? [
          compte(
            lecture.conversationsIgnored,
            "message mis de côté",
            "messages mis de côté",
          ),
        ]
      : []),
  ].join(", ");
  return askQuestion(db, {
    scope: QuestionScope.account,
    text: `J'ai fini de lire votre courrier : ${compteurs}. Est-ce que ça ressemble à votre activité ?`,
    proposedAnswers: [
      { key: "oui", label: "Oui, c'est ça" },
      {
        key: "manque",
        label: "Il en manque",
        hint: "Dites-moi ce que j'aurais dû ouvrir",
        libre: true,
      },
      {
        key: "trop",
        label: "Il y en a trop",
        hint: "Dites-moi ce que je dois laisser",
        libre: true,
      },
      {
        key: "deux-semaines",
        label: "Lisez deux semaines de plus",
        hint: "Le courrier des jours quatorze à vingt-huit",
      },
    ],
    originStep: `${ETAPES.finDeLecture}/${lecture.id}`,
  });
}
