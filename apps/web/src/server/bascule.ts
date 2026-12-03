import "server-only";
import { basculerSiBesoin, listComptesABasculer, tenantDb } from "@relvo/db";
import { expireTenantData } from "@/server/cached";

// LA BASCULE SE FAIT D'ELLE-MÊME (M30.7, M31.10) — tout compte passe au modèle
// « une conversation par personne » et à la lecture en cinq questions, sans
// geste de personne. Un compte NAÎT basculé ; un compte d'avant bascule à la
// première de ces trois occasions :
//
//   • un message lui arrive : la lecture, avant de lire, s'assure de la
//     bascule (`../ia/pipeline/lecture`, `tri`, `relecture`) ;
//   • son dirigeant ouvre l'application (`app/(shell)/(app)/layout.tsx`) ;
//   • l'un des deux crons passe (`basculerCeQuiReste`).
//
// Le passage lui-même est celui du domaine (`basculerSiBesoin`) : il regroupe
// les conversations e-mail, pose la date, et n'appelle aucun modèle. Un seul
// passage à la fois par compte ; qui arrive pendant qu'un autre travaille
// ATTEND qu'il ait fini. Un échec est journalisé (`compte_bascule_echec`), ne
// remonte jamais à l'appelant, et le compte se reprend à l'occasion suivante.

/** Ce que cette instance sait déjà basculé : la question ne coûte plus rien. */
const bascules = new Set<string>();
/** Les échecs récents de cette instance : on ne retente pas à chaque message. */
const echecs = new Map<string, number>();
const REPIT_APRES_ECHEC_MS = 10 * 60_000;
/** Ce qu'on attend, au plus, le passage qu'un autre a commencé. */
const ATTENTE_MAX_MS = 120_000;

const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Le compte est-il basculé, sans rien lancer ? */
async function estBascule(accountId: string): Promise<boolean> {
  const compte = await tenantDb(accountId).account.findFirst({
    where: { id: accountId },
    select: { basculeAt: true },
  });
  return !!compte?.basculeAt;
}

/**
 * S'assure que le compte est basculé, en le basculant s'il le faut. Rend vrai
 * dès qu'il l'est ; faux seulement si le passage a échoué ou n'a pas fini dans
 * le délai — l'appelant garde alors le chemin d'avant, et rien n'est perdu.
 */
export async function assurerLaBascule(
  accountId: string,
  opts: {
    attendreMs?: number;
    /** Pendant le rendu d'une page, le cache ne s'invalide pas : l'appelant le fera après. */
    sansCache?: boolean;
  } = {},
): Promise<boolean> {
  if (bascules.has(accountId)) return true;
  const echec = echecs.get(accountId);
  if (echec && Date.now() - echec < REPIT_APRES_ECHEC_MS) {
    return estBascule(accountId);
  }

  const issue = await basculerSiBesoin(tenantDb(accountId), accountId);
  if (issue === "deja" || issue === "faite") {
    bascules.add(accountId);
    echecs.delete(accountId);
    if (issue === "faite") {
      console.info("[bascule] compte basculé", { accountId });
      if (!opts.sansCache) expireTenantData();
    }
    return true;
  }
  if (issue === "echec") {
    echecs.set(accountId, Date.now());
    console.error("[bascule] passage interrompu", { accountId });
    return estBascule(accountId);
  }

  // Un autre passage travaille sur ce compte : on l'attend.
  const limite = Date.now() + (opts.attendreMs ?? ATTENTE_MAX_MS);
  while (Date.now() < limite) {
    await dormir(1_000);
    if (await estBascule(accountId)) {
      bascules.add(accountId);
      return true;
    }
  }
  return false;
}

export type BilanBascules = {
  /** Comptes qu'il restait à basculer, ou à finir. */
  restants: number;
  faits: number;
  echecs: number;
  /** Laissés au passage suivant, faute de temps. */
  reportes: number;
};

/**
 * Bascule tout ce qui reste — le filet des deux crons : un compte que personne
 * n'ouvre et qui ne reçoit rien bascule quand même. Reprend aussi un compte
 * basculé où une conversation d'avant serait restée.
 */
export async function basculerCeQuiReste(
  opts: { budgetMs?: number } = {},
): Promise<BilanBascules> {
  const fin = Date.now() + (opts.budgetMs ?? 120_000);
  const comptes = await listComptesABasculer();
  const bilan: BilanBascules = {
    restants: comptes.length,
    faits: 0,
    echecs: 0,
    reportes: 0,
  };
  for (const compte of comptes) {
    if (Date.now() >= fin) {
      bilan.reportes += 1;
      continue;
    }
    const issue = await basculerSiBesoin(tenantDb(compte.id), compte.id, {
      finir: compte.finir,
    });
    if (issue === "faite") {
      bilan.faits += 1;
      bascules.add(compte.id);
    } else if (issue === "echec") {
      bilan.echecs += 1;
    } else if (issue === "en-cours") {
      bilan.reportes += 1;
    }
  }
  if (bilan.faits > 0) expireTenantData();
  return bilan;
}
