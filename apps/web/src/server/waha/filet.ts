import { blocageDe } from "@relvo/db";
import { prisma } from "@/lib/db";
import { recevoirMessagerie } from "@/server/messagerie/reception";
import type { CanalDeMessagerie } from "@/server/messagerie/types";
import {
  EchecWaha,
  listerMessages,
  numeroDuMasque,
  relancerSession,
} from "./client";
import { messageDepuisWaha, numeroDe, numeroManquant } from "./map";
import { messagerieWaha } from "./messagerie";
import type { WahaMessagePayload } from "./types";

// LE FILET DE LA RÉCEPTION (M51.18). Un webhook perdu ne revient pas : le
// serveur réessaie quelques fois, puis abandonne. Ce qui est arrivé pendant
// que l'application — ou le serveur — ne répondait pas se RELIT donc par
// l'API, depuis le dernier message connu de chaque messagerie : au retour
// d'une session, et aux deux crons.
//
// Tout passe par `recevoirMessagerie`, donc par la garde du domaine : relire
// ne double rien (un message déjà là n'entre pas deux fois), n'importe rien
// d'une conversation ignorée, ni rien de plus de trente jours. Et le filet ne
// remonte JAMAIS avant la liaison : le serveur garde des années d'historique
// (PITFALLS #98), ce n'est pas à lui de l'importer.

/** On reprend un peu avant le dernier message connu : deux messages peuvent s'être croisés. */
const RECOUVREMENT_MS = 10 * 60_000;
const PAGE = 100;
const PAGES_MAX = 10;

export type BilanDuFilet = {
  /** Messages relus chez le serveur. */
  relus: number;
  /** Ceux qui manquaient, et sont entrés. */
  entres: number;
  /** Faux : le budget ou le plafond de pages a coupé la relecture, le passage suivant la reprend. */
  complet: boolean;
};

/** D'où reprendre : un peu avant le dernier message connu du canal, jamais avant sa liaison. */
async function depuisQuand(canal: CanalDeMessagerie): Promise<Date | null> {
  const [dernier, config] = await Promise.all([
    prisma.message.findFirst({
      where: { accountId: canal.accountId, channelId: canal.channelId },
      orderBy: { createdAt: "desc" },
      select: { receivedAt: true, sentAt: true, createdAt: true },
    }),
    prisma.channelConfig.findUnique({
      where: { channelId: canal.channelId },
      select: { lastSyncAt: true },
    }),
  ]);
  const liaison = config?.lastSyncAt ?? null;
  // Un canal dont on ignore la date de liaison : on ne relit rien plutôt que
  // de risquer l'historique.
  if (!liaison) return null;
  const vu = dernier?.receivedAt ?? dernier?.sentAt ?? dernier?.createdAt;
  const reprise = vu ? new Date(vu.getTime() - RECOUVREMENT_MS) : liaison;
  return reprise > liaison ? reprise : liaison;
}

/**
 * Relit ce qu'une messagerie a reçu depuis son dernier message connu, et fait
 * entrer ce qui manquait. Ne lève pas : un serveur muet laisse le filet pour
 * le passage suivant.
 */
export async function rattraperLaMessagerie(
  canal: CanalDeMessagerie,
  opts: { budgetMs: number },
): Promise<BilanDuFilet> {
  const bilan: BilanDuFilet = { relus: 0, entres: 0, complet: false };
  const fin = Date.now() + opts.budgetMs;
  const session = canal.externalAccountId;
  if (!session) return { ...bilan, complet: true };
  try {
    const depuis = await depuisQuand(canal);
    if (!depuis) return { ...bilan, complet: true };

    const lus: WahaMessagePayload[] = [];
    let complet = false;
    for (let page = 0; page < PAGES_MAX && Date.now() < fin; page += 1) {
      const lot = await listerMessages<WahaMessagePayload>(session, {
        depuis,
        limit: PAGE,
        offset: page * PAGE,
      });
      lus.push(...lot);
      if (lot.length < PAGE) {
        complet = true;
        break;
      }
    }
    // Dans l'ordre du temps : le dernier rangé est le dernier dit, et c'est
    // lui qui porte la lecture de sa salve.
    lus.sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
    bilan.relus = lus.length;

    /** Les identifiants masqués déjà demandés pendant ce passage. */
    const numeros = new Map<string, string>();
    const demandes = new Set<string>();
    for (const payload of lus) {
      if (Date.now() >= fin) return bilan;
      const manquant = numeroManquant(payload);
      if (manquant && !demandes.has(manquant)) {
        demandes.add(manquant);
        const numero = numeroDe(
          await numeroDuMasque(session, manquant).catch(() => null),
        );
        if (numero) numeros.set(manquant, numero);
      }
      const message = messageDepuisWaha(payload, canal, numeros);
      if (message.sens === "laisse") continue;
      const recu = await recevoirMessagerie(canal, message, messagerieWaha);
      if (recu.issue === "envoye" || (recu.issue === "recu" && recu.created)) {
        bilan.entres += 1;
      }
    }
    bilan.complet = complet;
    return bilan;
  } catch (err) {
    if (!(err instanceof EchecWaha)) {
      console.error("[waha] filet interrompu", canal.channelId, err);
    }
    return bilan;
  }
}

/**
 * Le filet de toutes les messageries que ce serveur sert, sous un budget de
 * temps — pour les deux crons. Rend le compte de ce qui a été rattrapé.
 */
export async function rattraperLesMessageries(opts: {
  budgetMs: number;
}): Promise<{ messageries: number; entres: number; incompletes: number }> {
  const fin = Date.now() + opts.budgetMs;
  const canaux = await prisma.channelConfig.findMany({
    where: {
      provider: "waha",
      externalAccountId: { not: null },
      status: "connected",
    },
    select: {
      accountId: true,
      channelId: true,
      provider: true,
      externalAccountId: true,
    },
  });
  const total = { messageries: canaux.length, entres: 0, incompletes: 0 };
  for (const canal of canaux) {
    const reste = fin - Date.now();
    if (reste <= 0) {
      total.incompletes += 1;
      continue;
    }
    const bilan = await rattraperLaMessagerie(canal, { budgetMs: reste });
    total.entres += bilan.entres;
    if (!bilan.complet) total.incompletes += 1;
  }
  return total;
}

/**
 * RELANCE les sessions dont le blocage par WhatsApp est échu (M51.10) : c'est
 * le compte qui était bloqué, pas la liaison — la session reprend sans nouveau
 * code, et c'est son webhook d'état qui dira « reliée » et lèvera le blocage.
 * Un blocage dont WhatsApp n'a pas dit la durée se retente à chaque passage.
 * Ne lève pas : un serveur muet laisse la relance pour le passage suivant.
 */
export async function relancerLesMessageriesDebloquees(
  maintenant: Date = new Date(),
): Promise<{ bloquees: number; relancees: number }> {
  const canaux = await prisma.channelConfig.findMany({
    where: {
      provider: "waha",
      status: "error",
      externalAccountId: { not: null },
    },
    select: { externalAccountId: true, connectionData: true },
  });
  const bilan = { bloquees: 0, relancees: 0 };
  for (const canal of canaux) {
    const blocage = blocageDe(canal.connectionData);
    if (!blocage || !canal.externalAccountId) continue;
    bilan.bloquees += 1;
    if (blocage.jusqua && blocage.jusqua > maintenant) continue;
    try {
      await relancerSession(canal.externalAccountId);
      bilan.relancees += 1;
    } catch (err) {
      if (!(err instanceof EchecWaha)) {
        console.error("[waha] session non relancée", err);
      }
    }
  }
  return bilan;
}
