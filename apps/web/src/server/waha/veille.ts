import {
  messagerieBloquee,
  setChannelConfigStatus,
  tenantDb,
  type ChannelConfigStatus,
} from "@relvo/db";
import { prisma } from "@/lib/db";
import { sendAdminAlertEmail } from "@/lib/email";
import {
  EchecWaha,
  listerSessions,
  serveurJoignable,
  versionDuServeur,
  wahaConfigure,
} from "@/server/waha/client";
import { statutDepuisWaha } from "@/server/waha/statut";

// VEILLER SUR LE SERVEUR WHATSAPP (M51.13). Le serveur prévient par ses
// webhooks — mais un webhook se perd, et un serveur arrêté ne prévient de
// rien. Deux fois par jour, les crons lui demandent donc où il en est :
//
//   · il ne répond pas → l'administrateur est prévenu, et la fiche de chaque
//     dirigeant dit déjà « service interrompu » (M51.10) ;
//   · il répond → l'état de chaque session est comparé au statut de sa
//     messagerie, et ce qu'un webhook perdu a laissé faux est corrigé, par le
//     domaine. La table des états est celle du webhook (`statutDepuisWaha`) :
//     deux lectures de la même vérité ne divergent pas (PITFALLS #53).
//
// Deux passages par jour disent la panne, pas vite : une surveillance
// extérieure de `/ping` la dit en minutes (`infra/whatsapp/README.md`).

/** Une messagerie servie par le serveur, telle que la base la garde. */
export type MessagerieVeillee = {
  accountId: string;
  channelId: string;
  statut: ChannelConfigStatus;
  /** Reliée une fois : elle a pris sa session pour compte. */
  reliee: boolean;
  /** Un blocage par WhatsApp est noté, et tient encore. */
  bloquee: boolean;
};

export type BilanDeVeille = {
  reliees: number;
  aReconnecter: number;
  bloquees: number;
  /** Des sessions que plus aucune messagerie ne porte : à retirer à la main. */
  sansMessagerie: number;
  /** Ce qu'un webhook perdu a laissé faux, et le statut que le serveur dit. */
  corrections: {
    accountId: string;
    channelId: string;
    statut: ChannelConfigStatus;
  }[];
};

/**
 * Ce que le serveur dit de chaque messagerie, face à ce que la base en sait.
 * Fonction PURE. Une session que le serveur ne connaît plus est à
 * reconnecter ; un passage (`STARTING`, `STOPPED`) ne dit rien, et on garde
 * ce qu'on savait ; une messagerie désactivée par le dirigeant n'est ni
 * comptée ni corrigée.
 */
export function bilanDeVeille(
  messageries: readonly MessagerieVeillee[],
  sessions: readonly { name: string; status: string }[],
): BilanDeVeille {
  const parNom = new Map(sessions.map((s) => [s.name, s.status]));
  const connues = new Set(messageries.map((m) => m.channelId));
  const bilan: BilanDeVeille = {
    reliees: 0,
    aReconnecter: 0,
    bloquees: 0,
    sansMessagerie: sessions.filter((s) => !connues.has(s.name)).length,
    corrections: [],
  };
  for (const m of messageries) {
    // En cours de liaison : le parcours la mène, le webhook la finalise.
    if (!m.reliee || m.statut === "disabled") continue;
    const dit = parNom.has(m.channelId)
      ? statutDepuisWaha(parNom.get(m.channelId))
      : "error";
    const statut = dit ?? m.statut;
    if (statut !== m.statut) {
      bilan.corrections.push({
        accountId: m.accountId,
        channelId: m.channelId,
        statut,
      });
    }
    if (statut === "connected") bilan.reliees += 1;
    else if (m.bloquee) bilan.bloquees += 1;
    else bilan.aReconnecter += 1;
  }
  return bilan;
}

/** Ce que la veille a trouvé. `regle: false` : aucun serveur n'est réglé. */
export type Veille =
  | { regle: false }
  | { regle: true; repond: false; messageries: number }
  | ({
      regle: true;
      repond: true;
      version: string | null;
      messageries: number;
      corrigees: number;
    } & Omit<BilanDeVeille, "corrections">);

/**
 * Demande au serveur où il en est. `corriger` : les crons ; sans lui, une
 * simple lecture — celle du backoffice, qui ne change rien. Ne lève jamais :
 * un serveur qui se tait en cours de route est un serveur qui ne répond pas.
 */
