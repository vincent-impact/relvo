-- M31.9 — ce que la lecture en cinq questions écrit, et la preuve qu'elle garde.
-- Tout s'ajoute, rien ne change de comportement : la lecture n'est branchée
-- dans aucun pipeline, aucune de ces colonnes n'est écrite avant la bascule.
--
-- Sur le message : LA PREUVE DU RATTACHEMENT — par quel chemin il est entré
--   dans son sujet (`rattachement_chemin`) et ce qui le justifie, le lien cité
--   ou la chose commune nommée (`rattachement_preuve`). Elle remplace la
--   confiance de l'avis de tri. Un TRIGGER la fait suivre `subject_id` : quand
--   le sujet d'un message change sans qu'elle soit récrite — délié, rangé à la
--   main, sujet effacé —, elle s'efface.
--
-- Sur la conversation : DEPUIS QUAND court son actualité (`actualite_since`).
--   Un sujet qui reprend une actualité sans sujet emporte les messages arrivés
--   depuis.
--
-- Sur le sujet : « PROCHE DE » (`proche_de_id`) — le sujet voisin que la
--   lecture a trouvé à l'ouverture, sur un lien faible qui ne rattache pas.

-- CreateEnum
CREATE TYPE "RattachementChemin" AS ENUM ('continuite', 'precedent', 'fil', 'liaison', 'ouverture', 'actualite');

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "actualite_since" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "messages" ADD COLUMN     "rattachement_chemin" "RattachementChemin",
ADD COLUMN     "rattachement_preuve" TEXT;

-- AlterTable
ALTER TABLE "subjects" ADD COLUMN     "proche_de_id" UUID;

-- CreateIndex
CREATE INDEX "subjects_proche_de_id_idx" ON "subjects"("proche_de_id");

-- AddForeignKey
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_proche_de_id_fkey" FOREIGN KEY ("proche_de_id") REFERENCES "subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- La preuve suit le sujet du message. Elle n'est gardée que si la même
-- écriture la pose : toute autre écriture de `subject_id` — y compris le
-- `SET NULL` de la clé étrangère quand le sujet est effacé — l'efface.
CREATE FUNCTION "messages_rattachement"() RETURNS trigger AS $$
BEGIN
  IF NEW."subject_id" IS DISTINCT FROM OLD."subject_id"
     AND NEW."rattachement_chemin" IS NOT DISTINCT FROM OLD."rattachement_chemin"
     AND NEW."rattachement_preuve" IS NOT DISTINCT FROM OLD."rattachement_preuve" THEN
    NEW."rattachement_chemin" := NULL;
    NEW."rattachement_preuve" := NULL;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "messages_rattachement"
    BEFORE UPDATE OF "subject_id"
    ON "messages"
    FOR EACH ROW EXECUTE FUNCTION "messages_rattachement"();
