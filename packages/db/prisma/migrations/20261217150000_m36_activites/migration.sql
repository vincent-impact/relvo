-- M36.1 — L'ACTIVITÉ : ce que le dirigeant mène — une entreprise, un magasin,
-- une association, « Personnel ». Le rang au-dessus des dossiers : elle porte
-- la couleur, un métier s'il y en a un, et son rang parmi les activités du
-- compte. Additif : rien de ce qui existe ne la lit encore.

-- CreateTable
CREATE TABLE "activities" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "metier" TEXT,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "activities_account_id_position_idx" ON "activities"("account_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "activities_account_id_slug_key" ON "activities"("account_id", "slug");

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
