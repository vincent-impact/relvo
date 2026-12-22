-- M37 — LE COMPTE QUI ATTEND SON PASSAGE. Entre le déploiement des activités et
-- le passage d'un compte, ce compte n'a aucune activité : l'application lui
-- proposerait d'en créer une. S'il le faisait, sa carte ne pourrait plus être
-- jouée (`migrerLeCompte` refuse un compte qui a des activités et encore
-- l'ancien arbre).
--
-- Additif. La marque se pose ICI, une fois, sur TOUS les comptes d'avant les
-- activités, sans exception — un compte vide comme un compte chargé : celui qui
-- n'a aucune activité et encore un dossier de l'ancien arbre, « Général »
-- compris. Un compte né après ne la reçoit jamais. Le passage la lève.

ALTER TABLE "accounts" ADD COLUMN "passage_pending" BOOLEAN NOT NULL DEFAULT false;

UPDATE "accounts" a SET "passage_pending" = true
WHERE NOT EXISTS (SELECT 1 FROM "activities" x WHERE x."account_id" = a."id")
  AND EXISTS (
    SELECT 1 FROM "folders" f
    WHERE f."account_id" = a."id" AND f."activity_id" IS NULL
  );
