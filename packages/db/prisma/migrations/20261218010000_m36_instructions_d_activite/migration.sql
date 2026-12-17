-- M36.8 — LES INSTRUCTIONS SUR L'ACTIVITÉ. Une instruction est portée par une
-- activité ; celles qui valent partout restent sur « Général ».
--
-- Additif : une ligne a UN domicile — un dossier, ou une activité. Seule une
-- instruction vit sur une activité : le domicile des connaissances déposées
-- n'y est pas ouvert.

ALTER TABLE "knowledge_documents" ADD COLUMN "activity_id" UUID;
ALTER TABLE "knowledge_documents" ALTER COLUMN "folder_id" DROP NOT NULL;

ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_activity_id_fkey"
  FOREIGN KEY ("activity_id") REFERENCES "activities"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "knowledge_documents_account_id_activity_id_idx"
  ON "knowledge_documents"("account_id", "activity_id");

ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_un_domicile"
  CHECK (("folder_id" IS NULL) <> ("activity_id" IS NULL));

ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_instruction_d_activite"
  CHECK ("activity_id" IS NULL OR "kind" = 'note');
