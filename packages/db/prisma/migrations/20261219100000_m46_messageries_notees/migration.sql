-- M46.4 — LA MESSAGERIE NOTÉE d'une activité : ce que le dirigeant dit de sa
-- messagerie en la créant — une adresse e-mail, un numéro WhatsApp —, avant de
-- la relier. Reliée, la messagerie sert l'activité et la note s'efface.
--
-- Additif. Et le script de la prise en main cède la place au parcours « Créer
-- une activité » : ses trois premières questions — le métier, les dossiers,
-- la première règle — ne se posent plus, celles qui attendaient une réponse
-- sont écartées. Les réponses déjà données restent dans l'historique.

CREATE TABLE "noted_inboxes" (
  "id" UUID NOT NULL,
  "account_id" UUID NOT NULL,
  "activity_id" UUID NOT NULL,
  "type" "ChannelType" NOT NULL,
  "value" TEXT NOT NULL,
  "position" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "noted_inboxes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "noted_inboxes_activity_id_type_value_key"
  ON "noted_inboxes"("activity_id", "type", "value");
CREATE INDEX "noted_inboxes_account_id_idx" ON "noted_inboxes"("account_id");

ALTER TABLE "noted_inboxes" ADD CONSTRAINT "noted_inboxes_account_id_fkey"
  FOREIGN KEY ("account_id") REFERENCES "accounts"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "noted_inboxes" ADD CONSTRAINT "noted_inboxes_activity_id_fkey"
  FOREIGN KEY ("activity_id") REFERENCES "activities"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

UPDATE "relvo_questions"
SET "status" = 'dismissed', "answered_at" = CURRENT_TIMESTAMP
WHERE "status" = 'open'
  AND "origin_step" IN (
    'prise-en-main/secteurs',
    'prise-en-main/domaines-typiques',
    'prise-en-main/premiere-instruction'
  );
