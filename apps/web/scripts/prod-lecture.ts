// L'ADRESSE DE LA BASE DE PRODUCTION EN LECTURE SEULE — pour les commandes qui
// simulent sans écrire (le banc d'essai de la lecture, la reprise). Elle vit
// dans `.env.prod-lecture` (`PROD_LECTURE_DATABASE_URL`), hors du dépôt, et
// n'est JAMAIS imprimée : ni ici, ni par qui l'appelle.
//
// À poser dans `process.env.DATABASE_URL` AVANT de charger `@relvo/db` : le
// client lit l'adresse à l'import.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export function adresseDeProduction(): string {
  let fichier: string;
  try {
    fichier = readFileSync(
      resolve(import.meta.dirname, "../.env.prod-lecture"),
      "utf8",
    );
  } catch {
    throw new Error("--production : le fichier .env.prod-lecture est absent.");
  }
  const ligne = fichier
    .split("\n")
    .find((l) => l.startsWith("PROD_LECTURE_DATABASE_URL="));
  const url = ligne
    ?.slice(ligne.indexOf("=") + 1)
    .trim()
    .replace(/^["']|["']$/g, "");
  if (!url)
    throw new Error("--production : PROD_LECTURE_DATABASE_URL est vide.");
  return url;
}
