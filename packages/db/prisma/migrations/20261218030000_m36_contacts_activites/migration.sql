-- M36.7 — CONTACT ↔ ACTIVITÉS. Relvo pose l'activité d'un contact d'après la
-- boîte où il écrit ; le dirigeant corrige, et sa version l'emporte
-- (`contacts.activities_corrected_at`).
--
-- Additif.

-- AlterTable
ALTER TABLE "contacts" ADD COLUMN     "activities_corrected_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "contact_activities" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "contact_id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "source" "Actor" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contact_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contact_activities_account_id_idx" ON "contact_activities"("account_id");

-- CreateIndex
CREATE INDEX "contact_activities_activity_id_idx" ON "contact_activities"("activity_id");

-- CreateIndex
CREATE UNIQUE INDEX "contact_activities_contact_id_activity_id_key" ON "contact_activities"("contact_id", "activity_id");

-- AddForeignKey
ALTER TABLE "contact_activities" ADD CONSTRAINT "contact_activities_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_activities" ADD CONSTRAINT "contact_activities_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contact_activities" ADD CONSTRAINT "contact_activities_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
