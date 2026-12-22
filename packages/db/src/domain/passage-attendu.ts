import type { TenantDb, Tx } from "../tenant";

// LE COMPTE QUI ATTEND SON PASSAGE AUX ACTIVITÉS (M37) — entre l'arrivée des
// activités et le passage d'un compte, ce compte n'a aucune activité, et tout
// l'invite à en créer une. S'il le faisait, ses sujets d'avant resteraient
// sans activité et sa carte ne pourrait plus être jouée : le passage refuse un
// compte qui a des activités et encore l'ancien arbre.
//
// La marque est sur le compte (`Account.passagePending`). Elle se pose une
// fois, par la migration, sur ce qui portait de la matière ; le passage la
// lève. Un compte né avec les activités ne l'a jamais : lui crée sa première
// activité quand il veut. Elle part avec l'ancien arbre (M37.10).

/** Ce que l'application répond à qui voudrait créer une activité avant son passage. */
export const PASSAGE_ATTENDU =
  "Relvo range vos sujets dans vos activités : elles arrivent ici. Vous pourrez en ajouter ensuite.";

/**
 * Ce compte attend-il son passage ? La couche du compte ne lit pas le compte
 * lui-même : un de ses dossiers le dit — la marque ne se pose que sur un compte
 * qui a encore un dossier de l'ancien arbre.
 */
export async function passageAttendu(db: TenantDb | Tx): Promise<boolean> {
  return (
    (await db.folder.count({
      where: { account: { passagePending: true } },
    })) > 0
  );
}

/** Le passage est fait : le compte n'attend plus. Appelé par lui seul. */
export async function leverLAttente(tx: Tx): Promise<void> {
  const porte =
    (await tx.activity.findFirst({ select: { accountId: true } })) ??
    (await tx.folder.findFirst({ select: { accountId: true } }));
  if (!porte) return;
  await tx.account.updateMany({
    where: { id: porte.accountId, passagePending: true },
    data: { passagePending: false },
  });
}
