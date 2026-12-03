/**
 * LE COMPTE DE DÉMONSTRATION QUITTE LA PRODUCTION — une fois, au déploiement
 * (`vercel-build`). Il avait été posé au tout début pour montrer le produit ;
 * le dirigeant l'a retiré le 2026-12-03 (`backlog/ecarts-et-propositions.md`).
 *
 * Le compte visé est celui du jeu de démonstration, et lui seul : son
 * identifiant fixe ET son adresse. Il part par la méthode du domaine qui
 * supprime un compte (`deleteAccount`, celle du backoffice), la trace écrite
 * chez le plus ancien administrateur. Rien ne se passe s'il n'existe plus, s'il
 * a une boîte reliée chez un fournisseur — elle se déconnecte depuis le
 * backoffice —, ou si aucun administrateur ne peut en garder la trace.
 *
 * NON BLOQUANT : une erreur est dite et ne fait pas échouer le build.
 *
 * ⚠️ À RETIRER du build une fois passé en production : ensuite il ne fait plus
 * rien. Le jeu de démonstration reste un jeu LOCAL (`pnpm db:seed`).
 */
import "dotenv/config";
import {
  AccountRole,
  DEMO_ACCOUNT_ID,
  DEMO_EMAIL,
  deleteAccount,
  prisma,
  tenantDb,
} from "../src/index";

async function retirer(): Promise<string> {
  const demo = await prisma.account.findFirst({
    where: { id: DEMO_ACCOUNT_ID, email: DEMO_EMAIL },
    select: { id: true },
  });
  if (!demo) return "déjà retiré — aucune action.";

  const relies = await prisma.channelConfig.count({
    where: { accountId: demo.id, externalAccountId: { not: null } },
  });
  if (relies > 0) {
    return `laissé en place : ${relies} boîte(s) reliée(s) chez un fournisseur — à supprimer depuis le backoffice, qui les déconnecte.`;
  }

  const admin = await prisma.account.findFirst({
    where: { role: AccountRole.admin, id: { not: demo.id } },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!admin) {
    return "laissé en place : aucun administrateur pour en garder la trace.";
  }

  await deleteAccount(tenantDb(admin.id), {
    targetId: demo.id,
    unipile: { deconnectes: [], echecs: [] },
  });
  return "retiré.";
}

retirer()
  .then((issue) =>
    console.info(`[demo:retirer] Compte de démonstration ${issue}`),
  )
  .catch((error) =>
    console.warn(
      "[demo:retirer] Retrait ignoré (non bloquant) :",
      error instanceof Error ? error.message : error,
    ),
  )
  .finally(() => prisma.$disconnect());
