-- M37 — LE COMPTE QUI ATTEND SON PASSAGE. Entre le déploiement des activités et
-- le passage d'un compte, ce compte n'a aucune activité : l'application lui
-- proposerait d'en créer une. S'il le faisait, ses sujets d'avant resteraient
-- sans activité et sa carte ne pourrait plus être jouée (`migrerLeCompte`
-- refuse un compte qui a des activités et encore l'ancien arbre).
--
-- Additif. La marque se pose ICI, une fois : sur un compte qui n'a aucune
-- activité, qui a encore un dossier de l'ancien arbre, et qui porte de la
-- matière — un sujet, une tâche, ou un dossier autre que « Général ». Un
-- compte vide n'attend rien ; un compte né après ne la reçoit jamais. Le
-- passage la lève.

ALTER TABLE "accounts" ADD COLUMN "passage_pending" BOOLEAN NOT NULL DEFAULT false;

UPDATE "accounts" a SET "passage_pending" = true
WHERE NOT EXISTS (SELECT 1 FROM "activities" x WHERE x."account_id" = a."id")
  AND EXISTS (
    SELECT 1 FROM "folders" f
    WHERE f."account_id" = a."id" AND f."activity_id" IS NULL
  )
  AND (
    EXISTS (SELECT 1 FROM "subjects" s WHERE s."account_id" = a."id")
    OR EXISTS (SELECT 1 FROM "tasks" t WHERE t."account_id" = a."id")
    OR EXISTS (
      SELECT 1 FROM "folders" f
      WHERE f."account_id" = a."id" AND f."activity_id" IS NULL AND f."is_default" = false
    )
  );
