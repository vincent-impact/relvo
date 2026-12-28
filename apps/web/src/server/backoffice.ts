import "server-only";
import { cache } from "react";
import {
  lireLesPassages,
  matiereDuBackoffice,
  premierPassageNote,
} from "@relvo/db";
import { mesureDuStockage } from "@/server/stockage-mesure";
import { veillerSurLeServeur } from "@/server/waha/veille";

// CE QUE LES ÉCRANS DU BACKOFFICE LISENT (M52) — une fois par rendu : chaque
// widget, chaque carte demande la même matière, et `cache` fait qu'elle n'est
// lue qu'une fois. Rien ne se compte ici.

/** Tous les comptes, mesurés (`matiereDuBackoffice`). */
export const matiere = cache(() => matiereDuBackoffice());

/** La mesure du stockage : la base, et le bucket lu chez le fournisseur. */
export const stockage = cache(() => mesureDuStockage());

/** Où en est le serveur WhatsApp — une lecture, qui ne corrige rien. */
export const veille = cache(() => veillerSurLeServeur({ corriger: false }));

/** Les passages des crons sur trente jours, et le premier jamais noté (M52.9). */
export const passages = cache(async () => {
  const [lus, premier] = await Promise.all([
    lireLesPassages({ jours: 30 }),
    premierPassageNote(),
  ]);
  return { lus, premier };
});

/** Le plafond de la clé du fournisseur d'inférence, tel que réglé chez lui : une configuration. */
export const plafondDeLInference = () =>
  Number(process.env.OPENAI_PLAFOND_MENSUEL_EUR) || 100;
