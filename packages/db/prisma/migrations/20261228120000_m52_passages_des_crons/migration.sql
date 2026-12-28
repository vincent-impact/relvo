-- M52.9 — Le journal des passages des crons : quand, combien de temps, ce qui
-- s'est interrompu, le poids stocké ce jour-là, la réponse du serveur
-- WhatsApp. Hors de tout compte ; le backoffice le lit.

-- CreateTable
CREATE TABLE "cron_runs" (
    "id" UUID NOT NULL,
    "cron" TEXT NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL,
    "duration_ms" INTEGER NOT NULL,
    "interrupted" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "storage_bytes" BIGINT,
    "waha_responded" BOOLEAN,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cron_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cron_runs_started_at_idx" ON "cron_runs"("started_at");
