-- M30.3 et M30.4 — la fiche de la conversation, et la tâche qui porte sa
-- conversation. Tout s'ajoute, rien ne se retire : l'avis de tri
-- (`triage_*`, `noise_streak`) reste en place tant que l'ancien pipeline tourne.
--
-- M30.3 — sur la conversation :
--   · l'ACTUALITÉ, sa mémoire courte : un titre, un résumé, le sujet auquel
--     elle se rattache, sa date. Les bornes (60 et 200 caractères) sont tenues
--     par le domaine, pas par une contrainte. Un sujet effacé laisse
--     l'actualité sans sujet (SET NULL).
--   · la NATURE TENUE, posée par Relvo seul. Elle part de la nature du
--     dernier avis de tri, quand la conversation en porte un.
--
-- M30.4 — sur la tâche : sa CONVERSATION, celle du message qui l'a fait
-- naître. Elle la garde quand le message ou la conversation disparaissent
-- autrement (SET NULL : une tâche survit à la suppression d'une conversation,
-- comme aujourd'hui).

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "actualite_at" TIMESTAMP(3),
ADD COLUMN     "actualite_subject_id" UUID,
ADD COLUMN     "actualite_summary" TEXT,
ADD COLUMN     "actualite_title" TEXT,
ADD COLUMN     "nature" "TriageNature";

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "conversation_id" UUID;

-- CreateIndex
CREATE INDEX "conversations_actualite_subject_id_idx" ON "conversations"("actualite_subject_id");

-- CreateIndex
CREATE INDEX "tasks_account_id_conversation_id_status_idx" ON "tasks"("account_id", "conversation_id", "status");

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_actualite_subject_id_fkey" FOREIGN KEY ("actualite_subject_id") REFERENCES "subjects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- La nature tenue part de celle du dernier avis de tri. `updated_at` ne bouge
-- pas : rien n'est arrivé à la conversation.
UPDATE "conversations"
SET "nature" = "triage_nature"
WHERE "triage_nature" IS NOT NULL;

-- Les tâches existantes sont reliées à leur conversation par leur message, à
-- compte égal. Une tâche sans message — créée à la main, ou dont le message a
-- été effacé — reste sans conversation.
UPDATE "tasks" AS t
SET "conversation_id" = m."conversation_id"
FROM "messages" AS m
WHERE t."message_id" = m."id"
  AND t."account_id" = m."account_id";
