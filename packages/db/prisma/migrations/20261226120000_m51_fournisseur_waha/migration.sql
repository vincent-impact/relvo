-- M51.5 — un troisième fournisseur derrière un canal : `waha`, le serveur
-- WhatsApp que l'organisation héberge. Il ne porte que la messagerie.
-- La contrainte se remplace : elle ne se modifie pas en place.
ALTER TABLE "channel_configs"
  DROP CONSTRAINT "channel_configs_provider_check";

ALTER TABLE "channel_configs"
  ADD CONSTRAINT "channel_configs_provider_check"
  CHECK ("provider" IN ('unipile', 'gmail', 'waha'));
