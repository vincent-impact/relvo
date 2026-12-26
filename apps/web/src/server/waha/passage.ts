import {
  type ActionResult,
  type BilanDuPassageWhatsApp,
  FIN_DE_L_AGREGATEUR,
  type TenantDb,
  err,
  isDomainError,
  noterIdentites,
  noterLAncienCompteRetire,
  ok,
  passagesEnRoute,
  passerWhatsAppAuServeur,
  tenantDb,
  whatsappAuPassage,
} from "@relvo/db";
import { prisma } from "@/lib/db";
import { expireTenantData } from "@/server/cached";
import { completerLesPiecesPortees } from "@/server/medias";
import { fournisseurDeMessagerie } from "@/server/messagerie/fournisseur";
import {
  EchecWaha,
  lireSession,
  retirerSession,
  wahaConfigure,
} from "@/server/waha/client";
import { rattraperLaMessagerie } from "@/server/waha/filet";
import { identiteDuCompte, numeroDe } from "@/server/waha/map";
import { messagerieWaha } from "@/server/waha/messagerie";

// LE PASSAGE D'UN COMPTE AU SERVEUR WHATSAPP (M51.15) — ce qui se fait autour
// de la bascule du domaine (`passerWhatsAppAuServeur`), dans l'ordre :
//
//   1. la session du serveur est reliée, AU MÊME NUMÉRO — sinon elle est
//      retirée, et l'agrégateur continue de lire ;
//   2. ce qu'un sujet porte en référence est complété, tant que l'agrégateur
//      sait encore servir les fichiers (choix n° 2 de l'étude) ;
//   3. les identifiants de WhatsApp sont lus chez l'agrégateur — ceux des
//      groupes, et ceux des messages des dernières minutes ;
//   4. la bascule, en une transaction ;
//   5. l'ancien compte est retiré chez l'agrégateur ;
//   6. la réception du serveur relit ce qui est arrivé pendant la bascule.
//
// ⚠️ Les deux fournisseurs voient les mêmes messages. Tant que le canal n'a
// pas basculé, le webhook du serveur ne range rien pour lui ; après, celui de
// l'agrégateur ne le trouve plus. Ce qui tombe entre les deux, la réception
// du serveur le relit — et ne double rien, les messages récents portant déjà
// l'identifiant de WhatsApp.
//
// TOUT SE REPREND : si l'agrégateur ou le serveur se tait au milieu, rien
// n'a bougé, et le passage suivant — un cron, ou l'écran du parcours —
// recommence. Un code de plus n'est jamais demandé pour cela.
//
// APRÈS L'ARRÊT DE L'AGRÉGATEUR (`FIN_DE_L_AGREGATEUR`), il ne répondra plus
// jamais : on ne l'attend plus. Le compte passe quand même — sans le nom de
// ses groupes, dont le prochain message ouvrira une conversation neuve ; ses
// conversations avec une personne, elles, se retrouvent par leur numéro.

/** D'où la réception du serveur reprend : un peu avant la bascule. */
const RECOUVREMENT_MS = 10 * 60_000;
/** Les messages dont l'identifiant se traduit : plus large que le recouvrement. */
const FENETRE_DES_MESSAGES_MS = 30 * 60_000;

export type IssueDuPassage =
  | {
      issue: "passe";
      bilan: BilanDuPassageWhatsApp;
      ancienCompteRetire: boolean;
    }
  /** Rien ne le demande, ou c'est déjà fait. */
  | { issue: "rien-a-passer" }
  /** La session du serveur n'est pas reliée : le dirigeant n'a pas saisi de code. */
  | { issue: "pas-relie" }
  /** Relié avec un autre numéro : la session est retirée, rien n'a changé. */
  | { issue: "autre-numero" }
  /** L'agrégateur ou le serveur n'a pas répondu : à reprendre, rien n'a bougé. */
  | { issue: "a-reprendre"; pourquoi: string };

