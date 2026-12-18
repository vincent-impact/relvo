import "server-only";
import {
  dernierEchange,
  enregistrerEchange,
  epurerEchange,
  lireEchange,
  noterGesteAnnule,
  type Echange,
  type TenantDb,
} from "@relvo/db";
import {
  epurerLesMessages,
  referencesDeLEchange,
} from "@/lib/echange-epuration";
import {
  intituleDeLEchange,
  resultatsDeLEchange,
  type ResultatDeLEchange,
} from "@/lib/echange-resultats";
import { doitReprendre } from "@/lib/echanges-regles";
import type { RelvoUIMessage } from "@/server/ia/echange/outils";

// L'HISTORIQUE DES ÉCHANGES, côté application (M43.3). Le domaine garde un
// échange tel qu'on le lui donne (`domain/echanges.ts`) ; ici on sait lire ses
// messages : ce qui en est sorti, ce qui a disparu depuis. Trois gestes —
// enregistrer un tour, noter un geste annulé, rendre un échange à l'écran —
// et la règle de la réouverture.

/** Un échange prêt pour l'écran. */
export type EchangePourLEcran = {
  id: string;
  /** Null tant que rien n'a été dit : un échange neuf. */
  titre: string | null;
  page: string | null;
  messages: RelvoUIMessage[];
  /** Les appels d'outil dont le geste a été annulé. */
  annules: string[];
  resultats: ResultatDeLEchange[];
  resume: string | null;
  /** ISO 8601, ou null pour un échange neuf. */
  dernierTourLe: string | null;
};

/** Un échange neuf : son identifiant le nomme dès le premier tour. */
export function echangeNeuf(): EchangePourLEcran {
  return {
    id: crypto.randomUUID(),
    titre: null,
    page: null,
    messages: [],
    annules: [],
    resultats: [],
    resume: null,
    dernierTourLe: null,
  };
}

/**
 * Enregistre un tour fini : les messages tels que l'écran les a, et ce qui en
 * est sorti, lu ici — sans ce qui a été annulé.
 */
export async function enregistrerLeTour(
  db: TenantDb,
  tour: { id: string; page: string | null; messages: RelvoUIMessage[] },
  now: Date = new Date(),
): Promise<void> {
  const existant = await lireEchange(db, tour.id);
  const { resultats, resume } = resultatsDeLEchange(
    tour.messages,
    existant?.cancelledCalls ?? [],
  );
  await enregistrerEchange(
    db,
    {
      id: tour.id,
      title: intituleDeLEchange(tour.messages),
      page: tour.page,
      messages: tour.messages,
      results: resultats,
      summary: resume,
    },
    now,
  );
}

/** Un geste annulé depuis le fil : l'échange le retient, ses résultats se récrivent. */
export async function noterAnnulation(
  db: TenantDb,
  echangeId: string,
  appel: string,
): Promise<void> {
  const e = await lireEchange(db, echangeId);
  if (!e) return;
  const { resultats, resume } = resultatsDeLEchange(
    e.messages as RelvoUIMessage[],
    [...e.cancelledCalls, appel],
  );
  await noterGesteAnnule(db, echangeId, {
    callId: appel,
    results: resultats,
    summary: resume,
  });
}

async function vivants(db: TenantDb, messages: RelvoUIMessage[]) {
  const refs = referencesDeLEchange(messages);
  const ids = async (
    liste: string[],
    lire: (ids: string[]) => Promise<{ id: string }[]>,
  ) => new Set(liste.length ? (await lire(liste)).map((r) => r.id) : []);
  const [m, s, t, c] = await Promise.all([
    ids(refs.messages, (i) =>
      db.message.findMany({ where: { id: { in: i } }, select: { id: true } }),
    ),
    ids(refs.sujets, (i) =>
      db.subject.findMany({ where: { id: { in: i } }, select: { id: true } }),
    ),
    ids(refs.taches, (i) =>
      db.task.findMany({ where: { id: { in: i } }, select: { id: true } }),
    ),
    ids(refs.conversations, (i) =>
      db.conversation.findMany({
        where: { id: { in: i } },
        select: { id: true },
      }),
    ),
  ]);
  return { messages: m, sujets: s, taches: t, conversations: c };
}

/**
 * Rend un échange à l'écran, ÉPURÉ (04 §11) : ce que le nettoyage a effacé
 * depuis ne s'y relit pas, et l'échange est récrit sans — il n'en garde pas la
 * copie. Ses résultats sont relus dans le même temps : une porte qui ne mène
 * plus nulle part se ferme.
 */
async function pourLEcran(
  db: TenantDb,
  e: Echange,
): Promise<EchangePourLEcran> {
  const bruts = e.messages as RelvoUIMessage[];
  const epure = epurerLesMessages(bruts, await vivants(db, bruts));
  if (epure.change) await epurerEchange(db, e.id, epure.messages);
  const { resultats, resume } = resultatsDeLEchange(
    epure.messages,
    e.cancelledCalls,
  );
  return {
    id: e.id,
    titre: e.title,
    page: e.page,
    messages: epure.messages,
    annules: e.cancelledCalls,
    resultats,
    resume,
    dernierTourLe: e.lastTurnAt.toISOString(),
  };
}

export async function echangePourLEcran(
  db: TenantDb,
  id: string,
): Promise<EchangePourLEcran | null> {
  const e = await lireEchange(db, id);
  return e ? pourLEcran(db, e) : null;
}

/**
 * L'échange que le portail ouvre (05 §11.2) : celui qu'on demande à
 * reprendre ; sinon le dernier, s'il a moins de cinq minutes et que rien ne
 * force un échange neuf ; sinon un échange neuf.
 */
export async function echangeAOuvrir(
  db: TenantDb,
  opts: { reprendre?: string | null; neuf?: boolean; now?: Date },
): Promise<EchangePourLEcran> {
  if (opts.reprendre) {
    const e = await echangePourLEcran(db, opts.reprendre);
    if (e) return e;
  }
  if (!opts.neuf) {
    const d = await dernierEchange(db);
    if (
      d &&
      doitReprendre(
        d.lastTurnAt.toISOString(),
        (opts.now ?? new Date()).getTime(),
      )
    ) {
      return pourLEcran(db, d);
    }
  }
  return echangeNeuf();
}
