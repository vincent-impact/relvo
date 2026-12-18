// LE TEXTE D'UN SUJET (M40.2) — un sujet n'a qu'un texte à montrer. Relvo en
// rédige un à la lecture (`summary`), et le tient à jour ; l'utilisateur peut
// écrire le sien (`description`), qui le REMPLACE partout — sur la fiche, et
// dans ce que Relvo relit du sujet. Vider le sien rend la parole à Relvo, dont
// le texte a continué d'être tenu dessous.
//
// Fonction pure : la fiche du sujet et la fiche donnée au modèle lisent la
// même, pour ne jamais dire deux choses du même sujet.

export type TexteDuSujet = {
  texte: string;
  /** Qui l'a écrit : l'utilisateur, s'il a écrit le sien ; sinon Relvo. */
  de: "utilisateur" | "relvo";
};

export function texteDuSujet(sujet: {
  description: string | null;
  summary: string | null;
}): TexteDuSujet | null {
  const sien = (sujet.description ?? "").trim();
  if (sien) return { texte: sien, de: "utilisateur" };
  const deRelvo = (sujet.summary ?? "").trim();
  return deRelvo ? { texte: deRelvo, de: "relvo" } : null;
}
