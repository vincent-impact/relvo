import type { TenantDb, Tx } from "../tenant";

// LA MATIÈRE D'UNE CARTE (M37.9) — avant de passer un compte aux activités,
// son organisation est ANALYSÉE pour proposer la carte de ce qu'elle devrait
// devenir : ses activités, leurs dossiers, où va chaque sujet. La carte se
// construit PAR JUGEMENT, pas par la règle : une activité est une entreprise,
// et ce qui la nomme est dans ce que le compte reçoit — les adresses de ses
// boîtes, les entreprises qui lui écrivent, ce dont parlent ses sujets.
//
// L'instantané (`./migration-instantane`) porte la structure ; ici, ce qu'il
// ne porte pas à dessein : le TITRE des sujets et des tâches, et QUI y écrit.
//
// Un titre dit de quoi parle un sujet : il vient du courrier du dirigeant. Il
// ne se lit que sur demande, jamais dans l'instantané, jamais gardé en base.
// D'un interlocuteur, on ne lit que son ENSEIGNE — son entreprise, sinon le
// domaine de son adresse —, jamais son nom.

export type SujetALire = {
  id: string;
  titre: string;
  etat: string;
  creeLe: Date;
  /** Les enseignes de ses interlocuteurs. */
  avec: string[];
};

export type TacheALire = {
  id: string;
  titre: string;
  etat: string;
  /** La boîte par où elle est arrivée — nulle pour une tâche écrite à la main. */
  boite: string | null;
  avec: string[];
};

export type MatiereDeLaCarte = {
  /** Tous les sujets, du plus récent au plus ancien. */
  sujets: SujetALire[];
  /** Les tâches SANS sujet, effacées exclues : celles d'un sujet le suivent. */
  taches: TacheALire[];
};

/** Les adresses de tout le monde : leur domaine ne nomme aucune entreprise. */
const DOMAINES_DE_TOUS = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "outlook.fr",
  "hotmail.com",
  "hotmail.fr",
  "live.com",
  "live.fr",
  "msn.com",
  "yahoo.com",
  "yahoo.fr",
  "ymail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "orange.fr",
  "wanadoo.fr",
  "free.fr",
  "sfr.fr",
  "neuf.fr",
  "laposte.net",
  "bbox.fr",
  "numericable.fr",
  "protonmail.com",
  "proton.me",
  "gmx.com",
  "gmx.fr",
  "aol.com",
]);

/** Le domaine d'une adresse quand il nomme une organisation — sinon rien. */
export function domaineQuiNomme(adresse: string | null): string | null {
  const domaine = adresse?.split("@")[1]?.trim().toLowerCase();
  return domaine && !DOMAINES_DE_TOUS.has(domaine) ? domaine : null;
}

/**
 * L'ENSEIGNE d'un interlocuteur : son entreprise si la fiche la dit, sinon le
 * domaine d'une de ses adresses. Jamais son nom ; rien pour un particulier.
 */
export function enseigneDe(contact: {
  company: string | null;
  email: string | null;
  additionalEmails: readonly string[];
}): string | null {
  const entreprise = contact.company?.trim();
  if (entreprise) return entreprise;
  for (const adresse of [contact.email, ...contact.additionalEmails]) {
    const domaine = domaineQuiNomme(adresse);
    if (domaine) return domaine;
  }
  return null;
}

/** De quoi parle le compte : ses sujets et ses tâches sans sujet, avec qui. */
export async function lireMatiereDeLaCarte(
  db: TenantDb | Tx,
): Promise<MatiereDeLaCarte> {
  const [sujets, taches, contacts] = await Promise.all([
    db.subject.findMany({
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      select: {
        id: true,
        title: true,
        status: true,
        createdAt: true,
        contactIds: true,
      },
    }),
    db.task.findMany({
      where: { subjectId: null, status: { not: "deleted" } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      select: {
        id: true,
        title: true,
        status: true,
        conversation: { select: { channelId: true, contactId: true } },
        message: {
          select: {
            channelId: true,
            conversation: { select: { contactId: true } },
          },
        },
      },
    }),
    db.contact.findMany({
      select: { id: true, company: true, email: true, additionalEmails: true },
    }),
  ]);

  const enseigne = new Map(contacts.map((c) => [c.id, enseigneDe(c)]));
  const avec = (ids: readonly (string | null | undefined)[]): string[] =>
    [
      ...new Set(
        ids.flatMap((id) => {
          const e = id ? enseigne.get(id) : null;
          return e ? [e] : [];
        }),
      ),
    ].sort((a, b) => a.localeCompare(b, "fr"));

  return {
    sujets: sujets.map((s) => ({
      id: s.id,
      titre: s.title,
      etat: s.status,
      creeLe: s.createdAt,
      avec: avec(s.contactIds),
    })),
    taches: taches.map((t) => ({
      id: t.id,
      titre: t.title,
      etat: t.status,
      boite: t.conversation?.channelId ?? t.message?.channelId ?? null,
      avec: avec([
        t.conversation?.contactId ?? t.message?.conversation.contactId,
      ]),
    })),
  };
}
