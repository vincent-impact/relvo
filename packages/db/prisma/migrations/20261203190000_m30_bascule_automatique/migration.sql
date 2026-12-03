-- M30.7 — la bascule d'un compte se fait d'elle-même : le compte retient quand
-- un passage a commencé, pour qu'il n'y en ait jamais deux à la fois. Ne fait
-- qu'ajouter.
ALTER TABLE "accounts" ADD COLUMN "bascule_started_at" TIMESTAMP(3);
