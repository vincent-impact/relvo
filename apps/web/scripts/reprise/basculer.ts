// BASCULE UN COMPTE dans le modèle « une conversation par personne » (M30.7) :
// ses conversations e-mail se regroupent — par personne, par fil —, le compte
// bascule (`Account.basculeAt`), et à partir de là son courrier se range dans
// le nouveau modèle et se lit par la lecture en cinq questions. Le passé n'est
// pas relu : aucun appel au modèle.
//
// Usage : pnpm --filter web reprise:basculer <e-mail> [--executer]
//
// SANS `--executer`, c'est une simulation : le plan, en agrégats, rien d'écrit.
// AVEC, le passage réel, par la fonction du domaine (`basculerLeCompte`) : une
// transaction par conversation regroupée, tout ce qui est défait gardé au
// journal du compte. Il se relance sans dommage s'il s'interrompt.
//
// ⚠️ PERSONNE N'A À LA LANCER : tout compte d'avant bascule de lui-même
// (`src/server/bascule.ts`). Elle sert à regarder ce qu'un passage ferait, ou
// à finir à la main, avec son rapport, un passage qui a échoué.
//
// Tourne sur la base que `DATABASE_URL` désigne : la base locale par défaut,
// la production en pointant la variable sur elle, le temps du geste.
import {
  basculerLeCompte,
  chargerReprise,
  etatDeLaReprise,
  planifierReprise,
  prisma,
  tenantDb,
} from "@relvo/db";
import {
  ligneDeLEtat,
  progres,
  rapportDeLaReprise,
  rienNEstPerdu,
} from "./rapport";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || email.startsWith("--")) {
    throw new Error("usage : reprise:basculer <e-mail du compte> [--executer]");
  }
  const executer = process.argv.includes("--executer");

  const compte = await prisma.account.findUnique({
    where: { email },
    select: { id: true, email: true, basculeAt: true },
  });
  if (!compte) throw new Error(`compte inconnu : ${email}`);
  const db = tenantDb(compte.id);

  const { donnees } = await chargerReprise(db, { email: compte.email });
  const plan = planifierReprise(donnees);
  console.log(
    `${executer ? "BASCULE" : "SIMULATION DE LA BASCULE — rien n'est écrit"} · compte ${compte.basculeAt ? "déjà basculé : il ne reste qu'à finir" : "du modèle d'avant"}\n`,
  );
  console.log(`Avant : ${ligneDeLEtat(await etatDeLaReprise(db))}`);
  console.log(rapportDeLaReprise(plan.agregats).join("\n"));
  if (!executer) {
    console.log("\nPour l'écrire : la même commande, avec --executer.");
    return;
  }

  const debut = Date.now();
  const bilan = await basculerLeCompte(
    db,
    { id: compte.id, email: compte.email },
    { surProgres: progres("conversations regroupées") },
  );
  console.log(
    `\nFait en ${Math.round((Date.now() - debut) / 1000)} s, ${bilan.passes} passage(s) : ${bilan.creees} conversation(s) née(s), ${bilan.rejointes} rejointe(s), ${bilan.messages} message(s) et ${bilan.taches} tâche(s) déplacé(s), ${bilan.liens} lien(s) à un sujet posé(s), ${bilan.effacees} conversation(s) d'avant effacée(s).`,
  );
  console.log(
    `Messagerie : ${bilan.actualitesDeMessagerie} conversation(s) reçoivent leur actualité de départ.`,
  );
  console.log(`Après : ${ligneDeLEtat(bilan.apres)}`);
  const intact = rienNEstPerdu(bilan.avant, bilan.apres);
  console.log(
    `Rien n'est perdu : ${intact ? "oui" : "NON — comparer les deux lignes ; le journal du compte garde la ligne de chaque conversation d'avant"} · reste à reprendre : ${bilan.apres.anciennes}`,
  );
  if (!intact || bilan.apres.anciennes > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