/**
 * TERMINE le passage d'un WhatsApp dont la session vient d'être reliée. Sans
 * effet — et sans erreur — si rien n'est à passer. Ne lève jamais : appelé
 * après la réponse d'un webhook, et par les crons.
 */
export async function terminerLePassage(
  channelId: string,
): Promise<IssueDuPassage> {
  try {
    const config = await prisma.channelConfig.findUnique({
      where: { channelId },
      select: { accountId: true, provider: true, externalAccountId: true },
    });
    if (!config || config.provider !== "unipile" || !config.externalAccountId) {
      return { issue: "rien-a-passer" };
    }
    const db = tenantDb(config.accountId);
    const aPasser = await whatsappAuPassage(db, channelId);
    if (aPasser?.etat !== "a-relier") return { issue: "rien-a-passer" };

    // 1. La session, et son numéro.
    const session = await lireSession(channelId);
    if (session?.status !== "WORKING") return { issue: "pas-relie" };
    const numero = numeroDe(session.me?.id)?.replace(/\D/g, "") ?? null;
    if (numero !== aPasser.numero) {
      await retirerSession(channelId);
      console.warn("[waha] passage refusé : un autre numéro", channelId);
      return { issue: "autre-numero" };
    }

    // 2. Ce qu'un sujet porte, tant que l'agrégateur sert encore les fichiers.
    const pieces = await completerLesPiecesPortees({
      accountId: config.accountId,
      budgetMs: 30_000,
    });
    // Il en reste : passé au serveur, ce compte ne saurait plus les lire. Les
    // crons les complètent, puis reprennent le passage.
    const apresLaFin = Date.now() >= FIN_DE_L_AGREGATEUR.getTime();
    if (pieces.restantes && !apresLaFin) {
      return {
        issue: "a-reprendre",
        pourquoi: "des pièces restent à compléter",
      };
    }

    // 3. Les identifiants de WhatsApp, lus chez l'agrégateur.
    const agregateur = await fournisseurDeMessagerie("unipile");
    if (!agregateur.identifiantsDeWhatsApp) {
      return { issue: "a-reprendre", pourquoi: "agrégateur sans traduction" };
    }
    const maintenant = Date.now();
    let identifiants: Awaited<
      ReturnType<NonNullable<typeof agregateur.identifiantsDeWhatsApp>>
    > | null = null;
    try {
      identifiants = await agregateur.identifiantsDeWhatsApp({
        externalAccountId: config.externalAccountId,
        depuis: new Date(maintenant - FENETRE_DES_MESSAGES_MS),
      });
    } catch (e) {
      // Avant son arrêt, on l'attend : rien ne bascule sur une traduction
      // incomplète. Après, il ne répondra plus — le compte passe sans elle.
      if (!apresLaFin) throw e;
      console.warn("[waha] passage sans l'agrégateur, arrêté", channelId);
    }

    // 4. La bascule.
    const bilan = await passerWhatsAppAuServeur(db, channelId, {
      session: channelId,
      numero,
      groupes: identifiants?.groupes ?? [],
      messages: identifiants?.messages ?? [],
      // Sans traduction des messages récents, relire avant la bascule les
      // ferait entrer deux fois : la réception reprend à la bascule même.
      depuis: new Date(maintenant - (identifiants ? RECOUVREMENT_MS : 0)),
    });
    console.info("[waha] WhatsApp passé au serveur", {
      channelId,
      groupes: bilan.groupes,
      personnes: bilan.personnes,
      messages: bilan.messages,
      pieces,
    });

    // « C'est moi », pour les mentions : le serveur le dit de la session.
    await noterIdentites(db, channelId, identiteDuCompte(session.me)).catch(
      (e) => console.error("[waha] identité du compte non notée", channelId, e),
    );

    // 5. L'ancien compte, chez l'agrégateur.
    const ancienCompteRetire = await retirerLAncienCompte(
      config.accountId,
      channelId,
      bilan.ancienCompte,
    );
    expireTenantData();

    // 6. Ce qui est arrivé pendant la bascule.
    const filet = await rattraperLaMessagerie(
      {
        accountId: config.accountId,
        channelId,
        provider: "waha",
        externalAccountId: channelId,
      },
      { budgetMs: 30_000 },
    );
    console.info("[waha] filet après le passage", filet);
    return { issue: "passe", bilan, ancienCompteRetire };
  } catch (e) {
    // Un autre passage l'a fini entre-temps : le domaine le dit.
    if (isDomainError(e) && e.code === "INVALID_STATE") {
      return { issue: "rien-a-passer" };
    }
    const pourquoi =
      e instanceof EchecWaha
        ? "le serveur n'a pas répondu"
        : isDomainError(e)
          ? e.message
          : "l'agrégateur n'a pas répondu";
    if (!(e instanceof EchecWaha) && !isDomainError(e)) {
      console.error("[waha] passage interrompu", channelId, e);
    }
    return { issue: "a-reprendre", pourquoi };
  }
}

