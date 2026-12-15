// LA LECTURE EN CINQ QUESTIONS (M31) — une lecture par e-mail ou par salve :
// continuité, liaison, ouverture, action, résolution, puis la mémoire.
//
// Elle tourne à la réception pour un e-mail et pour une personne sur la
// messagerie (`../pipeline/lecture`). ⚠️ Un GROUPE de messagerie (M34) n'est
// lu par elle que sur le banc d'essai (`pnpm --filter web eval:lecture
// --groupes`) : à la réception, il garde le tri, la structuration et la
// relecture.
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
