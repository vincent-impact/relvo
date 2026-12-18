-- M43.3 — L'HISTORIQUE des échanges avec Relvo, tenu côté serveur : un échange
-- du dirigeant garde ses messages et ce qui en est sorti, se retrouve d'un
-- appareil à l'autre, et reste tant que le compte existe. Les échanges de Relvo
-- (questions, lectures) ont déjà leur état : rien ne change pour eux.

CREATE TABLE "relvo_exchanges" (
  "id" UUID NOT NULL,
  "account_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "page" TEXT,
  "messages" JSONB NOT NULL,
  "results" JSONB NOT NULL,
  "summary" TEXT NOT NULL,
  "cancelled_calls" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "last_turn_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "relvo_exchanges_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "relvo_exchanges_account_id_last_turn_at_idx"
  ON "relvo_exchanges"("account_id", "last_turn_at");

ALTER TABLE "relvo_exchanges" ADD CONSTRAINT "relvo_exchanges_account_id_fkey"
  FOREIGN KEY ("account_id") REFERENCES "accounts"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
