// Rend leur nom aux FICHES CONTACT que Relvo a rebaptisées : jusqu'au
// correctif de `completeContactByRelvo`, une lecture écrivait sur une fiche
// automatique le nom lu dans le message — celui d'un tiers quand le message
// transférait ou citait quelqu'un —, et tous les messages de l'expéditeur
// s'affichaient sous ce nom. Le journal du compte a gardé le nom d'avant :
// c'est lui qu'on remet, par la fonction du domaine, et le journal le dit.
// Une fiche que le dirigeant a vérifiée ou modifiée depuis n'est pas touchée.
//
// Usage : pnpm --filter web contacts:rendre-noms <e-mail du compte>|--tous [--simuler] [--detail]
//   --simuler  compte sans rien écrire
//   --detail   liste les fiches (nom actuel → nom rendu) ; sans lui, des comptes seuls
//
// Tourne sur la base que `DATABASE_URL` désigne : la base locale par défaut,
// la production en pointant la variable sur elle, le temps du geste.
import {
  listerFichesRebaptisees,
  prisma,
  rendreLesNoms,
  tenantDb,
} from "@relvo/db";

async function main() {
  const args = process.argv.slice(2);
  const tous = args.includes("--tous");
  const simuler = args.includes("--simuler");
  const detail = args.includes("--detail");
  const email = args.find((a) => !a.startsWith("--"));
  if (!tous && !email) {
    throw new Error(
      "usage : contacts:rendre-noms <e-mail du compte>|--tous [--simuler] [--detail]",
    );
  }

  const comptes = await prisma.account.findMany({
    where: tous ? {} : { email: email!.trim().toLowerCase() },
    select: { id: true, email: true },
    orderBy: { createdAt: "asc" },
  });
  if (comptes.length === 0) throw new Error(`compte inconnu : ${email}`);

  let fichesEnTout = 0;
  let messagesEnTout = 0;
  for (const [i, compte] of comptes.entries()) {
    const db = tenantDb(compte.id);
    const fiches = simuler
      ? await listerFichesRebaptisees(db)
      : await rendreLesNoms(db);
    if (fiches.length === 0) continue;
    const messages = fiches.reduce((n, f) => n + f.messages, 0);
    fichesEnTout += fiches.length;
    messagesEnTout += messages;
    // Sans --detail, un compte est un numéro : rien de son courrier ne sort.
    console.log(
      `${detail ? compte.email : `compte ${i + 1}`} : ${fiches.length} fiche(s), ${messages} message(s)`,
    );
    if (detail) {
      for (const f of fiches) {
        console.log(
          `  ${simuler ? "~" : "+"} ${f.nomActuel} → ${f.nomRendu} (${f.messages} message(s))`,
        );
      }
    }
  }
  console.log(
    `${fichesEnTout} fiche(s) ${simuler ? "à qui rendre leur nom (simulation)" : "ont retrouvé leur nom"}, ${messagesEnTout} message(s) concerné(s).`,
  );
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
