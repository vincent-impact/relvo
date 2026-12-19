-- M46.1 — L'ÉTAT DES PARCOURS, par compte : proposé, où l'on s'y est arrêté,
-- fait. Un parcours quitté reprend où il en était, d'un appareil à l'autre.
--
-- Additif. La trace des diapositives de première connexion (`welcome_seen_at`)
-- y est reprise : qui les a vues a fait « Découvrir Relvo ». La colonne reste
-- en place — l'application d'avant la lit pendant le déploiement — et part
-- dans une migration à part, après la mise en production (M49.8).

CREATE TABLE "account_parcours" (
  "account_id" UUID NOT NULL,
  "key" TEXT NOT NULL,
  "step" INTEGER NOT NULL DEFAULT 0,
  "draft" JSONB,
  "proposed_at" TIMESTAMP(3),
  "done_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "account_parcours_pkey" PRIMARY KEY ("account_id", "key"),
  CONSTRAINT "account_parcours_step_positif" CHECK ("step" >= 0)
);

ALTER TABLE "account_parcours" ADD CONSTRAINT "account_parcours_account_id_fkey"
  FOREIGN KEY ("account_id") REFERENCES "accounts"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "account_parcours" ("account_id", "key", "proposed_at", "done_at", "updated_at")
SELECT "id", 'decouvrir', "welcome_seen_at", "welcome_seen_at", CURRENT_TIMESTAMP
FROM "accounts"
WHERE "welcome_seen_at" IS NOT NULL;
