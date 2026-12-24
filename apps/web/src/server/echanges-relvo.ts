import {
  ETAPES,
  echangesTerminesDeRelvo,
  listOpenQuestions,
  regrouperEchangesRelvo,
  type EchangeRelvo,
  type EchangeRelvoTermine,
  type OpenQuestion,
  type QuestionPourEchange,
  type TenantDb,
} from "@relvo/db";
import {
  carteDepuisRattrapage,
  type CarteVivanteData,
} from "@/lib/carte-vivante";
import { boiteEnMiseEnRoute, carteEnAttente } from "@/server/lecture-en-cours";
import { urlEchangeRelvo } from "@/lib/echanges-regles";
import { avancementDeLecture, type LigneDeDemande } from "@/lib/relvo-portail";

// LES ÉCHANGES DE RELVO, assemblés pour l'application (05 §11.12) : la règle
// de regroupement vit dans le domaine (`regrouperEchangesRelvo`), ici on lui
// apporte la matière — les questions ouvertes et celles répondues depuis peu,
// les lectures vivantes avec leur carte, les boîtes en mise en route, les
// adresses des boîtes à migrer — et on rend ce que les écrans montrent : la
// tête de l'échange vide, la page d'un échange, l'historique.

/**
 * LES LECTURES QUI SE MONTRENT : celles qui tournent, et celles — finies —
 * dont l'annonce n'a pas encore été vue. Une lecture finie ne reste pas à
 * l'écran d'elle-même : ce qui la tient, c'est son annonce, et la voir
 * l'éteint. On la retrouve ensuite dans l'historique.
 */
function lecturesAnnoncees(
  questions: { status: string; originStep: string | null }[],
) {
  const prefixe = `${ETAPES.finDeLecture}/`;
  return questions.flatMap((q) =>
    q.status === "open" && q.originStep?.startsWith(prefixe)
      ? [q.originStep.slice(prefixe.length)]
      : [],
  );
}
/** Les questions passées d'un échange se montrent sur ce délai. */
const PASSEES_MS = 30 * 24 * 60 * 60 * 1000;
/** Une boîte reliée sans lecture encore : l'échange existe déjà, en attente. */
export const CLE_LECTURE_EN_ATTENTE = "lecture:attente";

export type QuestionPassee = {
  id: string;
  text: string;
  answer: string | null;
  /** Écartée d'un geste, sans réponse. */
  ecartee: boolean;
  answeredAt: string | null;
};

export type EchangesDeRelvo = {
  echanges: EchangeRelvo[];
  /** Les questions ouvertes, projetées pour le formulaire, par identifiant. */
  ouvertes: Map<string, OpenQuestion>;
  passees: Map<string, QuestionPassee>;
  /** La carte vivante d'une lecture, par identifiant de lecture. */
  cartes: Map<string, CarteVivanteData>;
};

export async function echangesDeRelvo(
  db: TenantDb,
  opts: { now?: Date; connected?: boolean } = {},
): Promise<EchangesDeRelvo> {
  const now = opts.now ?? new Date();
  const [questions, ouvertes] = await Promise.all([
    db.relvoQuestion.findMany({
      where: {
        OR: [
          { status: "open" },
          { answeredAt: { gte: new Date(now.getTime() - PASSEES_MS) } },
          {
            status: "dismissed",
            updatedAt: { gte: new Date(now.getTime() - PASSEES_MS) },
          },
        ],
      },
      include: { subject: { select: { title: true } } },
      orderBy: { askedAt: "asc" },
    }),
    listOpenQuestions(db, { limit: 200 }),
  ]);
  const lectures = await db.channelCatchup.findMany({
    where: {
      OR: [
        { status: { in: ["pending", "running"] } },
        { id: { in: lecturesAnnoncees(questions) } },
      ],
    },
    orderBy: { requestedAt: "desc" },
    include: { channel: { select: { name: true } } },
  });

  const boites = await adressesDesBoites(db, questions);
  const pourEchange = questions.map(pourLeRegroupement);

  const echanges = regrouperEchangesRelvo({
    questions: pourEchange,
    lectures: lectures.map((l) => ({
      id: l.id,
      channelName: l.channel.name,
      status: l.status,
      messagesImported: l.messagesImported,
      subjectsOpened: l.subjectsOpened,
      requestedAt: l.requestedAt,
    })),
    boites,
  });

  const cartes = new Map<string, CarteVivanteData>();
  for (const l of lectures) {
    cartes.set(l.id, carteDepuisRattrapage(l, l.channel.name));
  }

  // Une boîte connectée à l'instant, sans encore sa lecture — le webhook de
  // connexion ou la première tranche n'est pas passé — : l'échange de lecture
  // existe déjà, « ça commence », et sa page se rafraîchit jusqu'à la lecture.
  if (!lectures.some((l) => l.status === "pending" || l.status === "running")) {
    const boitesEmail = await db.channel.findMany({
      where: { type: "email", config: { externalAccountId: { not: null } } },
      include: {
        config: {
          select: {
            externalAccountId: true,
            updatedAt: true,
            connectionData: true,
          },
        },
        catchups: { select: { id: true }, take: 1 },
      },
    });
    const enRoute = boitesEmail.find((b) => boiteEnMiseEnRoute(b));
    const carte = enRoute
      ? carteEnAttente(enRoute.name)
      : opts.connected && boitesEmail.length === 0
        ? carteEnAttente(null)
        : null;
    if (carte) {
      cartes.set(CLE_LECTURE_EN_ATTENTE, carte);
      // À sa place dans l'ordre : après la migration et la prise en main.
      const apres = echanges.findIndex(
        (e) => e.nature !== "migration" && e.nature !== "prise-en-main",
      );
      echanges.splice(apres === -1 ? echanges.length : apres, 0, {
        cle: CLE_LECTURE_EN_ATTENTE,
        nature: "lecture",
        titre: enRoute
          ? `Lecture de ${enRoute.name}`
          : "Lecture de votre boîte",
        sousTitre: "Ça commence",
        ouvertes: [],
        passees: [],
        lectureId: CLE_LECTURE_EN_ATTENTE,
        channelId: enRoute?.id ?? null,
        subjectId: null,
        enCours: true,
        depuis: now.toISOString(),
      });
    }
  }

  return {
    echanges,
    ouvertes: new Map(ouvertes.map((q) => [q.id, q])),
    passees: questionsPassees(questions),
    cartes,
  };
}

