// DÉFAIT LA BASCULE D'UN COMPTE (M30.7) : il revient au modèle d'avant. Chaque
// conversation e-mail d'avant renaît telle qu'elle était — le journal du compte
// en a gardé la ligne entière —, ses messages, ses tâches et ses liens aux
// sujets y retournent ; les e-mails arrivés depuis la bascule se rangent par la
// règle d'avant (objet et destinataires). Ce que la lecture a écrit entre-temps
// — sujets, tâches — reste.
//
// Usage : pnpm --filter web reprise:defaire <e-mail> [--executer]
//
// SANS `--executer`, la commande dit seulement ce qu'il y a à défaire. AVEC,
// elle le défait par la fonction du domaine (`defaireLaBascule`), et se relance
// sans dommage si elle s'interrompt.
//
// Tourne sur la base que `DATABASE_URL` désigne : la base locale par défaut,
// la production en pointant la variable sur elle, le temps du geste.
import {
  EVENT_TYPES,
  defaireLaBascule,
  etatDeLaReprise,
  prisma,
  tenantDb,
} from "@relvo/db";
import { ligneDeLEtat, progres, rienNEstPerdu } from "./rapport";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || email.startsWith("--")) {
    throw new Error("usage : reprise:defaire <e-mail du compte> [--executer]");
  }
  const executer = process.argv.includes("--executer");

  const compte = await prisma.account.findUnique({
    where: { email },
    select: { id: true, email: true, basculeAt: true },
  });
  if (!compte) throw new Error(`compte inconnu : ${email}`);
  const db = tenantDb(compte.id);

  const etat = await etatDeLaReprise(db);
  const derniere = await db.eventLog.findFirst({
    where: { eventType: EVENT_TYPES.repriseDefaite },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  const traces = await db.eventLog.count({
    where: {
      eventType: EVENT_TYPES.repriseConversation,
      ...(derniere ? { createdAt: { gt: derniere.createdAt } } : {}),
    },
  });
  console.log(
    `${executer ? "ANNULATION DE LA BASCULE" : "CE QU'IL Y A À DÉFAIRE — rien n'est écrit"} · compte ${compte.basculeAt ? "basculé" : "du modèle d'avant"}\n`,
  );
  console.log(`Avant : ${ligneDeLEtat(etat)}`);
  console.log(
    `Au journal : ${traces} conversation(s) regroupée(s) à défaire · ${etat.nouvelles} conversation(s) du nouveau modèle à vider`,
  );
  if (!executer) {
    console.log("\nPour le défaire : la même commande, avec --executer.");
    return;
  }

  const debut = Date.now();
  const bilan = await defaireLaBascule(
    db,
    { id: compte.id, email: compte.email },
    { surProgres: progres("conversations défaites") },
  );
  console.log(
    `\nFait en ${Math.round((Date.now() - debut) / 1000)} s : ${bilan.restaurees} conversation(s) d'avant restaurée(s), ${bilan.messages} message(s) et ${bilan.taches} tâche(s) remis, ${bilan.liens} lien(s) à un sujet reposé(s), ${bilan.arrivesDepuis} e-mail(s) arrivé(s) depuis rangé(s) comme avant, ${bilan.effacees} conversation(s) du nouveau modèle effacée(s).`,
  );
  console.log(`Après : ${ligneDeLEtat(bilan.apres)}`);
  const intact = rienNEstPerdu(bilan.avant, bilan.apres, { taches: false });
  console.log(
    `Rien n'est perdu : ${intact ? "oui" : "NON — comparer les deux lignes"} · reste dans le nouveau modèle : ${bilan.apres.nouvelles}`,
  );
  if (!intact || bilan.apres.nouvelles > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
