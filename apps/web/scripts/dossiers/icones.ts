// DONNE LEUR ICÔNE AUX DOSSIERS QUI N'EN ONT PAS : celle que leur titre appelle
// (`iconeDuNom`, `domain/icone-de-dossier.ts`). Un dossier né avant la règle —
// au passage d'un compte aux activités, ou créé sans qu'on touche la grille —
// porte l'icône nue ; ce script la remplace, une fois. Une icône choisie par le
// dirigeant n'est jamais touchée, et un titre qui n'appelle rien reste nu.
// Journalisé.
//
// Usage : pnpm --filter web dossiers:icones <e-mail du compte>|--tous [--simuler] [--detail]
//   --simuler  compte sans rien écrire
//   --detail   liste les dossiers (nom → icône) ; sans lui, des comptes seuls
//
// Tourne sur la base que `DATABASE_URL` désigne : la base locale par défaut,
// la production en pointant la variable sur elle, le temps du geste.
// ⚠️ Toute écriture en production se décide avec le dirigeant.
import { donnerLeursIcones, prisma, tenantDb } from "@relvo/db";

async function main() {
  const args = process.argv.slice(2);
  const tous = args.includes("--tous");
  const simuler = args.includes("--simuler");
  const detail = args.includes("--detail");
  const email = args.find((a) => !a.startsWith("--"));
  if (!tous && !email) {
    throw new Error(
      "usage : dossiers:icones <e-mail du compte>|--tous [--simuler] [--detail]",
    );
  }

  const comptes = await prisma.account.findMany({
    where: tous ? {} : { email: email!.trim().toLowerCase() },
    select: { id: true, email: true },
    orderBy: { createdAt: "asc" },
  });
  if (comptes.length === 0) throw new Error(`compte inconnu : ${email}`);

  let posees = 0;
  let nus = 0;
  for (const [i, compte] of comptes.entries()) {
    const r = await donnerLeursIcones(tenantDb(compte.id), { simuler });
    if (r.poses.length === 0 && r.restesNus === 0) continue;
    posees += r.poses.length;
    nus += r.restesNus;
    console.log(
      `${detail ? compte.email : `compte ${i + 1}`} : ${r.poses.length} icône(s), ${r.restesNus} dossier(s) dont le titre n'en appelle aucune`,
    );
    if (detail) {
      for (const d of r.poses) {
        console.log(`  ${simuler ? "~" : "+"} ${d.nom} → ${d.icone}`);
      }
    }
  }
  console.log(
    `${posees} icône(s) ${simuler ? "à poser (simulation)" : "posée(s)"} ; ${nus} dossier(s) restent nus.`,
  );
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