export async function veillerSurLeServeur(opts: {
  corriger: boolean;
  maintenant?: Date;
}): Promise<Veille> {
  if (!wahaConfigure()) return { regle: false };
  const maintenant = opts.maintenant ?? new Date();
  const lignes = await prisma.channelConfig.findMany({
    where: { provider: "waha" },
    select: {
      accountId: true,
      channelId: true,
      status: true,
      externalAccountId: true,
      connectionData: true,
    },
  });
  const messageries: MessagerieVeillee[] = lignes.map((l) => ({
    accountId: l.accountId,
    channelId: l.channelId,
    statut: l.status,
    reliee: l.externalAccountId !== null,
    bloquee: messagerieBloquee(l, maintenant) !== null,
  }));
  const servies = messageries.filter(
    (m) => m.reliee && m.statut !== "disabled",
  ).length;
  const muet = { regle: true, repond: false, messageries: servies } as const;
  if (!(await serveurJoignable())) return muet;

  let bilan: BilanDeVeille;
  try {
    bilan = bilanDeVeille(messageries, await listerSessions());
  } catch (err) {
    if (!(err instanceof EchecWaha)) {
      console.error("[waha] veille interrompue", err);
    }
    return muet;
  }
  const version = await versionDuServeur();

  let corrigees = 0;
  if (opts.corriger) {
    for (const c of bilan.corrections) {
      try {
        await setChannelConfigStatus(
          tenantDb(c.accountId),
          c.channelId,
          c.statut,
          maintenant,
        );
        corrigees += 1;
      } catch (err) {
        console.error("[waha] statut non corrigé", c.channelId, err);
      }
    }
  }
  return {
    regle: true,
    repond: true,
    version,
    messageries: servies,
    corrigees,
    reliees: bilan.reliees,
    aReconnecter: bilan.aReconnecter,
    bloquees: bilan.bloquees,
    sansMessagerie: bilan.sansMessagerie,
  };
}

// ── Prévenir l'administrateur ───────────────────────────────────────────────

/** Une alerte : ce qu'elle dit, et la clé qui l'empêche de se redire dans la journée. */
export type Alerte = { titre: string; corps: string; cle: string };

const jour = (d: Date) => d.toISOString().slice(0, 10);

/**
 * La veille appelle-t-elle l'administrateur ? Seulement quand le serveur se
 * tait ET que des messageries en dépendent : un serveur muet que personne
 * n'utilise ne réveille personne. Fonction PURE.
 */
export function alerteDeVeille(
  veille: Veille,
  maintenant: Date,
): Alerte | null {
  if (!veille.regle || veille.repond || veille.messageries === 0) return null;
  const n = veille.messageries;
  return {
    titre: "Le serveur WhatsApp ne répond pas",
    corps: `Relvo n’arrive plus à joindre le serveur WhatsApp. ${n} messagerie${n > 1 ? "s" : ""} en dépend${n > 1 ? "ent" : ""} : plus aucun message n’y entre ni n’en part tant qu’il est arrêté. La marche à suivre est dans le dépôt, infra/whatsapp/README.md.`,
    cle: `waha-muet/${jour(maintenant)}`,
  };
}

/** WhatsApp refuse la version du serveur : toutes les sessions tombent à la fois. */
export function alerteDeVersion(maintenant: Date): Alerte {
  return {
    titre: "Le serveur WhatsApp doit être mis à jour",
    corps:
      "WhatsApp refuse la version du serveur : les messageries se déconnectent l’une après l’autre, et les relier à nouveau n’y changera rien. Il faut monter la version du serveur — la marche à suivre est dans le dépôt, infra/whatsapp/README.md.",
    cle: `waha-version/${jour(maintenant)}`,
  };
}

/**
 * Écrit à chaque administrateur. Ne lève jamais : une alerte qui ne part pas
 * ne doit arrêter ni un cron ni un webhook.
 */
export async function prevenirLesAdministrateurs(alerte: Alerte) {
  try {
    const admins = await prisma.account.findMany({
      where: { role: "admin" },
      select: { email: true },
    });
    await Promise.all(admins.map((a) => sendAdminAlertEmail(a.email, alerte)));
    console.warn("[waha] administrateurs prévenus", alerte.cle, admins.length);
  } catch (err) {
    console.error("[waha] alerte non envoyée", alerte.cle, err);
  }
}

/** La veille des crons : corrige, puis prévient si le serveur se tait. */
export async function veilleDesCrons(maintenant: Date = new Date()) {
  const veille = await veillerSurLeServeur({ corriger: true, maintenant });
  const alerte = alerteDeVeille(veille, maintenant);
  if (alerte) await prevenirLesAdministrateurs(alerte);
  return veille;
}
