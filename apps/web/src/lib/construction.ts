import { AUCUN_FILTRE, adresseDesSujets } from "@/lib/sujets";

// L'ESPACE DE CONSTRUCTION (M45, planches `A-*`) — ses règles, pures : où
// vivent ses écrans, ce que la bande d'une activité dit d'elle, ce qui est
// déplié. Sujets est l'espace de travail ; ici on construit et on relie —
// activités, dossiers, messageries, instructions. Les composants
// (`components/activites/`) ne font que rendre.

/** L'arborescence : une page ouverte depuis Paramètres. */
export const ACTIVITES = "/activites";

/** La fiche d'une activité. */
export function ficheDeLActivite(id: string): string {
  return `${ACTIVITES}/${id}`;
}

const compte = (n: number, un: string, plusieurs: string) =>
  `${n} ${n > 1 ? plusieurs : un}`;

/** Ce qui relie une activité : ses boîtes e-mail, par leur nom court, et WhatsApp. */
export type MessageriesDActivite = {
  boites: readonly { courte: string }[];
  whatsapp: boolean;
};

/**
 * Ce que la bande d'une activité dit d'elle (planche `A-Arbre`) : ses
 * messageries, puis ses dossiers — « 4 boîtes · WhatsApp · 3 dossiers ». Une
 * seule boîte se nomme (« coach@ ») ; sans boîte ni WhatsApp, elle le dit.
 */
export function direDeLActivite(
  a: MessageriesDActivite & { dossiers: number },
): string {
  const messageries = [
    a.boites.length === 1
      ? a.boites[0]!.courte
      : a.boites.length > 1
        ? compte(a.boites.length, "boîte", "boîtes")
        : null,
    a.whatsapp ? "WhatsApp" : null,
  ].filter(Boolean);
  return [
    ...(messageries.length > 0 ? messageries : ["Aucune messagerie"]),
    a.dossiers > 0
      ? compte(a.dossiers, "dossier", "dossiers")
      : "Aucun dossier",
  ].join(" · ");
}

/** Toucher un dossier ouvre la page Sujets, filtrée sur lui. */
export function sujetsDuDossier(activityId: string, dossierId: string): string {
  return adresseDesSujets({
    ouverte: "encours",
    activite: activityId,
    filtres: { ...AUCUN_FILTRE, dossier: dossierId },
  });
}

/** Où l'appareil retient ce qu'on a replié ou déplié — un confort, pas une donnée. */
export const CLE_DES_PLIS = "relvo.activites.plis";

/**
 * Une activité est-elle dépliée ? La première l'est, les autres non — c'est
 * l'arbre tel qu'il s'ouvre —, et `basculees` retient celles qu'on a touchées
 * depuis. Tout peut se replier.
 */
export function estDepliee(
  id: string,
  premiere: string | null,
  basculees: ReadonlySet<string>,
): boolean {
  return (id === premiere) !== basculees.has(id);
}

/** Ce que fait le chevron d'une bande, dit à un lecteur d'écran. */
export function motDuPli(nom: string, depliee: boolean): string {
  return `${depliee ? "Replier" : "Déplier"} ${nom}`;
}

/** Un compte sans activité : la page le dit, et dit comment en avoir une. */
export const AUCUNE_ACTIVITE = {
  titre: "Aucune activité",
  detail:
    "Une activité, c’est une entreprise, une association, ou « Personnel » : elle range vos sujets et porte ses messageries.",
  lien: { href: "/relvo", mot: "Demander à Relvo d’en créer une" },
} as const;
