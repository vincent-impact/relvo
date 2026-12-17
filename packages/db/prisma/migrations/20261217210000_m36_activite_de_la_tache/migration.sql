-- M36.4 — LA TÂCHE PORTE SON ACTIVITÉ, même sans sujet : celle de son sujet,
-- sinon celle qu'on lui donne.
--
-- Additif : nulle tant que le compte n'a aucune activité.

ALTER TABLE "tasks" ADD COLUMN "activity_id" UUID;

ALTER TABLE "tasks" ADD CONSTRAINT "tasks_activity_id_fkey"
  FOREIGN KEY ("activity_id") REFERENCES "activities"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "tasks_account_id_activity_id_idx" ON "tasks"("account_id", "activity_id");

-- La tâche d'un sujet a l'activité de ce sujet : la base la POSE, personne ne
-- la recopie. Une tâche sans sujet garde celle qu'on lui a donnée.
CREATE FUNCTION tasks_activite_du_sujet() RETURNS trigger AS $$
BEGIN
  IF NEW.subject_id IS NOT NULL THEN
    SELECT s.activity_id INTO NEW.activity_id FROM "subjects" s WHERE s.id = NEW.subject_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "tasks_activite_du_sujet"
  BEFORE INSERT OR UPDATE OF "subject_id", "activity_id" ON "tasks"
  FOR EACH ROW EXECUTE FUNCTION tasks_activite_du_sujet();

-- Un sujet qui change d'activité emmène ses tâches.
CREATE FUNCTION subjects_taches_suivent_l_activite() RETURNS trigger AS $$
BEGIN
  IF NEW.activity_id IS DISTINCT FROM OLD.activity_id THEN
    UPDATE "tasks" SET "activity_id" = NEW.activity_id
    WHERE "subject_id" = NEW.id AND "activity_id" IS DISTINCT FROM NEW.activity_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "subjects_taches_suivent_l_activite"
  AFTER UPDATE OF "activity_id" ON "subjects"
  FOR EACH ROW EXECUTE FUNCTION subjects_taches_suivent_l_activite();

-- Une tâche sans activité est impossible dès que le compte en a une. Vérifié à
-- la FIN de la transaction, comme pour un sujet.
CREATE FUNCTION tasks_activite_requise() RETURNS trigger AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "tasks" t
    WHERE t.id = NEW.id AND t.activity_id IS NULL
  ) AND EXISTS (
    SELECT 1 FROM "activities" a WHERE a.account_id = NEW.account_id
  ) THEN
    RAISE EXCEPTION 'tasks_activite_requise : la tâche % n''a pas d''activité, son compte en a', NEW.id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "tasks_activite_requise"
  AFTER INSERT OR UPDATE OF "activity_id", "subject_id" ON "tasks"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION tasks_activite_requise();
