-- M37.10, M49.8 — L'ANCIEN ARBRE QUITTE LA BASE, avec ce que plus rien ne lit.
--
-- Avant les activités, les dossiers d'un compte formaient un arbre : un père,
-- une couleur et une description par dossier, une racine « Général », un
-- dossier habituel par contact, des dossiers cités par une boîte, une marque
-- sur le compte qui attendait son passage. Tous les comptes sont passés, et
-- la version en service ne lit ni n'écrit plus rien de tout cela.
--
-- ⚠️ ORDRE DE DÉPLOIEMENT : cette migration part APRÈS la version qui a cessé
-- de nommer ces colonnes (elles y étaient ignorées du client). Tant que la
-- version d'avant sert, son client les nomme dans chaque lecture d'un dossier,
-- d'un contact, d'un canal, d'un compte ou d'un sujet ; les retirer sous elle
-- la casserait le temps du build.

-- ── 0. La garde ──────────────────────────────────────────────────────────
-- Une connaissance DÉPOSÉE (un fichier) a toujours un domicile
-- (`knowledge_documents_partout_instruction`) : celle qu'un dossier sans
-- activité porterait encore ne peut pas « valoir partout », et l'effacer
-- effacerait son fichier. Aucune n'est attendue — le dépôt n'a plus d'écran
-- depuis les activités. S'il y en a une, on s'arrête avant d'avoir rien touché.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "knowledge_documents" k
    JOIN "folders" f ON f."id" = k."folder_id"
    WHERE f."activity_id" IS NULL AND k."kind" <> 'note'
  ) THEN
    RAISE EXCEPTION 'm37_retrait_de_l_ancien_arbre : un dossier sans activité porte encore une connaissance déposée — la ranger sur une activité avant de retirer l''arbre';
  END IF;
END $$;

-- ── 1. Ce que portait un dossier sans activité ───────────────────────────
-- Le « Général » d'un compte né avant ce retrait, et ce qu'un tel compte a pu
-- faire créer dans l'arbre tant qu'il n'avait pas d'activité.
--
-- Ses instructions valaient partout : elles n'ont plus de dossier, et le
-- valent toujours. (Sans cela, la suppression du dossier les emporterait.)
UPDATE "knowledge_documents" k
SET "folder_id" = NULL
FROM "folders" f
WHERE f."id" = k."folder_id" AND f."activity_id" IS NULL;

-- Ses sujets redeviennent « sans dossier » : rien n'est effacé.
UPDATE "subjects" s
SET "folder_id" = NULL
FROM "folders" f
WHERE f."id" = s."folder_id" AND f."activity_id" IS NULL;

-- ── 2. L'arbre : ses règles, puis ses dossiers ───────────────────────────
DROP TRIGGER "folders_un_niveau_dans_l_arbre" ON "folders";
DROP FUNCTION folders_un_niveau_dans_l_arbre();
ALTER TABLE "folders" DROP CONSTRAINT "folders_un_niveau";
ALTER TABLE "folders" DROP CONSTRAINT "folders_parent_requis";
ALTER TABLE "folders" DROP CONSTRAINT "folders_parent_id_fkey";
ALTER TABLE "contacts" DROP CONSTRAINT "contacts_default_folder_id_fkey";
DROP INDEX "folders_account_id_parent_id_slug_key";
DROP INDEX "folders_parent_id_idx";

-- Un dossier est celui d'une activité : ce qui n'en a pas part. Les questions
-- de Relvo qui tenaient à l'un d'eux tombent avec lui, par leur clé.
DELETE FROM "folders" WHERE "activity_id" IS NULL;

ALTER TABLE "folders"
  DROP COLUMN "color",
  DROP COLUMN "description",
  DROP COLUMN "is_default",
  DROP COLUMN "parent_id",
  ALTER COLUMN "activity_id" SET NOT NULL;

-- ── 3. Ce qui pointait l'arbre ───────────────────────────────────────────
ALTER TABLE "contacts" DROP COLUMN "default_folder_id";
ALTER TABLE "channels" DROP COLUMN "folder_ids";

-- La marque du compte qui attendait son passage, et — M49.8 — la trace des
-- diapositives de bienvenue, que l'état des parcours a reprise.
ALTER TABLE "accounts"
  DROP COLUMN "passage_pending",
  DROP COLUMN "welcome_seen_at";

-- ── 4. Le sujet : ce que plus rien ne lit (M49.8) ────────────────────────
-- Le vecteur plein texte et son déclencheur — aucune requête ne l'interroge —,
-- puis la situation en quatre champs, dont il ne reste que l'attente
-- (`situation_waiting_for`).
DROP TRIGGER "subjects_search_vector" ON "subjects";
DROP FUNCTION "subjects_search_vector"();
DROP INDEX "subjects_search_vector_idx";

ALTER TABLE "subjects"
  DROP COLUMN "search_vector",
  DROP COLUMN "situation_deadline",
  DROP COLUMN "situation_next_step",
  DROP COLUMN "situation_updated_at",
  DROP COLUMN "situation_where";
