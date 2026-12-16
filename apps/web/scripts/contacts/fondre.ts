// Fond les FICHES CONTACT EN DOUBLE : deux fiches pour une même personne —
// son numéro écrit de deux façons (PITFALLS #89), ou une fiche née d'un
// message alors qu'une autre portait déjà son adresse. Deux fiches sont la
// même personne quand elles partagent un numéro ou une adresse ET que leurs
// noms ne se contredisent pas ; un numéro partagé seul ne suffit jamais (deux
// collègues derrière le même standard). La fiche vérifiée par le dirigeant
// reste, sinon la plus ancienne ; les messages, les conversations et les
// sujets des autres lui reviennent, et le journal garde leur ligne entière.
//
// Usage : pnpm --filter web contacts:fondre <e-mail du compte>|--tous [--simuler] [--detail]
//   --simuler  compte sans rien écrire
//   --detail   liste les fiches (noms fondus → nom gardé) ; sans lui, des comptes seuls
//
// Tourne sur la base que `DATABASE_URL` désigne : la base locale par défaut,
// la production en pointant la variable sur elle, le temps du geste.
import {
  fondreLesFichesEnDouble,
  listerFichesEnDouble,
  prisma,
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
      "usage : contacts:fondre <e-mail du compte>|--tous [--simuler] [--detail]",
    );
  }

  const comptes = await prisma.account.findMany({
    where: tous ? {} : { email: email!.trim().toLowerCase() },
    select: { id: true, email: true },
    orderBy: { createdAt: "asc" },
  });
  if (comptes.length === 0) throw new Error(`compte inconnu : ${email}`);

  let gardees = 0;
  let fondues = 0;
  let messages = 0;
  let ecartees = 0;
  for (const [i, compte] of comptes.entries()) {
    const db = tenantDb(compte.id);
    const r = simuler
      ? await listerFichesEnDouble(db)
      : await fondreLesFichesEnDouble(db);
    if (r.groupes.length === 0 && r.ecartees === 0) continue;
    const deLui = r.groupes.reduce((n, g) => n + g.fonduesIds.length, 0);
    const sesMessages = r.groupes.reduce((n, g) => n + g.messages, 0);
    gardees += r.groupes.length;
    fondues += deLui;
    messages += sesMessages;
    ecartees += r.ecartees;
    // Sans --detail, un compte est un numéro : rien de son carnet ne sort.
    console.log(
      `${detail ? compte.email : `compte ${i + 1}`} : ${r.groupes.length} personne(s), ${deLui} fiche(s) en trop, ${sesMessages} message(s) ; ${r.ecartees} paire(s) laissée(s)`,
    );
    if (detail) {
      for (const g of r.groupes) {
        console.log(
          `  ${simuler ? "~" : "+"} ${g.nomsFondus.join(", ")} → ${g.nom} (${g.par.join(" et ")}, ${g.messages} message(s))`,
        );
      }
    }
  }
  console.log(
    `${fondues} fiche(s) en double ${simuler ? "à fondre (simulation)" : "fondue(s)"} dans ${gardees} fiche(s), ${messages} message(s) concerné(s). ${ecartees} paire(s) partagent un numéro ou une adresse sans être la même personne : laissée(s).`,
  );
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
