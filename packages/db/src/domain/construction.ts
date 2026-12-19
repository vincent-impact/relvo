import { ChannelType } from "../generated/prisma/enums";
import type { TenantDb, Tx } from "../tenant";
import { listActivityTree } from "./activity-folders";
import { boiteCourte, isNeverConnected } from "./channels";

// L'ESPACE DE CONSTRUCTION (M45) — ce que lit la page Activités : chaque
// activité avec ce qui la RELIE (ses boîtes e-mail, WhatsApp) et ce qui la
// RANGE (ses dossiers, et les sujets en cours de chacun). Une lecture, aucune
// écriture : les gestes sont ceux des activités, des dossiers et des boîtes
// (`activities`, `activity-folders`, `channel-activities`).
//
// Une boîte JAMAIS CONNECTÉE n'en est pas une (`isNeverConnected`) : elle ne
// compte ni ici ni sur la page Paramètres.

export type ActiviteAConstruire = {
  id: string;
  name: string;
  color: string;
  metier: string | null;
  /** Ses boîtes e-mail, par leur nom court (« contact@ »), dans l'ordre où elles ont été reliées. */
  boites: { id: string; courte: string }[];
  /** WhatsApp la sert. */
  whatsapp: boolean;
  /** Ses dossiers, par nom, avec leurs sujets en cours. */
  dossiers: {
    id: string;
    name: string;
    icon: string | null;
    enCours: number;
  }[];
};

/** Les activités du compte, dans leur ordre, avec leurs messageries et leurs dossiers. */
export async function arbreDesActivites(
  db: TenantDb | Tx,
): Promise<ActiviteAConstruire[]> {
  const [arbre, canaux] = await Promise.all([
    listActivityTree(db),
    db.channel.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        type: true,
        identifier: true,
        config: { select: { externalAccountId: true } },
        activities: { select: { activityId: true } },
      },
    }),
  ]);
  const reliees = canaux.filter((c) => !isNeverConnected(c));
  return arbre.map((a) => {
    const siennes = reliees.filter((c) =>
      c.activities.some((l) => l.activityId === a.id),
    );
    return {
      id: a.id,
      name: a.name,
      color: a.color,
      metier: a.metier,
      boites: siennes
        .filter((c) => c.type === ChannelType.email)
        .map((c) => ({ id: c.id, courte: boiteCourte(c) })),
      whatsapp: siennes.some((c) => c.type === ChannelType.whatsapp),
      dossiers: a.dossiers.map((d) => ({
        id: d.id,
        name: d.name,
        icon: d.icon,
        enCours: d.enCours,
      })),
    };
  });
}
