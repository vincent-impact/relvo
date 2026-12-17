import type { TenantDb, Tx } from "../tenant";

// LA MATIÈRE D'UNE ANALYSE (M37.9) — avant de passer un compte aux activités,
// son organisation est ANALYSÉE pour proposer la carte de ce qu'elle devrait
// devenir. L'instantané (`./migration-instantane`) en porte la structure ;
// ici, ce qu'il ne porte pas à dessein : le TITRE des sujets.
//
// Un titre dit de quoi parle un sujet : il vient du courrier du dirigeant. Il
// ne se lit que sur demande, jamais dans l'instantané, jamais gardé en base.

export type TitreDeSujet = {
  id: string;
  titre: string;
  etat: string;
  creeLe: Date;
};

/** Les titres des sujets du compte, du plus récent au plus ancien. */
export async function lireTitresDesSujets(
  db: TenantDb | Tx,
): Promise<TitreDeSujet[]> {
  const sujets = await db.subject.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: { id: true, title: true, status: true, createdAt: true },
  });
  return sujets.map((s) => ({
    id: s.id,
    titre: s.title,
    etat: s.status,
    creeLe: s.createdAt,
  }));
}
