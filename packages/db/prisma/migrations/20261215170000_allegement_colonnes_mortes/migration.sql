-- ALLÈGEMENT — quatre colonnes du compte que plus rien ne lit ni n'écrit.
--
-- `followed_seen_at`, `ignored_seen_at` : les repères de visite des listes de
-- conversations, d'avant les totaux (M32.1).
-- `bascule_at`, `bascule_started_at` : le passage d'un compte au modèle « une
-- conversation par personne » et son verrou — tout compte y est.
--
-- ⚠️ ORDRE DE DÉPLOIEMENT : cette migration part APRÈS la version qui a retiré
-- ces champs du schéma Prisma. Tant que l'ancienne version sert, son client
-- nomme encore ces colonnes dans chaque lecture d'un compte ; les retirer sous
-- elle la casserait le temps du build.

ALTER TABLE "accounts"
  DROP COLUMN "followed_seen_at",
  DROP COLUMN "ignored_seen_at",
  DROP COLUMN "bascule_at",
  DROP COLUMN "bascule_started_at";
