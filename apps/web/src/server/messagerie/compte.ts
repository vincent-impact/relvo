import type { TenantDb, WhatsAppChatDirectoryPort } from "@relvo/db";
import { fournisseurDeMessagerie } from "./fournisseur";
import type { CompteDeMessagerie, FournisseurMessagerie } from "./types";

// D'UN CANAL À SON FOURNISSEUR (M51.4). Ce qui s'adresse au fournisseur d'une
// messagerie sans venir de lui — l'annuaire, la lecture d'un groupe, le retour
// d'une conversation — part d'un canal : c'est ici qu'on apprend qui le sert.

export type MessagerieDuCanal = {
  compte: CompteDeMessagerie;
  fournisseur: FournisseurMessagerie;
};

/**
 * Le compte et le fournisseur d'un canal. Un canal sans configuration (le jeu
 * de démonstration) retombe sur l'agrégateur, qui ne lui répondra rien.
 */
export async function messagerieDuCanal(
  db: TenantDb,
  channelId: string,
): Promise<MessagerieDuCanal> {
  const config = await db.channelConfig.findFirst({
    where: { channelId },
    select: { provider: true, externalAccountId: true },
  });
  const compte: CompteDeMessagerie = {
    provider: config?.provider ?? null,
    externalAccountId: config?.externalAccountId ?? null,
  };
  return {
    compte,
    fournisseur: await fournisseurDeMessagerie(compte.provider),
  };
}

/**
 * Le port d'annuaire de fils du domaine (M6bis.7), pour CE compte : c'est par
 * lui que le domaine apprend le nom d'un groupe, à la découverte d'un fil.
 */
export function annuaireDeFils(
  fournisseur: FournisseurMessagerie,
  compte: CompteDeMessagerie,
): WhatsAppChatDirectoryPort {
  return {
    getChatIdentity: (chatId) => fournisseur.decrireLeFil(compte, chatId),
  };
}
