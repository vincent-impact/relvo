import type { ChannelProvider } from "@relvo/db";
import type { FournisseurMessagerie } from "./types";

// QUEL fournisseur pour cette messagerie (M51.4) : `ChannelConfig.provider`,
// lu en base, désigne l'implémentation — le pendant de
// `server/courrier/fournisseur.ts`. Les implémentations se déclarent ici, une
// fois ; tout le reste de l'application passe par `fournisseurDeMessagerie` et
// ne connaît aucun fournisseur.
//
// Tout fournisseur ne porte pas la messagerie : le relais Gmail n'est pas ici.
// Les implémentations sont chargées à la demande : importer l'agrégateur
// instancie son client.

type Chargeur = () => Promise<FournisseurMessagerie>;

const CHARGEURS: Partial<Record<ChannelProvider, Chargeur>> = {
  unipile: async () =>
    (await import("@/server/unipile/messagerie")).messagerieUnipile,
  waha: async () => (await import("@/server/waha/messagerie")).messagerieWaha,
};

/**
 * Le fournisseur par lequel une messagerie NEUVE se relie : l'agrégateur,
 * tant que le serveur de l'organisation n'est pas en service (M51.16). Le
 * réglage `WHATSAPP_FOURNISSEUR` le change pour un environnement — c'est ainsi
 * que le développement se fait contre un serveur local.
 */
export function fournisseurDesNouvelles(): ChannelProvider {
  const voulu = process.env.WHATSAPP_FOURNISSEUR?.trim();
  return porteLaMessagerie(voulu) ? voulu : "unipile";
}

const cache = new Map<ChannelProvider, Promise<FournisseurMessagerie>>();

export function porteLaMessagerie(raw: unknown): raw is ChannelProvider {
  return typeof raw === "string" && Object.hasOwn(CHARGEURS, raw);
}

/**
 * Le fournisseur d'une messagerie. `raw` est ce que la base garde ; un `null`
 * (canal sans configuration, jeu de démonstration) retombe sur l'agrégateur,
 * comme pour le courrier.
 */
export function fournisseurDeMessagerie(
  raw: string | null | undefined,
): Promise<FournisseurMessagerie> {
  const nom: ChannelProvider = porteLaMessagerie(raw) ? raw : "unipile";
  let p = cache.get(nom);
  if (!p) {
    p = CHARGEURS[nom]!();
    cache.set(nom, p);
  }
  return p;
}

/** Pour les tests : remplace une implémentation par une doublure. */
export function _poserMessageriePourTest(
  nom: ChannelProvider,
  f: FournisseurMessagerie | null,
): void {
  if (f) cache.set(nom, Promise.resolve(f));
  else cache.delete(nom);
}
