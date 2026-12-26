import {
  type ChannelConfigStatus,
  type TenantDb,
  isNeverConnected,
  setChannelConfigStatus,
} from "@relvo/db";
import type { Empechement } from "@/lib/construction";
import { compteChezLeFournisseur } from "@/server/comptes";
import {
  demanderLecturesManquantes,
  relancerLignesEnPanne,
} from "@/server/ia/pipeline/rattrapage";
import { boiteEnMiseEnRoute } from "@/server/lecture-en-cours";

// L'ÉTAT D'UNE BOÎTE, TEL QUE SON FOURNISSEUR LE DIT (M5.8, `PITFALLS.md` #53).
// Le statut stocké n'est qu'un souvenir : une reconnexion abandonnée ou un
// webhook d'état perdu le laissent faux — « à reconnecter » sur une boîte qui
// livre son courrier. Tout écran qui montre l'état d'une boîte passe par ici.

/** Au-delà, l'écran n'attend plus le fournisseur : il affiche ce qu'il sait. */
const DELAI_FOURNISSEUR_MS = 3000;

/**
 * Le statut à afficher pour une boîte, réconcilié avec le fournisseur. Quand
 * le compte existe chez lui, on lui demande l'état de ses sources ; s'il
 * diffère de ce qu'on a en base, on corrige la base par le domaine et on
 * affiche la vérité. Sans réponse (délai, fournisseur non configuré, libellé
 * inconnu), on garde ce qu'on savait. Une boîte désactivée par l'utilisateur
 * n'est jamais réconciliée.
 */
export async function statutReconcilie(
  db: TenantDb,
  ch: {
    channelId: string;
    provider: string | null;
    stored: ChannelConfigStatus;
    externalAccountId: string | null;
  },
): Promise<ChannelConfigStatus> {
  if (!ch.externalAccountId || ch.stored === "disabled") return ch.stored;
  // Le fournisseur derrière le canal dit l'état (M24.1, M51.5) — l'agrégateur,
  // le relais Gmail ou le serveur WhatsApp, chacun par sa frontière.
  const status = await avecDelai(
    compteChezLeFournisseur(ch.provider).then((c) =>
      c.etat(ch.externalAccountId!),
    ),
  );
  if (!status || status === ch.stored) return ch.stored;
  try {
    await setChannelConfigStatus(db, ch.channelId, status, new Date());
  } catch (err) {
    console.error(
      "[boites] statut non réconcilié",
      { channelId: ch.channelId },
      err,
    );
  }
  return status;
}

/**
 * Les mêmes boîtes, leur statut réconcilié — une lecture par boîte, en
 * parallèle, au mieux. Une boîte sans configuration (le jeu de démonstration)
 * n'a rien à demander à personne.
 */
export async function avecLeurEtat<
  B extends {
    id: string;
    provider: string | null;
    statut: ChannelConfigStatus | null;
    externalAccountId: string | null;
    blocage?: { jusqua: Date | null } | null;
  },
>(
  db: TenantDb,
  boites: readonly B[],
): Promise<(B & { empechement: Empechement | null })[]> {
  /** Un service joint une fois par lecture, quel que soit le nombre de boîtes. */
  const joints = new Map<string | null, Promise<boolean>>();
  const joignable = (provider: string | null) => {
    let p = joints.get(provider);
    if (!p) {
      p = avecDelai(
        compteChezLeFournisseur(provider).then((c) => c.joignable()),
      ).then((r) => r ?? false);
      joints.set(provider, p);
    }
    return p;
  };
  return Promise.all(
    boites.map(async (b) => {
      if (b.statut === null) return { ...b, empechement: null };
      // Le service ne répond pas (M51.10) : on ne lui demande rien, et la
      // messagerie n'est pas « à reconnecter » — le dirigeant n'y peut rien.
      if (!(await joignable(b.provider))) {
        return { ...b, empechement: { nature: "interrompu" } as const };
      }
      const statut = await statutReconcilie(db, {
        channelId: b.id,
        provider: b.provider,
        stored: b.statut,
        externalAccountId: b.externalAccountId,
      });
      // Bloqué par WhatsApp : seulement tant que rien ne s'y lit.
      const bloque = statut === "error" ? (b.blocage ?? null) : null;
      return {
        ...b,
        statut,
        empechement: bloque
          ? ({ nature: "bloque", jusqua: bloque.jusqua } as const)
          : null,
      };
    }),
  );
}

/** `null` si la promesse n'a pas répondu dans le délai — jamais une erreur. */
function avecDelai<T>(promise: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const delai = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), DELAI_FOURNISSEUR_MS);
  });
  return Promise.race([promise.catch(() => null), delai]).finally(() =>
    clearTimeout(timer),
  );
}

/** Après le retour du fournisseur, un canal encore sans compte est « en connexion » ce temps-là, pas « à relier ». */
const RETOUR_FOURNISSEUR_MS = 2 * 60 * 1000;

/**
 * Une messagerie SE MET EN ROUTE : on revient de la page du fournisseur, et
 * ce qu'on vient de relier n'est pas encore à l'écran — le webhook de
 * connexion de l'agrégateur est en chemin (WhatsApp), ou la boîte attend sa
 * première lecture. La fiche se rafraîchit jusqu'à la voir. Borné dans le
 * temps : une connexion abandonnée ne fait pas tourner la page pour toujours.
 */
export async function messagerieEnRoute(
  db: TenantDb,
  maintenant: number = Date.now(),
): Promise<boolean> {
  const canaux = await db.channel.findMany({
    select: {
      type: true,
      config: {
        select: {
          externalAccountId: true,
          updatedAt: true,
          connectionData: true,
        },
      },
      catchups: { take: 1, select: { id: true } },
    },
  });
  return canaux.some(
    (c) =>
      boiteEnMiseEnRoute(c, maintenant) ||
      (isNeverConnected(c) &&
        maintenant - c.config!.updatedAt.getTime() < RETOUR_FOURNISSEUR_MS),
  );
}

/**
 * LA VEILLE SUR LES LECTURES, depuis la fiche d'une activité — après la
 * réponse (`after()`), jamais dans le rendu : une lecture du courrier dont
 * plus aucune tranche ne s'occupe est relancée (M7.19), et une boîte du relais
 * qui n'a jamais eu la sienne la demande (M24.4). Les deux gestes choisissent
 * eux-mêmes ce qui en a besoin : sans rien à reprendre, ce sont deux lectures.
 */
export async function veillerSurLesLectures(db: TenantDb): Promise<void> {
  await relancerLignesEnPanne(db);
  await demanderLecturesManquantes(db);
}
