-- M36.3 — LE SUJET PORTE SON ACTIVITÉ. Son dossier reste facultatif, et
-- appartient à la même activité.
--
-- Additif : la colonne est nulle tant que le compte n'a aucune activité — un
-- compte d'avant les activités, jusqu'à son passage. Dès qu'il en a une, un
-- sujet sans activité est refusé.

ALTER TABLE "subjects" ADD COLUMN "activity_id" UUID;

ALTER TABLE "subjects" ADD CONSTRAINT "subjects_activity_id_fkey"
  FOREIGN KEY ("activity_id") REFERENCES "activities"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "subjects_account_id_activity_id_idx" ON "subjects"("account_id", "activity_id");

-- Le dossier d'un sujet est de SON activité. Vaut dans les deux mondes : un
-- sujet sans activité ne se range que dans un dossier de l'ancien arbre, un
-- sujet d'une activité que dans un dossier de cette activité.
CREATE FUNCTION subjects_dossier_de_l_activite() RETURNS trigger AS $$
DECLARE
  du_dossier UUID;
BEGIN
  IF NEW.folder_id IS NOT NULL THEN
    SELECT f.activity_id INTO du_dossier FROM "folders" f WHERE f.id = NEW.folder_id;
    IF du_dossier IS DISTINCT FROM NEW.activity_id THEN
      RAISE EXCEPTION 'subjects_dossier_de_l_activite : le dossier % n''appartient pas à l''activité du sujet', NEW.folder_id
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "subjects_dossier_de_l_activite"
  BEFORE INSERT OR UPDATE OF "folder_id", "activity_id" ON "subjects"
  FOR EACH ROW EXECUTE FUNCTION subjects_dossier_de_l_activite();

-- Un dossier qui change d'activité emmène ses sujets : la cohérence ne dépend
-- pas du code qui déplace le dossier.
CREATE FUNCTION folders_sujets_suivent_l_activite() RETURNS trigger AS $$
BEGIN
  IF NEW.activity_id IS DISTINCT FROM OLD.activity_id THEN
    UPDATE "subjects" SET "activity_id" = NEW.activity_id
    WHERE "folder_id" = NEW.id AND "activity_id" IS DISTINCT FROM NEW.activity_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "folders_sujets_suivent_l_activite"
  AFTER UPDATE OF "activity_id" ON "folders"
  FOR EACH ROW EXECUTE FUNCTION folders_sujets_suivent_l_activite();

-- Un sujet sans activité est impossible dès que le compte en a une. Vérifié à
-- la FIN de la transaction : le passage d'un compte aux activités crée les
-- activités puis y range ses sujets, d'un seul tenant.
CREATE FUNCTION subjects_activite_requise() RETURNS trigger AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "subjects" s
    WHERE s.id = NEW.id AND s.activity_id IS NULL
  ) AND EXISTS (
    SELECT 1 FROM "activities" a WHERE a.account_id = NEW.account_id
  ) THEN
    RAISE EXCEPTION 'subjects_activite_requise : le sujet % n''a pas d''activité, son compte en a', NEW.id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "subjects_activite_requise"
  AFTER INSERT OR UPDATE OF "activity_id" ON "subjects"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION subjects_activite_requise();
