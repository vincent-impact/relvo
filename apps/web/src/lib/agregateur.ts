// QUAND L'AGRÉGATEUR S'ARRÊTE, tel que les écrans le disent. La date vit dans
// le domaine (`FIN_DE_L_AGREGATEUR`, `domain/etapes-de-liaison.ts`) ; un
// composant du navigateur ne lit rien du paquet de la base, il la lit ici —
// et `agregateur.test.ts` tient les deux d'accord. À retirer avec le code de
// l'agrégateur (M51.17).

/** « lundi 4 janvier » — après ce jour, ce qu'il sert encore ne lit plus rien. */
export const JOUR_DE_LA_FIN_DE_L_AGREGATEUR = "lundi 4 janvier";