type QuestionLue = {
  id: string;
  text: string;
  status: QuestionPourEchange["status"];
  answer: string | null;
  originStep: string | null;
  subjectId: string | null;
  originSubjectId: string | null;
  askedAt: Date;
  answeredAt: Date | null;
  updatedAt: Date;
  subject: { title: string } | null;
};

function pourLeRegroupement(q: QuestionLue): QuestionPourEchange {
  return {
    id: q.id,
    text: q.text,
    status: q.status,
    answer: q.answer,
    originStep: q.originStep,
    subjectId: q.subjectId,
    originSubjectId: q.originSubjectId,
    subjectTitle: q.subject?.title ?? null,
    askedAt: q.askedAt,
    answeredAt: q.answeredAt,
  };
}

function questionsPassees(questions: QuestionLue[]) {
  const passees = new Map<string, QuestionPassee>();
  for (const q of questions) {
    if (q.status === "open") continue;
    passees.set(q.id, {
      id: q.id,
      text: q.text,
      answer: q.answer,
      ecartee: q.status === "dismissed",
      answeredAt: (q.answeredAt ?? q.updatedAt).toISOString(),
    });
  }
  return passees;
}

/** Les boîtes à migrer : leur adresse nomme l'échange. */
async function adressesDesBoites(
  db: TenantDb,
  questions: { originStep: string | null }[],
): Promise<Record<string, string>> {
  const canaux = questions
    .map((q) => q.originStep)
    .filter((s): s is string => Boolean(s?.startsWith("migration-gmail/")))
    .map((s) => s.slice("migration-gmail/".length));
  const boites: Record<string, string> = {};
  if (canaux.length > 0) {
    const rows = await db.channel.findMany({
      where: { id: { in: canaux } },
      select: { id: true, identifier: true, name: true },
    });
    for (const r of rows) boites[r.id] = r.identifier || r.name;
  }
  return boites;
}

/** L'historique relit ce nombre de questions, les plus récentes : au-delà, un échange de Relvo n'y remonte plus. */
const QUESTIONS_DE_L_HISTORIQUE = 1000;
const LECTURES_DE_L_HISTORIQUE = 100;

export type HistoriqueDeRelvo = {
  /** Les échanges de Relvo terminés, les plus récents d'abord. */
  termines: EchangeRelvoTermine[];
  passees: Map<string, QuestionPassee>;
};

/**
 * LES ÉCHANGES DE RELVO TERMINÉS (M43.4) : ce qui ne l'attend plus rejoint
 * l'historique, avec ce qui en est sorti. Rien n'est gardé pour cela — les
 * questions et les lectures sont l'état, le domaine les regroupe
 * (`echangesTerminesDeRelvo`).
 */
export async function historiqueDeRelvo(
  db: TenantDb,
): Promise<HistoriqueDeRelvo> {
  const [questions, lectures] = await Promise.all([
    db.relvoQuestion.findMany({
      include: { subject: { select: { title: true } } },
      orderBy: { askedAt: "desc" },
      take: QUESTIONS_DE_L_HISTORIQUE,
    }),
    db.channelCatchup.findMany({
      orderBy: { requestedAt: "desc" },
      take: LECTURES_DE_L_HISTORIQUE,
      include: { channel: { select: { name: true } } },
    }),
  ]);
  const termines = echangesTerminesDeRelvo({
    questions: questions.map(pourLeRegroupement),
    lectures: lectures.map((l) => ({
      id: l.id,
      channelName: l.channel.name,
      status: l.status,
      messagesImported: l.messagesImported,
      subjectsOpened: l.subjectsOpened,
      conversationsIgnored: l.conversationsIgnored,
      requestedAt: l.requestedAt,
      finishedAt: l.finishedAt,
    })),
    boites: await adressesDesBoites(db, questions),
  });
  return { termines, passees: questionsPassees(questions) };
}

/**
 * « Relvo vous demande » (M43.1) : une ligne par échange de Relvo, telle que le
 * portail la montre — une lecture qui tourne y dit où elle en est.
 */
export function demandesDuPortail(
  tout: EchangesDeRelvo,
  from = "/relvo",
): LigneDeDemande[] {
  return tout.echanges.map((e) => {
    const carte = e.lectureId ? tout.cartes.get(e.lectureId) : undefined;
    const avancement = e.enCours && carte ? avancementDeLecture(carte) : null;
    return {
      cle: e.cle,
      href: urlEchangeRelvo(e.cle, from),
      titre: e.titre,
      sousTitre: avancement?.sousTitre ?? e.sousTitre,
      enCours: e.enCours,
      part: avancement?.part ?? null,
      attend: e.ouvertes.length > 0,
    };
  });
}
