// CE QUE LE PASSAGE AUX ACTIVITÉS FERAIT D'UN COMPTE (M37.3) — une SIMULATION,
// toujours : rien n'est écrit. Les activités prévues et leur couleur, leurs
// dossiers, les boîtes et la part de leurs sujets par activité, ce qui se
// range par défaut, ce qui ne passe pas. Le même plan que le passage
// (`@relvo/db`, `domain/migration-regle.ts`).
//
// Usage : pnpm --filter web activites:simuler <e-mail> [--ajustements <fichier.json>] [--production]
//   --ajustements  ce que le dirigeant a décidé pour ce compte :
//                  { "fondre": { "<dossier principal>": "<activité>" },
//                    "noms": { "<dossier principal>": "<nom de l'activité>" },
//                    "boites": { "<identifiant>": ["<activité>", …] },
//                    "activiteParDefaut": "<nom>" }
//   --production   lit la production par le rôle en LECTURE SEULE
//                  (`.env.prod-lecture`) ; sinon la base que `DATABASE_URL` désigne.
//
// Le relevé nomme des dossiers et des boîtes, jamais un sujet ni un contact.
// ⚠️ Sur le compte d'un testeur, chaque passe demande l'accord du dirigeant.
import { adresseDeProduction } from "../prod-lecture";
import { compteDemande, lignesDuReleve, lireAjustements } from "./releve";

async function main() {
  const args = process.argv.slice(2);
  const production = args.includes("--production");
  const email = compteDemande(args);
  if (!email) {
    throw new Error(
      "usage : activites:simuler <e-mail> [--ajustements <fichier.json>] [--production]",
    );
  }
  const ajustements = lireAjustements(args);
  // L'adresse se pose AVANT de charger le client, qui la lit à l'import.
  if (production) process.env.DATABASE_URL = adresseDeProduction();
  const {
    baseDAvantLesActivites,
    compteEstAPasser,
    prisma,
    simulerLeRangement,
    tenantDb,
  } = await import("@relvo/db");

  const compte = await prisma.account.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!compte) throw new Error(`compte inconnu : ${email}`);
  const db = tenantDb(compte.id);
  // Une base d'avant les migrations des activités se simule aussi : c'est elle
  // qui le dit (`BaseLue`, dans le domaine).
  const base = { baseDAvant: await baseDAvantLesActivites() };

  console.log(
    `SIMULATION — le passage de ${email} aux activités, ${production ? "PRODUCTION en lecture seule" : "base locale"}${base.baseDAvant ? ", d'avant les migrations des activités" : ""}. Rien n'est écrit.\n`,
  );
  if (!(await compteEstAPasser(db, base))) {
    console.log("Ce compte est déjà passé aux activités.");
    return;
  }
  const { releve } = await simulerLeRangement(db, ajustements as never, base);
  console.log(lignesDuReleve(releve).join("\n"));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
