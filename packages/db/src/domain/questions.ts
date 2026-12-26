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
  etapeDeProposition,
  getDefaultFolder,
  listFolderProposals,
  propositionDeLEtape,
} from "./folders";
import { analyseDitQuelqueChose } from "./analyse-forme";
import { slugify } from "./helpers";
import { iconeDuNom } from "./icone-de-dossier";
import { createNote } from "./knowledge";
import { bilanDeLecture } from "./lecture-finie";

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
  if (canalARelier(q.originStep)) {
    // La migration d'une boîte (M24.9) se fait par le consentement Google, le
    // passage de WhatsApp (M51.15) par un code saisi dans WhatsApp : c'est la
    // bascule qui ferme la question (`migrateChannelToGmail`,
    // `passerWhatsAppAuServeur`).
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
    // La fin d'une lecture est une ANNONCE (M46.6) : elle ne demande rien.
    return { kind: "noted" };
  }
  if (q.originStep?.startsWith(`${ETAPE_DOMAINE_PROPOSE}/`)) {
    if (data.key !== "oui") return { kind: "noted" };
    // Dans l'activité que la question nomme ; une question de l'ancien arbre
    // n'en nomme pas, et le dossier va où sont ses sujets.
    const r = await createFolderFromProposal(
      db,
      {
        name: nomProposeDe(q.text),
        activityId: propositionDeLEtape(q.originStep)?.activityId ?? null,
      },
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

/**
 * ÉCARTE une question : jamais reposée. Une boîte à relier à nouveau ne
 * s'écarte pas (M45.10) : sa question attend que la boîte soit reliée — on la
 * remet à plus tard, c'est le retour de Google qui la ferme.
 */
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
  if (canalARelier(q.originStep)) {
    throw new DomainError(
      "INVALID_STATE",
      "Cette question attend que la messagerie soit reliée : elle ne s'écarte pas.",
    );
  }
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
  /** La boîte à passer au relais Gmail (M24.9) : la réponse ouvre le parcours sur ce canal. */
  migreBoite: string | null;
  /** Le WhatsApp à passer au serveur de l'organisation (M51.15) : la réponse ouvre le parcours sur ce canal. */
  passeWhatsApp: string | null;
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
  const rang = (step: string | null) => (canalARelier(step) ? -1 : 0);
  rows.sort(
    (a, b) =>
      rang(a.originStep) - rang(b.originStep) ||
      a.askedAt.getTime() - b.askedAt.getTime(),
  );
  return rows.slice(0, opts.limit ?? 5).map((r) => ({
    id: r.id,
    scope: r.scope,
    text: r.text,
    proposedAnswers: canalDeLEtapeDeMigration(r.originStep)
      ? REPONSES_DE_MIGRATION
      : canalDeLEtapeDePassage(r.originStep)
        ? REPONSES_DE_PASSAGE
        : readProposedAnswers(r.proposedAnswers),
    originStep: r.originStep,
    migreBoite: canalDeLEtapeDeMigration(r.originStep),
    passeWhatsApp: canalDeLEtapeDePassage(r.originStep),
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
 * porte l'identifiant du canal ; sa clé ouvre le parcours « Relier une boîte
 * e-mail » sur CE canal (M45.10) — il montre ce que Google demandera avant
 * d'y partir, et c'est le retour de Google qui la ferme.
 */
export const ETAPE_MIGRATION_GMAIL = "migration-gmail";
export const CLE_MIGRER_BOITE = "gmail";

/**
 * Ce que la question de migration propose. Lu ICI, jamais de ce que la question
 * a gardé : une question posée avant que la réponse n'ouvre le parcours dit la
 * même chose que les autres.
 */
export const REPONSES_DE_MIGRATION: ProposedAnswer[] = [
  {
    key: CLE_MIGRER_BOITE,
    label: "Relier avec Google maintenant",
    hint: "Je vous montre d’abord ce que Google va demander",
  },
];

export function etapeDeMigration(channelId: string): string {
  return `${ETAPE_MIGRATION_GMAIL}/${channelId}`;
}

/** Le canal que vise une étape de migration ; null pour toute autre étape. */
export function canalDeLEtapeDeMigration(step: string | null): string | null {
  const prefixe = `${ETAPE_MIGRATION_GMAIL}/`;
  return step?.startsWith(prefixe) ? step.slice(prefixe.length) : null;
}

/**
 * LE PASSAGE de WhatsApp de l'agrégateur au serveur de l'organisation (M51.15,
 * `passage-whatsapp.ts`) : une question par canal, dont l'étape porte
 * l'identifiant du canal ; sa clé ouvre le parcours « Relier WhatsApp » sur CE
 * canal, et c'est la bascule qui la ferme.
 */
export const ETAPE_PASSAGE_WHATSAPP = "passage-whatsapp";
export const CLE_PASSER_WHATSAPP = "whatsapp";

/** Ce que la question de passage propose — lu ici, comme pour une boîte. */
export const REPONSES_DE_PASSAGE: ProposedAnswer[] = [
  {
    key: CLE_PASSER_WHATSAPP,
    label: "Relier WhatsApp à nouveau",
    hint: "Je vous montre d’abord ce qui va se passer",
  },
];

export function etapeDePassage(channelId: string): string {
  return `${ETAPE_PASSAGE_WHATSAPP}/${channelId}`;
}

/** Le canal que vise une étape de passage ; null pour toute autre étape. */
export function canalDeLEtapeDePassage(step: string | null): string | null {
  const prefixe = `${ETAPE_PASSAGE_WHATSAPP}/`;
  return step?.startsWith(prefixe) ? step.slice(prefixe.length) : null;
}

/**
 * Les étapes des questions qui visent CE canal : il s'en va, elles n'ont plus
 * rien à attendre — et le dirigeant ne saurait ni y répondre ni les écarter.
 */
export function etapesQuiAttendentLeCanal(channelId: string): string[] {
  return [etapeDeMigration(channelId), etapeDePassage(channelId)];
}

/**
 * Le canal qu'une question demande de RELIER À NOUVEAU — une boîte, ou
 * WhatsApp. Une telle question ne se répond ni ne s'écarte : seule la liaison
 * la ferme.
 */
export function canalARelier(step: string | null): string | null {
  return canalDeLEtapeDeMigration(step) ?? canalDeLEtapeDePassage(step);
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
  /** Préfixe : l'ANNONCE de la fin d'une lecture (M46.6) — l'étape porte l'identifiant du rattrapage, une par lecture. */
  finDeLecture: "prise-en-main/fin-de-lecture",
} as const;

/**
 * Les DOSSIERS PROPOSÉS PAR LE COURRIER (M17.10) : une question par
 * proposition que plusieurs sujets d'une même activité partagent — elle nomme
 * l'activité dès qu'il y en a plusieurs —, posée par la lecture après
 * chaque salve, et à l'ouverture de l'échange pour celles du fil de l'eau.
 * Idempotente : une proposition ouverte, répondue ou écartée ne revient pas.
 * Rend le nombre de questions posées.
 */
export async function ensureFolderProposalQuestions(
  db: TenantDb,
): Promise<number> {
  const propositions = await listFolderProposals(db);
  // L'activité ne se nomme que s'il y en a plusieurs : avec une seule, le
  // dirigeant sait où va le dossier.
  const plusieurs =
    propositions.some((p) => p.activityId) && (await db.activity.count()) > 1;
  let n = 0;
  for (const p of propositions) {
    const step = etapeDeProposition(p);
    const deja = await db.relvoQuestion.findFirst({
      where: { originStep: step },
      select: { id: true },
    });
    if (deja) continue;
    const ou = plusieurs && p.activite ? `, dans ${p.activite}` : "";
    await askQuestion(db, {
      scope: QuestionScope.account,
      text: `Plusieurs sujets parlent de « ${p.name} » (${p.count})${ou}. J'en fais un dossier et je les y range ?`,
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

/** Un dossier qu'une lecture suggère, tel que l'écran le montre. */
export type DossierSuggere = {
  name: string;
  slug: string;
  /** Les sujets qui y entreraient. */
  count: number;
  activityId: string;
  /** L'activité où il naîtrait : son nom, sa couleur. */
  activite: string;
  couleur: string;
  /** L'icône que son nom appelle (`iconeDuNom`), ou rien. */
  icone: string | null;
};

/** Ce qu'une lecture suggère au plus : au-delà, ce n'est plus une suggestion, c'est une liste. */
export const DOSSIERS_SUGGERES_MAX = 6;

/**
 * LES DOSSIERS QU'UNE LECTURE SUGGÈRE (M46.5) : quand aucun dossier de
 * l'activité ne convenait à un sujet, la lecture a noté celui qu'il lui
 * faudrait (`proposedFolder`). À la fin de la première lecture d'une boîte,
 * Relvo les propose pour COMPLÉTER ceux que le dirigeant a posés — un seul
 * sujet suffit ici : il vient de créer son activité, et c'est le moment de
 * l'ajuster. Les plus portés d'abord ; ce qui a déjà été tranché ne revient
 * pas. Rien pour un compte qui attend son passage : il n'a pas d'activité.
 */
export async function dossiersSuggeres(
  db: TenantDb,
  lecture: { requestedAt: Date },
): Promise<DossierSuggere[]> {
  const propositions = (
    await listFolderProposals(db, { min: 1, depuis: lecture.requestedAt })
  ).filter((p) => p.activityId);
  if (propositions.length === 0) return [];
  const activites = await db.activity.findMany({
    where: { id: { in: propositions.map((p) => p.activityId!) } },
    select: { id: true, name: true, color: true },
  });
  return propositions.slice(0, DOSSIERS_SUGGERES_MAX).flatMap((p) => {
    const a = activites.find((x) => x.id === p.activityId);
    return a
      ? [
          {
            name: p.name,
            slug: p.slug,
            count: p.count,
            activityId: a.id,
            activite: a.name,
            couleur: a.color,
            icone: iconeDuNom(p.name),
          },
        ]
      : [];
  });
}

/**
 * LE DIRIGEANT PREND UN DOSSIER SUGGÉRÉ : il naît dans son activité, et les
 * sujets qui le proposaient y entrent. Si Relvo en avait fait une QUESTION —
 * plusieurs sujets la portaient —, c'est y répondre « oui » : elle se ferme,
 * elle ne reste pas à attendre une réponse déjà donnée.
 */
export async function prendreLeDossierSuggere(
  db: TenantDb,
  input: { name: string; activityId: string },
  origine?: Origine,
): Promise<{ name: string; reclassees: number }> {
  const slug = slugify(input.name.trim());
  if (!slug) throw new DomainError("VALIDATION", "Nom de dossier invalide.");
  const question = await db.relvoQuestion.findFirst({
    where: {
      originStep: etapeDeProposition({ slug, activityId: input.activityId }),
      status: QuestionStatus.open,
    },
    select: { id: true },
  });
  if (question) {
    const { outcome } = await answerQuestion(
      db,
      question.id,
      { key: "oui", answer: "Oui, créez-le" },
      origine,
    );
    if (outcome.kind === "folder-created") {
      return { name: outcome.name, reclassees: outcome.reclassees };
    }
  }
  const r = await createFolderFromProposal(db, input, origine);
  return { name: r.name, reclassees: r.reclassees };
}

/**
 * Ce que l'annonce d'une lecture finie dit, et que la notification porte : ce
 * qu'il y a à faire d'abord ; sinon ce qu'elle a ouvert ; sinon qu'elle a de
 * quoi proposer.
 */
export function texteDeLAnnonce(l: {
  nom: string;
  taches: number;
  sujets?: number;
}): string {
  if (l.taches > 1) {
    return `C'est lu : ${l.taches} tâches vous attendent sur ${l.nom}.`;
  }
  if (l.taches === 1) return `C'est lu : une tâche vous attend sur ${l.nom}.`;
  const sujets = l.sujets ?? 0;
  if (sujets > 1) return `C'est lu : ${sujets} sujets ouverts sur ${l.nom}.`;
  if (sujets === 1) return `C'est lu : un sujet ouvert sur ${l.nom}.`;
  return `C'est lu : j'ai des propositions pour ${l.nom}.`;
}

/**
 * LA FIN D'UNE LECTURE S'ANNONCE (M46.6, 05 §11.11) : quand une lecture se
 * clôt et qu'elle a DE QUOI MONTRER — des tâches relevées, des sujets
 * ouverts, des dossiers à proposer —, Relvo le dit : c'est cette annonce qui
 * porte le badge et la notification (invariant 36), et c'est elle qui tient la
 * lecture finie à l'écran — vue, la lecture n'y est plus. Elle ne demande
 * rien : l'ouvrir la clôt (`voirLAnnonceDeLecture`). Une par lecture, jamais
 * reposée ; RIEN pour une lecture qui n'a rien donné — on ne dérange pas pour
 * dire qu'il n'y a rien. Rend l'annonce, ou null.
 */
export async function poserFinDeLecture(db: TenantDb, lectureId: string) {
  const originStep = `${ETAPES.finDeLecture}/${lectureId}`;
  const deja = await db.relvoQuestion.findFirst({ where: { originStep } });
  if (deja) return deja.status === QuestionStatus.open ? deja : null;
  const bilan = await bilanDeLecture(db, lectureId);
  if (!bilan) return null;
  if (bilan.taches < 1 && bilan.subjectsOpened < 1) {
    const lecture = await db.channelCatchup.findFirst({
      where: { id: lectureId },
      select: { requestedAt: true, analyse: true },
    });
    const propose =
      !!lecture &&
      (analyseDitQuelqueChose(lecture.analyse) ||
        (await dossiersSuggeres(db, lecture)).length > 0);
    if (!propose) return null;
  }
  return askQuestion(db, {
    scope: QuestionScope.account,
    text: texteDeLAnnonce({
      nom: bilan.nom,
      taches: bilan.taches,
      sujets: bilan.subjectsOpened,
    }),
    originStep,
  });
}

/**
 * L'ANNONCE EST VUE : le dirigeant a ouvert la fin de sa lecture, plus rien ne
 * l'y rappelle. Sans réponse — il n'y avait pas de question. Rend le nombre
 * d'annonces closes (zéro quand elle l'était déjà).
 */
export async function voirLAnnonceDeLecture(
  db: TenantDb,
  lectureId: string,
  origine?: Origine,
): Promise<number> {
  const ouvertes = await db.relvoQuestion.findMany({
    where: {
      originStep: `${ETAPES.finDeLecture}/${lectureId}`,
      status: QuestionStatus.open,
    },
  });
  for (const q of ouvertes) {
    await db.relvoQuestion.update({
      where: { id: q.id },
      data: { status: QuestionStatus.answered, answeredAt: new Date() },
    });
    await logEvent(db as Tx, {
      entityType: "system",
      entityId: q.id,
      eventType: EVENT_TYPES.questionAnswered,
      title: `Annonce vue : ${q.text}`,
      actor: Actor.user,
      metadata: avecOrigine(
        { key: "vue", outcome: "noted", originStep: q.originStep },
        origine,
      ),
    });
  }
  return ouvertes.length;
}
