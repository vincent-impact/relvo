import { type ActionResult, type TenantDb, tryAction } from "@relvo/db";
import { getTenantDb } from "@/server/auth-context";

// Pont entre la couche domaine (packages/db) et les Server Actions web (M3.3).
// `domainAction` injecte le client tenant du compte connecté et normalise le
// résultat / les DomainError en `ActionResult`.

export async function domainAction<T>(
  fn: (db: TenantDb) => Promise<T>,
): Promise<ActionResult<T>> {
  const db = await getTenantDb();
  return tryAction(() => fn(db));
}

export type { ActionResult };
