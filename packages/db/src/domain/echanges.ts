import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import type { TenantDb } from "../tenant";
import { DomainError } from "./errors";

// L'HISTORIQUE DES ÉCHANGES avec Relvo (M43.3, 05 §11.3) — tenu côté serveur.
// Un échange du dirigeant garde ce qui s'y est dit ET ce qui en est sorti : il
// se retrouve d'un appareil à l'autre, se relit, se reprend. Il reste tant que
// le compte existe (04 §11) ; rien ne l'efface à la main.
//
// Le domaine ne connaît pas la forme d'un message de l'interface : il garde
// les messages tels que l'application les lui donne, et ce qui en est sorti
// tel qu'elle l'a lu (`results`, `summary`). Ce qu'un échange a FAIT — une
// tâche, un sujet modifié — vit ailleurs, dans ses tables et dans le journal :
// l'échange n'en garde que la trace à relire.
//
// Les échanges de RELVO (une question, une lecture — `echanges-relvo.ts`)
// n'ont pas de ligne ici : leur état est la question et la lecture.

/** Au-delà, un échange est trop long pour être rejoué : la route le refuse. */
export const ECHANGE_MESSAGES_MAX = 200;

export const resultatDEchangeSchema = z.object({
  /** Ce qui a été fait, en une phrase : « Ouverture Nîmes est passé en urgent ». */
  texte: z.string().trim().min(1).max(300),
  /** Où le voir, ou null quand rien n'y mène. */
  href: z.string().max(500).nullable(),
});
export type ResultatDEchange = z.infer<typeof resultatDEchangeSchema>;

export const enregistrerEchangeSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(200),
  page: z.string().max(500).nullable().optional(),
  messages: z.array(z.unknown()).min(1).max(ECHANGE_MESSAGES_MAX),
  results: z.array(resultatDEchangeSchema).max(200),
  summary: z.string().trim().min(1).max(300),
});
export type EnregistrerEchangeInput = z.input<typeof enregistrerEchangeSchema>;

export type Echange = {
  id: string;
  title: string;
  page: string | null;
  messages: unknown[];
  results: ResultatDEchange[];
  summary: string;
  /** Les appels d'outil dont le geste a été annulé. */
  cancelledCalls: string[];
  createdAt: Date;
  lastTurnAt: Date;
};

/** Un échange tel qu'une liste le montre : sans ses messages. */
export type EchangeEnListe = Pick<
  Echange,
  "id" | "title" | "summary" | "page" | "lastTurnAt"
>;

function valider<T>(schema: z.ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) {
    throw new DomainError("VALIDATION", "Échange invalide.", {
      details: z.flattenError(r.error),
    });
  }
  return r.data;
}

const json = (v: unknown) => v as Prisma.InputJsonValue;

function lu(row: {
  id: string;
  title: string;
  page: string | null;
  messages: unknown;
  results: unknown;
  summary: string;
  cancelledCalls: string[];
  createdAt: Date;
  lastTurnAt: Date;
}): Echange {
  return {
    ...row,
    messages: Array.isArray(row.messages) ? row.messages : [],
    results: Array.isArray(row.results)
      ? (row.results as ResultatDEchange[])
      : [],
  };
}

/**
 * Enregistre un tour : l'échange naît au premier, et chaque tour suivant
 * remplace ses messages et ce qui en est sorti. Son intitulé, sa page et son
 * début sont ceux du PREMIER tour : ils ne bougent plus. Un identifiant qui
 * appartient à un autre compte est introuvable, jamais écrasé.
 */
export async function enregistrerEchange(
  db: TenantDb,
  input: EnregistrerEchangeInput,
  now: Date = new Date(),
): Promise<{ id: string; cree: boolean }> {
  const e = valider(enregistrerEchangeSchema, input);
  const suite = {
    messages: json(e.messages),
    results: json(e.results),
    summary: e.summary,
    lastTurnAt: now,
  };
  const existant = await db.relvoExchange.findFirst({
    where: { id: e.id },
    select: { id: true },
  });
  if (existant) {
    await db.relvoExchange.updateMany({ where: { id: e.id }, data: suite });
    return { id: e.id, cree: false };
  }
  try {
    await db.relvoExchange.create({
      data: {
        id: e.id,
        title: e.title,
        page: e.page ?? null,
        createdAt: now,
        ...suite,
        // `accountId` est estampillé par le client tenant (invariant n° 1).
      } as Prisma.RelvoExchangeUncheckedCreateInput,
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      // L'identifiant existe, mais pas pour ce compte.
      throw new DomainError("NOT_FOUND", "Échange introuvable.");
    }
    throw err;
  }
  return { id: e.id, cree: true };
}

export async function lireEchange(
  db: TenantDb,
  id: string,
): Promise<Echange | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const row = await db.relvoExchange.findFirst({ where: { id } });
  return row ? lu(row) : null;
}

/** Le dernier échange du compte — celui qu'une réouverture rapide reprend. */
export async function dernierEchange(db: TenantDb): Promise<Echange | null> {
  const row = await db.relvoExchange.findFirst({
    orderBy: [{ lastTurnAt: "desc" }, { id: "desc" }],
  });
  return row ? lu(row) : null;
}

/** Les échanges, du plus récent au plus ancien, sans leurs messages. */
export async function listerEchanges(
  db: TenantDb,
  opts: { limit?: number } = {},
): Promise<EchangeEnListe[]> {
  return db.relvoExchange.findMany({
    orderBy: [{ lastTurnAt: "desc" }, { id: "desc" }],
    take: Math.min(Math.max(opts.limit ?? 50, 1), 200),
    select: {
      id: true,
      title: true,
      summary: true,
      page: true,
      lastTurnAt: true,
    },
  });
}

/**
 * Un geste de l'échange vient d'être ANNULÉ depuis le fil : l'échange le
 * retient, et ce qui en est sorti est récrit sans lui — un échange relu ne dit
 * pas « fait » ce qui a été défait. Ne change pas la date du dernier tour.
 */
export async function noterGesteAnnule(
  db: TenantDb,
  id: string,
  input: { callId: string; results: ResultatDEchange[]; summary: string },
): Promise<boolean> {
  const e = valider(
    z.object({
      callId: z.string().min(1).max(200),
      results: z.array(resultatDEchangeSchema).max(200),
      summary: z.string().trim().min(1).max(300),
    }),
    input,
  );
  const existant = await db.relvoExchange.findFirst({
    where: { id },
    select: { cancelledCalls: true },
  });
  if (!existant) return false;
  await db.relvoExchange.updateMany({
    where: { id },
    data: {
      cancelledCalls: [...new Set([...existant.cancelledCalls, e.callId])],
      results: json(e.results),
      summary: e.summary,
    },
  });
  return true;
}

/**
 * Récrit les messages d'un échange sans ce que le nettoyage a effacé depuis
 * (04 §11) : un échange relu ne garde pas la copie d'un message expiré. Ne
 * change ni ce qui en est sorti ni la date du dernier tour.
 */
export async function epurerEchange(
  db: TenantDb,
  id: string,
  messages: unknown[],
): Promise<void> {
  await db.relvoExchange.updateMany({
    where: { id },
    data: { messages: json(messages) },
  });
}
