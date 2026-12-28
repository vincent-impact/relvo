// Les corrections d'un compte (M31.13) : ce que le dirigeant a défait de ce
// que Relvo range, sur trente jours — rattachements déliés, sujets fusionnés,
// conversations réactivées, « proche de » écartés. De quoi régler la lecture.
// Une lecture : rien n'est écrit. La fiche du backoffice ne les montre plus
// (M52.4) ; elles se lisent ici.
//
// Usage : pnpm --filter web admin:corrections <e-mail>
import { CORRECTIONS_JOURS, getAccountCorrections, prisma } from "@relvo/db";

const part = (n: number, sur: number) =>
  sur > 0 ? `${n} sur ${sur} (${Math.round((100 * n) / sur)} %)` : `${n}`;

async function main() {
  const [email] = process.argv.slice(2);
  if (!email) throw new Error("usage : admin:corrections <e-mail>");
  const account = await prisma.account.findUnique({
    where: { email: email.trim().toLowerCase() },
  });
  if (!account) throw new Error(`compte inconnu : ${email}`);
  const c = await getAccountCorrections(account.id, new Date());
  console.log(`${account.email} — ${CORRECTIONS_JOURS} derniers jours`);
  console.log(
    `  rattachements déliés     ${part(c.detachements, c.rattachements)}`,
  );
  console.log(`  sujets fusionnés         ${part(c.fusions, c.sujetsOuverts)}`);
  console.log(
    `  conversations réactivées ${part(c.reactivations, c.ignorees)}`,
  );
  console.log(`  « proche de » écartés    ${c.prochesEcartes}`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
