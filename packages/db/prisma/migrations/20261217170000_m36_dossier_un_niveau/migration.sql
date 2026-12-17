-- M36.2 — LE DOSSIER À UN NIVEAU : un dossier appartient à une ACTIVITÉ, et
-- alors il n'a pas de père — il ne contient que des sujets.
--
-- Additif : l'ancien arbre (un père, trois niveaux — M23) vit tant que son
-- compte n'est pas passé aux activités. Un dossier est donc soit dans l'arbre
-- (un père, pas d'activité), soit dans une activité (une activité, pas de
-- père) ; « Général » reste la racine de l'arbre.

ALTER TABLE "folders" ADD COLUMN "activity_id" UUID;

ALTER TABLE "folders" ADD CONSTRAINT "folders_activity_id_fkey"
  FOREIGN KEY ("activity_id") REFERENCES "activities"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- Un nom de dossier par activité : deux activités peuvent avoir chacune leur
-- « Clients ».
CREATE UNIQUE INDEX "folders_activity_id_slug_key" ON "folders"("activity_id", "slug");

-- Un dossier est rangé quelque part : dans l'arbre, ou dans une activité.
ALTER TABLE "folders" DROP CONSTRAINT "folders_parent_requis";
ALTER TABLE "folders" ADD CONSTRAINT "folders_parent_requis"
  CHECK ("is_default" OR "parent_id" IS NOT NULL OR "activity_id" IS NOT NULL);

-- Un dossier d'une activité n'a pas de père, et n'est pas « Général ».
ALTER TABLE "folders" ADD CONSTRAINT "folders_un_niveau"
  CHECK ("activity_id" IS NULL OR ("parent_id" IS NULL AND NOT "is_default"));

-- … et il n'a pas de fils : la règle croise deux lignes, c'est donc un
-- trigger. Refusé : ranger un dossier SOUS un dossier d'activité ; donner une
-- activité à un dossier qui a des fils.
CREATE FUNCTION folders_un_niveau_dans_l_arbre() RETURNS trigger AS $$
BEGIN
  IF NEW.parent_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM "folders" p
    WHERE p.id = NEW.parent_id AND p.activity_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'folders_un_niveau_dans_l_arbre : le dossier % appartient à une activité, il ne contient que des sujets', NEW.parent_id
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.activity_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM "folders" f WHERE f.parent_id = NEW.id
  ) THEN
    RAISE EXCEPTION 'folders_un_niveau_dans_l_arbre : le dossier % a des dossiers, il ne peut pas entrer dans une activité', NEW.id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "folders_un_niveau_dans_l_arbre"
  BEFORE INSERT OR UPDATE OF "parent_id", "activity_id" ON "folders"
  FOR EACH ROW EXECUTE FUNCTION folders_un_niveau_dans_l_arbre();
