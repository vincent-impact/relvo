// SORT LE DOSSIER D'ANALYSE D'UN COMPTE (M37.9) — la matière d'où se propose
// la CARTE de son organisation en activités, avant tout passage : ce qui nomme
// des entreprises (les adresses de ses boîtes, les enseignes de ceux qui lui
// écrivent), l'arbre de ses dossiers et ce que chacun porte, ce que le
// dirigeant y a écrit, de quoi parle chaque sujet.
// N'écrit rien en base. Le dossier s'écrit dans un fichier HORS du dépôt et
// ne s'imprime pas : il porte ce que le dirigeant a écrit pour Relvo.
//
// LA CARTE SE CONSTRUIT PAR JUGEMENT, en le lisant — pas par la règle, qui ne
// fait que reprendre l'ancien arbre. Le dirigeant la valide, puis elle se
// simule (`activites:simuler`) et s'applique (`activites:migrer`).
//
// Usage : pnpm --filter web activites:analyser <e-mail> --sortie <fichier.md> [--titres] [--production]
//   --titres       ajoute de quoi parle le compte : le titre de ses sujets et
//                  de ses tâches sans sujet, qui viennent de son courrier, et
//                  l'enseigne de ceux qui y écrivent (leur entreprise ou le
//                  domaine de leur adresse, jamais leur nom). Sans lui, aucune
//                  carte ne se propose.
//   --production   lit la production par le rôle en LECTURE SEULE
//
// Elle lit aussi une base D'AVANT les migrations des activités — la production
// tant que la refonte n'y est pas : c'est la base qui le dit, pas une option.
//
// ⚠️ Sur le compte d'un testeur, chaque passe demande l'accord du dirigeant —
// et `--titres`, un accord qui le dit.
import { writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { adresseDeProduction } from "../prod-lecture";
import { dossierDAnalyse } from "./analyse";

const DEPOT = resolve(import.meta.dirname, "../../../..");

async function main() {
  const args = process.argv.slice(2);
  const production = args.includes("--production");
  const avecTitres = args.includes("--titres");
  const iSortie = args.indexOf("--sortie");
  const sortie = iSortie >= 0 ? args[iSortie + 1] : null;
  const email = args
    .find((a, k) => !a.startsWith("--") && k !== iSortie + 1)
    ?.trim()
    .toLowerCase();
  if (!email || !sortie || sortie.startsWith("--")) {
    throw new Error(
      "usage : activites:analyser <e-mail> --sortie <fichier.md> [--titres] [--production]",
    );
  }
  const fichier = resolve(sortie);
  if (!relative(DEPOT, fichier).startsWith("..")) {
    throw new Error("--sortie : le fichier doit être HORS du dépôt.");
  }
  // L'adresse se pose AVANT de charger le client, qui la lit à l'import.
  if (production) process.env.DATABASE_URL = adresseDeProduction();
  const {
    baseDAvantLesActivites,
    compteEstAPasser,
    domaineQuiNomme,
    lireMatiereDeLaCarte,
    prisma,
    simulerLeRangement,
    tenantDb,
  } = await import("@relvo/db");

  const compte = await prisma.account.findUnique({
    where: { email },
    select: { id: true, sectors: true },
  });
  if (!compte) throw new Error(`compte inconnu : ${email}`);
  const db = tenantDb(compte.id);
  const base = { baseDAvant: await baseDAvantLesActivites() };
  if (!(await compteEstAPasser(db, base))) {
    console.log("Ce compte est déjà passé aux activités : rien à analyser.");
    return;
  }

  const { instantane, releve } = await simulerLeRangement(db, {}, base);
  const matiere = avecTitres ? await lireMatiereDeLaCarte(db) : null;
  writeFileSync(
    fichier,
    dossierDAnalyse({
      email,
      secteurs: compte.sectors,
      instantane,
      releve,
      matiere,
      domaineQuiNomme,
    }),
  );
  console.log(
    `Dossier d'analyse de ${email} écrit dans ${fichier} — ${production ? "PRODUCTION en lecture seule" : "base locale"}${base.baseDAvant ? ", d'avant les migrations des activités" : ""}, ${avecTitres ? "avec" : "sans"} les titres et les enseignes. Rien n'est écrit en base.`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
