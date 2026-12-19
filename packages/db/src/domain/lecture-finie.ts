import type { Prisma } from "../generated/prisma/client";
import { Actor, CatchupStatus, TaskStatus } from "../generated/prisma/enums";
import type { TenantDb } from "../tenant";
import { CATCHUP_RESUMABLE_REASONS, requestChannelCatchup } from "./catchup";
import { boiteCourte } from "./channels";
import { assertFound, DomainError } from "./errors";
import { RETENTION_SANS_SUJET_JOURS } from "./nettoyage";

// LA FIN D'UNE LECTURE (M46.6, 05 §11.11) : ce que Relvo ANNONCE quand il a
// fini de lire une boîte — ce qu'il y a à faire, ou rien. Le bilan se LIT, il
// ne se garde pas : les chiffres sont ceux de la lecture, les tâches sont
// celles que Relvo a relevées dans cette boîte et qui restent à faire.

const JOUR_MS = 86_400_000;
/** Ce qu'une lecture couvre, et ce que « deux semaines de plus » ajoute. */
const FENETRE_MS = 14 * JOUR_MS;
/** Les tâches montrées sous l'annonce : « À faire en premier ». */
export const PREMIERES_TACHES = 3;

/**
 * Une lecture est FINIE quand plus rien ne la reprendra : le courrier de sa
 * fenêtre est lu, ou elle s'est arrêtée sans retour. Arrêtée au garde-fou, la
 * nuit la reprend — elle n'a pas fini ; en échec, elle est interrompue.
 */
export function lectureEstFinie(l: {
  status: CatchupStatus;
  stopReason: string | null;
}): boolean {
  if (l.status === CatchupStatus.done) return true;
  return (
    l.status === CatchupStatus.capped &&
    !(CATCHUP_RESUMABLE_REASONS as readonly string[]).includes(
      l.stopReason ?? "",
    )
  );
}

/**
 * Les tâches qu'une lecture a RELEVÉES et qui restent à faire : celles de
 * Relvo, nées d'un message de cette boîte depuis que la lecture a été demandée.
 */
export function tachesRelevees(l: {
  channelId: string;
  requestedAt: Date;
}): Prisma.TaskWhereInput {
  return {
    status: TaskStatus.open,
    sourceActor: Actor.ai,
    createdAt: { gte: l.requestedAt },
    message: { channelId: l.channelId },
  };
}

/** Le nombre de semaines qu'une lecture a couvertes. */
export function semainesLues(l: { since: Date; requestedAt: Date }): number {
  return Math.max(
    1,
    Math.round((l.requestedAt.getTime() - l.since.getTime()) / (7 * JOUR_MS)),
  );
}

/**
 * « Lire deux semaines de plus » ne s'offre que s'il reste du courrier à aller
 * chercher : un message plus vieux que la borne du nettoyage ne s'importe plus
 * (04 §11), et il en faut au moins une semaine devant la fenêtre déjà lue.
 */
export function resteDuCourrierAvant(since: Date, now: Date): boolean {
  return (
    since.getTime() - 7 * JOUR_MS >=
    now.getTime() - RETENTION_SANS_SUJET_JOURS * JOUR_MS
  );
}

export type BilanDeLecture = {
  id: string;
  channelId: string;
  /** La boîte, en court : « contact@ ». */
  courte: string;
  status: CatchupStatus;
  finie: boolean;
  messagesImported: number;
  subjectsOpened: number;
  conversationsIgnored: number;
  semaines: number;
  /** Ce qui reste à faire de ce que Relvo a relevé. */
  taches: number;
  /** Les premières à faire : ce qui a une date d'abord, la plus proche en tête. */
  premieres: Prisma.TaskGetPayload<object>[];
  /** « Lire deux semaines de plus » a encore un sens. */
  plusLoin: boolean;
};

/** Le bilan d'une lecture, ou null si elle n'existe plus (sa boîte retirée). */
export async function bilanDeLecture(
  db: TenantDb,
  lectureId: string,
  now = new Date(),
): Promise<BilanDeLecture | null> {
  const l = await db.channelCatchup.findFirst({
    where: { id: lectureId },
    include: { channel: { select: { type: true, identifier: true } } },
  });
  if (!l) return null;
  const relevees = tachesRelevees(l);
  const [taches, premieres, suivante] = await Promise.all([
    db.task.count({ where: relevees }),
    db.task.findMany({
      where: relevees,
      orderBy: [
        { startDate: { sort: "asc", nulls: "last" } },
        { createdAt: "asc" },
      ],
      take: PREMIERES_TACHES,
    }),
    // Une lecture plus récente de la même boîte : c'est elle qui lit plus loin.
    db.channelCatchup.findFirst({
      where: { channelId: l.channelId, requestedAt: { gt: l.requestedAt } },
      select: { id: true },
    }),
  ]);
  const finie = lectureEstFinie(l);
  return {
    id: l.id,
    channelId: l.channelId,
    courte: boiteCourte(l.channel),
    status: l.status,
    finie,
    messagesImported: l.messagesImported,
    subjectsOpened: l.subjectsOpened,
    conversationsIgnored: l.conversationsIgnored,
    semaines: semainesLues(l),
    taches,
    premieres,
    plusLoin: finie && !suivante && resteDuCourrierAvant(l.since, now),
  };
}

/**
 * « LIRE DEUX SEMAINES DE PLUS » : demande la lecture des deux semaines
 * d'avant, sur la même boîte. Rend la lecture demandée — l'application la
 * lance, comme toute lecture.
 */
export async function lireDeuxSemainesDePlus(
  db: TenantDb,
  lectureId: string,
  now = new Date(),
) {
  const bilan = assertFound(
    await bilanDeLecture(db, lectureId, now),
    "Lecture",
  );
  if (!bilan.plusLoin) {
    throw new DomainError(
      "INVALID_STATE",
      "Je ne peux pas lire plus loin dans cette boîte.",
    );
  }
  const l = assertFound(
    await db.channelCatchup.findFirst({
      where: { id: lectureId },
      select: { channelId: true, since: true },
    }),
    "Lecture",
  );
  return requestChannelCatchup(db, {
    channelId: l.channelId,
    since: new Date(l.since.getTime() - FENETRE_MS),
  });
}
