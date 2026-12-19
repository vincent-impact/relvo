import {
  type ChannelConfigStatus,
  type TenantDb,
  setChannelConfigStatus,
} from "@relvo/db";
import { fournisseurDe } from "@/server/courrier";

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
  // Le fournisseur derrière le canal dit l'état (M24.1) — l'agrégateur ou le
  // relais Gmail, par le même contrat.
  const status = await avecDelai(
    fournisseurDe(ch.provider).then((f) =>
      f.etatDuCompte(ch.externalAccountId!),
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
  },
>(db: TenantDb, boites: readonly B[]): Promise<B[]> {
  return Promise.all(
    boites.map(async (b) =>
      b.statut === null
        ? b
        : {
            ...b,
            statut: await statutReconcilie(db, {
              channelId: b.id,
              provider: b.provider,
              stored: b.statut,
              externalAccountId: b.externalAccountId,
            }),
          },
    ),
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
