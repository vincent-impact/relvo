-- M36.5 — BOÎTE ↔ ACTIVITÉS, à plusieurs des deux côtés. Une boîte e-mail sert
-- une ou plusieurs activités, WhatsApp aussi. La ligne est le lien : elle part
-- avec la boîte, et avec l'activité.
--
-- Additif : rien ne la lit encore à la réception.

-- CreateTable
CREATE TABLE "channel_activities" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "channel_id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "channel_activities_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "channel_activities_account_id_idx" ON "channel_activities"("account_id");

-- CreateIndex
CREATE INDEX "channel_activities_activity_id_idx" ON "channel_activities"("activity_id");

-- CreateIndex
CREATE UNIQUE INDEX "channel_activities_channel_id_activity_id_key" ON "channel_activities"("channel_id", "activity_id");

-- AddForeignKey
ALTER TABLE "channel_activities" ADD CONSTRAINT "channel_activities_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "channel_activities" ADD CONSTRAINT "channel_activities_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "channels"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "channel_activities" ADD CONSTRAINT "channel_activities_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
