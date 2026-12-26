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
 * Le fournisseur par lequel une messagerie se RELIE (M51.16) : le serveur de
 * l'organisation, et lui seul. L'agrégateur ne relie plus rien — il sert
 * encore, le temps qu'elles passent, les messageries qu'il avait
 * (`FIN_DE_L_AGREGATEUR`). Aucun réglage ne le rétablit.
 */
export function fournisseurDesNouvelles(): ChannelProvider {
  return "waha";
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
