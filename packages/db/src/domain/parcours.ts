import { z } from "zod";
import { Prisma } from "../generated/prisma/client";
import type { Tx } from "../tenant";
import { DomainError } from "./errors";

// L'ÉTAT DES PARCOURS (M46.1, 05 §11.11) — par compte. Un parcours est une
// suite d'écrans par laquelle Relvo explique, demande ou annonce : découvrir
// Relvo, créer une activité, relier une boîte, et toute mise à jour. Ses écrans
// vivent dans l'application ; le domaine garde ce qui doit survivre à l'écran
// qu'on ferme et au téléphone qu'on change :
//
// • PROPOSÉ — Relvo l'a ouvert de lui-même, une fois. Il ne s'impose pas deux
//   fois : ensuite il se propose, et c'est le dirigeant qui l'ouvre ;
// • OÙ L'ON S'Y EST ARRÊTÉ — l'écran, et ce qui a été saisi en route : un
//   parcours quitté reprend où il en était ;
// • FAIT — joué jusqu'au bout. Un parcours fait se rejoue, et le reste.
//
// Le domaine ne connaît pas la liste des parcours : en écrire un nouveau ne le
// touche pas (M46.10). Une vue n'est pas une décision — rien n'est journalisé ;
// ce qu'un parcours FAIT (une activité créée, une boîte reliée) l'est par les
// fonctions qu'il appelle.

/** Au-delà, ce n'est plus un parcours : une idée par écran, et peu d'écrans. */
export const PARCOURS_ECRANS_MAX = 40;
/** Ce qu'un parcours garde en route tient en quelques champs. */
export const PARCOURS_BROUILLON_MAX = 8000;

const cleSchema = z
  .string()
  .regex(/^[a-z][a-z0-9-]{1,39}$/, "Clé de parcours invalide.");

const avancerSchema = z.object({
  cle: cleSchema,
  etape: z.number().int().min(0).max(PARCOURS_ECRANS_MAX),
  /** Absent : ce qui était gardé le reste. `null` : rien n'est plus gardé. */
  brouillon: z.unknown().optional(),
});
export type AvancerLeParcoursInput = z.input<typeof avancerSchema>;

export type EtatDeParcours = {
  cle: string;
  /** L'écran où l'on s'est arrêté, compté de zéro. */
  etape: number;
  /** Ce qui a été saisi en route, ou null. */
  brouillon: unknown;
  /** Relvo l'a ouvert de lui-même ce jour-là, ou jamais. */
  proposeLe: Date | null;
  faitLe: Date | null;
};

function valider<T>(schema: z.ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) {
    throw new DomainError("VALIDATION", "Parcours invalide.", {
      details: z.flattenError(r.error),
    });
  }
  return r.data;
}

function lu(row: {
  key: string;
  step: number;
  draft: unknown;
  proposedAt: Date | null;
  doneAt: Date | null;
}): EtatDeParcours {
  return {
    cle: row.key,
    etape: row.step,
    brouillon: row.draft ?? null,
    proposeLe: row.proposedAt,
    faitLe: row.doneAt,
  };
}

/** La ligne existe : sans elle, rien à mettre à jour. Deux écritures, jamais plus. */
async function poser(db: Tx, cle: string): Promise<void> {
  await db.accountParcours.createMany({
    // `accountId` est posé par le client du compte.
    data: [{ key: cle } as Prisma.AccountParcoursCreateManyInput],
    skipDuplicates: true,
  });
}

/** Tous les parcours que le compte a ouverts, faits ou non. */
export async function etatsDesParcours(db: Tx): Promise<EtatDeParcours[]> {
  const rows = await db.accountParcours.findMany({ orderBy: { key: "asc" } });
  return rows.map(lu);
}

/**
 * QUAND LE COMPTE EST PASSÉ AUX ACTIVITÉS, ou null : il est né avec elles.
 * C'est ce qui ouvre le parcours « Ce qui change » (M37.7, M46.9) — une fois,
 * à la première connexion qui suit. Le passage lui-même a quitté le dépôt
 * (M37.10) ; il a laissé au compte l'instantané de ce qu'il était avant, et
 * c'est sa date qu'on lit.
 */
export async function passageDuCompte(db: Tx): Promise<Date | null> {
  const ligne = await db.organisationSnapshot.findFirst({
    where: { appliedAt: { not: null } },
    orderBy: { appliedAt: "desc" },
    select: { appliedAt: true },
  });
  return ligne?.appliedAt ?? null;
}

/** Un parcours du compte, ou null s'il ne l'a jamais ouvert. */
export async function etatDuParcours(
  db: Tx,
  cle: string,
): Promise<EtatDeParcours | null> {
  const row = await db.accountParcours.findFirst({
    where: { key: valider(cleSchema, cle) },
  });
  return row ? lu(row) : null;
}

/**
 * Relvo ouvre le parcours de lui-même. Vrai la première fois, faux ensuite :
 * un parcours ne s'impose qu'une fois à un compte (M46.10).
 */
export async function noterParcoursPropose(
  db: Tx,
  cle: string,
  at: Date = new Date(),
): Promise<boolean> {
  const key = valider(cleSchema, cle);
  await poser(db, key);
  const r = await db.accountParcours.updateMany({
    where: { key, proposedAt: null },
    data: { proposedAt: at },
  });
  return r.count > 0;
}

/**
 * On avance dans le parcours — ou l'on y recule : l'écran atteint se garde, et
 * ce qui a été saisi avec lui. Un parcours fait le reste : le rejouer n'efface
 * pas qu'il a été joué.
 */
export async function avancerLeParcours(
  db: Tx,
  input: AvancerLeParcoursInput,
): Promise<void> {
  const { cle, etape, brouillon } = valider(avancerSchema, input);
  if (
    brouillon != null &&
    JSON.stringify(brouillon).length > PARCOURS_BROUILLON_MAX
  ) {
    throw new DomainError("VALIDATION", "Ce parcours garde trop de choses.");
  }
  await poser(db, cle);
  await db.accountParcours.updateMany({
    where: { key: cle },
    data: {
      step: etape,
      ...(brouillon === undefined
        ? {}
        : {
            draft:
              brouillon === null
                ? Prisma.DbNull
                : (brouillon as Prisma.InputJsonValue),
          }),
    },
  });
}

/**
 * Le parcours est joué jusqu'au bout : il est fait, on en repartira du début,
 * et ce qu'il gardait en route ne sert plus. Idempotent — la date du premier
 * passage reste.
 */
export async function terminerLeParcours(
  db: Tx,
  cle: string,
  at: Date = new Date(),
): Promise<{ dejaFait: boolean }> {
  const key = valider(cleSchema, cle);
  await poser(db, key);
  const premier = await db.accountParcours.updateMany({
    where: { key, doneAt: null },
    data: { doneAt: at, step: 0, draft: Prisma.DbNull },
  });
  if (premier.count > 0) return { dejaFait: false };
  await db.accountParcours.updateMany({
    where: { key },
    data: { step: 0, draft: Prisma.DbNull },
  });
  return { dejaFait: true };
}