/** Retire l'ancien compte chez l'agrégateur, et le note. Ne lève jamais. */
async function retirerLAncienCompte(
  accountId: string,
  channelId: string,
  compte: string,
): Promise<boolean> {
  try {
    const agregateur = await fournisseurDeMessagerie("unipile");
    const retire = await agregateur.retirer({
      channelId,
      externalAccountId: compte,
    });
    // L'agrégateur arrêté, il n'y a plus rien à retirer chez lui : on ne le
    // retentera pas à chaque cron pour toujours.
    const fini = retire || Date.now() >= FIN_DE_L_AGREGATEUR.getTime();
    if (fini) await noterLAncienCompteRetire(tenantDb(accountId), channelId);
    return retire;
  } catch (e) {
    console.error("[waha] ancien compte non retiré", channelId, e);
    return false;
  }
}

/**
 * Ce que rien n'a fini, pour les deux crons : une session reliée dont la
 * bascule a été interrompue se rebascule ; un ancien compte resté chez
 * l'agrégateur se retire. Sans serveur réglé, rien.
 */
export async function finirLesPassages(): Promise<{
  enRoute: number;
  passes: number;
  retires: number;
}> {
  const bilan = { enRoute: 0, passes: 0, retires: 0 };
  if (!wahaConfigure()) return bilan;
  let passages: Awaited<ReturnType<typeof passagesEnRoute>>;
  try {
    passages = await passagesEnRoute();
  } catch (e) {
    console.error("[waha] passages en route non lus", e);
    return bilan;
  }
  bilan.enRoute = passages.length;
  for (const p of passages) {
    if (p.reste === "a-basculer") {
      const fin = await terminerLePassage(p.channelId);
      if (fin.issue === "passe") bilan.passes += 1;
    } else if (await retirerLAncienCompte(p.accountId, p.channelId, p.compte)) {
      bilan.retires += 1;
    }
  }
  return bilan;
}

/**
 * LE CODE DU PASSAGE : demandé au serveur pour le numéro que le canal porte
 * déjà — on ne le saisit pas, on ne peut donc pas se tromper de téléphone.
 * Seulement pour un WhatsApp dont le passage est proposé.
 */
export async function demanderLeCodeDuPassage(
  db: TenantDb,
  channelId: string,
): Promise<ActionResult<{ code: string }>> {
  try {
    const aPasser = await whatsappAuPassage(db, channelId);
    if (aPasser?.etat !== "a-relier" || !messagerieWaha.demanderLeCode) {
      return err("INVALID_STATE", "Rien ne demande de relier ce WhatsApp.");
    }
    const { code } = await messagerieWaha.demanderLeCode({
      channelId,
      numero: aPasser.numero,
    });
    return ok({ code });
  } catch (e) {
    if (isDomainError(e)) return err(e.code, e.message);
    return err("INVALID_STATE", "La connexion WhatsApp a échoué.");
  }
}
