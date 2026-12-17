// LES COMPTES QUI RESTENT À PASSER AUX ACTIVITÉS (M37.6) — un relevé : ceux
// qui ont encore l'arbre de leurs dossiers, du plus chargé au moins chargé.
// Il ne migre personne : un compte se passe par `activites:migrer`, après sa
// simulation. Le cron du matin compte les mêmes.
//
// Usage : pnpm --filter web activites:a-passer [--production]
//   --production   lit la production par le rôle en LECTURE SEULE
import { adresseDeProduction } from "../prod-lecture";

async function main() {
  const production = process.argv.includes("--production");
  if (production) process.env.DATABASE_URL = adresseDeProduction();
  const { comptesAPasser } = await import("@relvo/db");

  const comptes = await comptesAPasser();
  console.log(
    `${comptes.length} compte(s) à passer aux activités — ${production ? "PRODUCTION en lecture seule" : "base locale"}.`,
  );
  for (const c of comptes) {
    console.log(
      `  ${c.email}${c.actif ? "" : " (pas encore activé)"} — ${c.sujets} sujet(s), ${c.dossiers} dossier(s), ${c.boites} boîte(s)`,
    );
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
