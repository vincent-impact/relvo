-- M36.13 — LES CONNAISSANCES REJOIGNENT L'ACTIVITÉ, comme les instructions.
-- La vérification qui réservait l'activité aux seules instructions tombe : le
-- domicile est tranché.

ALTER TABLE "knowledge_documents"
  DROP CONSTRAINT "knowledge_documents_instruction_d_activite";
