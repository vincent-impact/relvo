-- M43.7 — LES INSTRUCTIONS QUI VALENT PARTOUT vivent hors de tout dossier et de
-- toute activité. « Général », qui les portait, disparaît quand un compte passe
-- aux activités : elles lui survivent, et s'écrivent sur la page de Relvo.
--
-- Additif : le domicile devient facultatif — un dossier, une activité, ou
-- AUCUN ; jamais les deux. Sans domicile, la ligne est une instruction : une
-- connaissance déposée garde le sien.

ALTER TABLE "knowledge_documents"
  DROP CONSTRAINT "knowledge_documents_un_domicile";

ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_un_domicile"
  CHECK ("folder_id" IS NULL OR "activity_id" IS NULL);

ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_partout_instruction"
  CHECK ("folder_id" IS NOT NULL OR "activity_id" IS NOT NULL OR "kind" = 'note');
