// LA LECTURE EN CINQ QUESTIONS (M31) — une lecture par e-mail ou par salve :
// continuité, liaison, ouverture, action, résolution, puis la mémoire.
//
// Elle tourne à la réception pour un e-mail et pour une personne sur la
// messagerie (`../pipeline/lecture`), et pour un GROUPE de messagerie, à son
// rythme (`../pipeline/lecture-groupe`, M34.4). Le banc d'essai rejoue les
// mêmes fonctions (`pnpm --filter web eval:lecture`, `--groupes`).
//
// Tout ce que ce fichier exporte est PUR — ni base, ni fournisseur : les
// consignes, le schéma de sortie, ce qui ne coûte aucun appel, la proposition
// des candidats, le compte et le contexte de l'appel, la décision, et sa mise
// dans la forme que le domaine écrira (`./ecriture`). L'appel au modèle
// lui-même est à part (`./appel`).

export * from "./assemblage";
export * from "./candidats";
export * from "./compte";
export * from "./consignes";
export * from "./contexte";
export * from "./creux";
export * from "./decision";
export * from "./ecriture";
export * from "./sans-appel";
export * from "./schema";
