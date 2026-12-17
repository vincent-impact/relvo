// PASSE UN COMPTE AUX ACTIVITÉS (M37.5) — de l'arbre de ses dossiers au modèle
// « Activité › Dossier », d'un seul tenant : l'instantané est gardé, le plan
// calculé de lui, et tout y entre dans une transaction. Journalisé, sans
// retour ; relancé sur un compte déjà passé, il ne range rien de nouveau.
//
// Un compte se passe APRÈS sa simulation (`activites:simuler`), avec les
// ajustements que le dirigeant a décidés en la lisant.
//
// Usage : pnpm --filter web activites:migrer <e-mail> [--ajustements <fichier.json>]
//
// Tourne sur la base que `DATABASE_URL` désigne : la base locale par défaut,
// la production en pointant la variable sur elle, le temps du geste.
// ⚠️ Toute écriture en production se décide avec le dirigeant.
import { migrerLeCompte, prisma, tenantDb } from "@relvo/db";
import { compteDemande, lignesDuReleve, lireAjustements } from "./releve";

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--production")) {
    throw new Error(
      "activites:migrer écrit : --production, qui lit par le rôle en lecture seule, ne s'y emploie pas.",
    );
  }
  const email = compteDemande(args);
  if (!email) {
    throw new Error(
      "usage : activites:migrer <e-mail> [--ajustements <fichier.json>]",
    );
  }
  const ajustements = lireAjustements(args);
  const compte = await prisma.account.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!compte) throw new Error(`compte inconnu : ${email}`);

  const bilan = await migrerLeCompte(tenantDb(compte.id), ajustements as never);
  const rattrapes = `${bilan.rattrapes.sujets} sujet(s) et ${bilan.rattrapes.taches} tâche(s) sans activité ont rejoint la première`;
  if (bilan.dejaPasse) {
    console.log(`${email} était déjà passé aux activités ; ${rattrapes}.`);
    return;
  }
  console.log(`${email} est passé aux activités.\n`);
  console.log(lignesDuReleve(bilan.releve).join("\n"));
  console.log(`\nInstantané gardé : ${bilan.instantaneId} ; ${rattrapes}.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
