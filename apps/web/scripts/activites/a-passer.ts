// LES COMPTES QUI RESTENT À PASSER AUX ACTIVITÉS (M37.6) — un relevé : tous
// ceux d'avant les activités qui ne sont pas encore passés, sans exception, du
// plus chargé au moins chargé. Un compte né avec les activités n'y figure pas.
// Il ne migre personne : un compte se passe par `activites:migrer`, après sa
// simulation. Le cron du matin compte les mêmes.
//
// Usage : pnpm --filter web activites:a-passer [--production]
//   --production   lit la production par le rôle en LECTURE SEULE
import { adresseDeProduction } from "../prod-lecture";

async function main() {
  const production = process.argv.includes("--production");
  if (production) process.env.DATABASE_URL = adresseDeProduction();
  const { baseDAvantLesActivites, comptesAPasser } = await import("@relvo/db");

  // Avant les migrations des activités, tout compte qui a un dossier est à passer.
  const base = { baseDAvant: await baseDAvantLesActivites() };
  const comptes = await comptesAPasser(base);
  console.log(
    `${comptes.length} compte(s) à passer aux activités — ${production ? "PRODUCTION en lecture seule" : "base locale"}${base.baseDAvant ? ", d'avant les migrations des activités" : ""}.`,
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
