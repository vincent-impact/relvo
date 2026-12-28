import { z } from "zod";
import { prisma } from "../index";
import { instantDebutJourParis, jourParis, jourPlus } from "./temps";

// LES PASSAGES DES CRONS (M52.9) — le journal que les deux crons tiennent
// d'eux-mêmes. Chacun y écrit UNE ligne à la fin de son passage : quand,
// combien de temps, ce qui s'est interrompu, et deux mesures qu'on ne retrouve
// nulle part après coup — le poids stocké ce jour-là, et si le serveur
// WhatsApp a répondu. Hors de tout compte.
//
// Le backoffice le LIT : la courbe du stockage, le semainier des crons, celui
// du serveur WhatsApp. ⚠️ Un cron qui n'est pas allé au bout ne laisse pas de
// ligne : un jour sans ligne est un passage manqué.

export const CRONS = ["matin", "mi-journee"] as const;
export type Cron = (typeof CRONS)[number];

export const noterLePassageSchema = z.object({
  cron: z.enum(CRONS),
  startedAt: z.date(),
  durationMs: z.number().int().min(0),
  /** Les étapes interrompues, par leur nom. */
  interrupted: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  /** Le poids stocké, en octets ; nul quand il ne s'est pas lu. */
  storageBytes: z.number().int().min(0).nullable().default(null),
  /** Le serveur WhatsApp a-t-il répondu ; nul quand aucun n'est réglé. */
  wahaResponded: z.boolean().nullable().default(null),
});
export type NoterLePassageInput = z.input<typeof noterLePassageSchema>;

/** Un cron note son passage — à la fin, une fois. */
export async function noterLePassage(input: NoterLePassageInput) {
  const data = noterLePassageSchema.parse(input);
  return prisma.cronRun.create({
    data: {
      cron: data.cron,
      startedAt: data.startedAt,
      durationMs: data.durationMs,
      interrupted: data.interrupted,
      storageBytes:
        data.storageBytes === null ? null : BigInt(data.storageBytes),
      wahaResponded: data.wahaResponded,
    },
    select: { id: true },
  });
}

export type Passage = {
  cron: Cron;
  startedAt: Date;
  durationMs: number;
  interrupted: string[];
  storageBytes: number | null;
  wahaResponded: boolean | null;
};

/** Les passages des `jours` derniers jours de Paris, le plus ancien d'abord. */
export async function lireLesPassages(opts: {
  now?: Date;
  jours: number;
}): Promise<Passage[]> {
  const now = opts.now ?? new Date();
  const lignes = await prisma.cronRun.findMany({
    where: {
      startedAt: {
        gte: instantDebutJourParis(jourPlus(jourParis(now), 1 - opts.jours)),
        lte: now,
      },
    },
    orderBy: { startedAt: "asc" },
  });
  return lignes.flatMap((l) =>
    (CRONS as readonly string[]).includes(l.cron)
      ? [
          {
            cron: l.cron as Cron,
            startedAt: l.startedAt,
            durationMs: l.durationMs,
            interrupted: l.interrupted,
            storageBytes:
              l.storageBytes === null ? null : Number(l.storageBytes),
            wahaResponded: l.wahaResponded,
          },
        ]
      : [],
  );
}

/** Le premier passage noté, tous crons confondus ; nul = rien n'a encore été noté. */
export async function premierPassageNote(): Promise<Date | null> {
  const premier = await prisma.cronRun.findFirst({
    orderBy: { startedAt: "asc" },
    select: { startedAt: true },
  });
  return premier?.startedAt ?? null;
}

const joursDe = (aujourdhui: string, combien: number) =>
  Array.from({ length: combien }, (_, i) =>
    jourPlus(aujourdhui, i - combien + 1),
  );

/**
 * Un jour d'un semainier : passé, passé avec une étape interrompue, manqué —
 * ou rien à en dire : avant que le journal existe, ou aujourd'hui tant que le
 * cron n'est pas passé.
 */
export type JourDeCron = "passe" | "interrompu" | "manque" | "inconnu";

export type SemainierDUnCron = {
  cron: Cron;
  jours: { jour: string; etat: JourDeCron }[];
  /** Son dernier passage dans la fenêtre. */
  dernier: Passage | null;
};

/**
 * Les deux crons, jour par jour. `depuis` : le premier passage jamais noté —
 * un jour d'avant n'est pas « manqué », on n'en sait rien.
 */
export function semainierDesCrons(
  passages: readonly Passage[],
  aujourdhui: string,
  jours: number,
  depuis: Date | null,
): SemainierDUnCron[] {
  const premierJour = depuis ? jourParis(depuis) : null;
  return CRONS.map((cron) => {
    const lesSiens = passages.filter((p) => p.cron === cron);
    return {
      cron,
      jours: joursDe(aujourdhui, jours).map((jour) => {
        const duJour = lesSiens.filter((p) => jourParis(p.startedAt) === jour);
        const etat: JourDeCron = duJour.length
          ? duJour.every((p) => p.interrupted.length > 0)
            ? "interrompu"
            : "passe"
          : jour === aujourdhui || !premierJour || jour < premierJour
            ? "inconnu"
            : "manque";
        return { jour, etat };
      }),
      dernier: lesSiens[lesSiens.length - 1] ?? null,
    };
  });
}

/** Le serveur WhatsApp, à chaque passage d'un cron : a répondu, s'est tu, ou rien à en dire. */
export type ReponseDuServeur = "repond" | "muet" | "inconnu";

export function reponsesDuServeur(
  passages: readonly Passage[],
  aujourdhui: string,
  jours: number,
): { cron: Cron; jours: { jour: string; etat: ReponseDuServeur }[] }[] {
  return CRONS.map((cron) => ({
    cron,
    jours: joursDe(aujourdhui, jours).map((jour) => {
      const dits = passages
        .filter((p) => p.cron === cron && jourParis(p.startedAt) === jour)
        .map((p) => p.wahaResponded)
        .filter((r): r is boolean => r !== null);
      const etat: ReponseDuServeur = !dits.length
        ? "inconnu"
        : dits.includes(false)
          ? "muet"
          : "repond";
      return { jour, etat };
    }),
  }));
}

/**
 * Le poids stocké jour après jour : la dernière mesure de chaque jour, les
 * jours sans mesure laissés de côté — une courbe ne s'invente pas de points.
 */
export function poidsStockeParJour(
  passages: readonly Passage[],
): { jour: string; octets: number }[] {
  const parJour = new Map<string, number>();
  for (const p of passages) {
    if (p.storageBytes !== null)
      parJour.set(jourParis(p.startedAt), p.storageBytes);
  }
  return [...parJour]
    .map(([jour, octets]) => ({ jour, octets }))
    .sort((a, b) => a.jour.localeCompare(b.jour));
}
