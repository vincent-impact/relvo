import {
  ChannelConfigStatus,
  ChannelType,
  ConversationType,
} from "../generated/prisma/enums";
import type { TenantDb } from "../tenant";
import { isNeverConnected } from "./channels";

// CE QUE LA PAGE PARAMÈTRES COMPTE (M44.1) — sous le nom de chaque page, ce
// qu'elle tient : les activités (M45.1), les boîtes reliées, les contacts et
// les groupes de l'annuaire ; et ce qui DEMANDE L'ATTENTION : une boîte à reconnecter. Une
// seule lecture, des comptes seuls — la page n'affiche aucun chiffre qui ne
// sorte d'ici.

export type ChiffresDeParametres = {
  activites: number;
  /** Les boîtes e-mail qui comptent : un canal jamais connecté n'en est pas une (`isNeverConnected`). */
  boitesEmail: number;
  /** La messagerie est reliée. */
  whatsapp: boolean;
  /**
   * Les boîtes À RECONNECTER : reliées un jour, et dont le fournisseur a dit
   * que l'accès ne tient plus (`error`). Ni une boîte en cours de connexion,
   * ni une boîte désactivée exprès.
   */
  boitesAReconnecter: number;
  contacts: number;
  /** Les groupes de la messagerie, ignorés compris : ceux que l'annuaire liste. */
  groupes: number;
};

export async function chiffresDeParametres(
  db: TenantDb,
): Promise<ChiffresDeParametres> {
  const [activites, canaux, contacts, groupes] = await Promise.all([
    db.activity.count(),
    db.channel.findMany({
      select: {
        type: true,
        config: { select: { externalAccountId: true, status: true } },
      },
    }),
    db.contact.count(),
    db.conversation.count({ where: { type: ConversationType.whatsapp_group } }),
  ]);
  const reliees = canaux.filter((c) => !isNeverConnected(c));
  return {
    activites,
    boitesEmail: reliees.filter((c) => c.type === ChannelType.email).length,
    whatsapp: reliees.some((c) => c.type === ChannelType.whatsapp),
    boitesAReconnecter: reliees.filter(
      (c) =>
        c.config?.externalAccountId &&
        c.config.status === ChannelConfigStatus.error,
    ).length,
    contacts,
    groupes,
  };
}
