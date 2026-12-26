import type { ChannelConfigStatus } from "@relvo/db";
import { fournisseurDe } from "@/server/courrier/fournisseur";
import {
  fournisseurDeMessagerie,
  porteLaMessagerie,
} from "@/server/messagerie/fournisseur";

// LE COMPTE D'UN CANAL CHEZ SON FOURNISSEUR (M51.5) : son état, son retrait.
// Les deux gestes valent pour une boîte comme pour une messagerie, et ceux
// qui les demandent — la fiche d'une activité, le retrait d'un canal, la
// suppression d'un compte — ne regardent pas ce que le canal porte. C'est ici
// qu'on choisit la frontière : celle du COURRIER pour un fournisseur qui le
// porte (l'agrégateur, dont le compte est le même objet pour une boîte et
// pour WhatsApp ; le relais Gmail), celle de la MESSAGERIE pour un
// fournisseur qui ne porte qu'elle.

/** Un canal qu'on retire, tel que la base le gardait. */
export type CanalARetirer = {
  id: string;
  externalAccountId: string | null;
  /** Les données de connexion de la ligne supprimée — le relais Gmail y lit le jeton à révoquer. */
  connectionData?: unknown;
};

export type CompteChezLeFournisseur = {
  /** L'état du compte ; `null` quand le fournisseur ne le dit pas (#53). */
  etat(externalAccountId: string): Promise<ChannelConfigStatus | null>;
  /** Retire chez le fournisseur ce qu'il tient pour ce canal ; `true` quand il n'y reste rien. */
  retirer(canal: CanalARetirer): Promise<boolean>;
  /**
   * Le fournisseur répond-il ? Ne se demande qu'à un service que
   * l'organisation héberge (M51.10) : quand il se tait, ce n'est pas la
   * messagerie du dirigeant qui est à reconnecter, c'est le service qui est
   * interrompu. Les autres sont tenus pour joignables.
   */
  joignable(): Promise<boolean>;
};

/** Ce fournisseur ne porte-t-il QUE la messagerie ? */
function messagerieSeule(provider: string | null | undefined): boolean {
  return porteLaMessagerie(provider) && provider !== "unipile";
}

export async function compteChezLeFournisseur(
  provider: string | null | undefined,
): Promise<CompteChezLeFournisseur> {
  if (messagerieSeule(provider)) {
    const f = await fournisseurDeMessagerie(provider);
    return {
      etat: (id) => f.etatDuCompte(id),
      retirer: (canal) =>
        f.retirer({
          channelId: canal.id,
          externalAccountId: canal.externalAccountId,
        }),
      joignable: () => f.joignable(),
    };
  }
  const f = await fournisseurDe(provider);
  return {
    etat: (id) => f.etatDuCompte(id),
    // Un canal jamais relié n'a pas de compte chez lui : rien à retirer.
    retirer: async (canal) =>
      canal.externalAccountId
        ? f.supprimerCompte(canal.externalAccountId, canal.connectionData)
        : true,
    joignable: async () => true,
  };
}
