-- LES INDEX DES CASCADES (PITFALLS #96). Retirer une messagerie efface ses
-- conversations et ses messages en cascade, et chaque ligne effacée fait
-- relire à la base ce qui la pointait : sans index sur la colonne qui pointe,
-- c'est la table entière, à chaque ligne. Additif : rien n'est modifié.

-- CreateIndex
CREATE INDEX "messages_conversation_id_idx" ON "messages"("conversation_id");
CREATE INDEX "messages_subject_id_idx" ON "messages"("subject_id");
CREATE INDEX "attachments_subject_id_idx" ON "attachments"("subject_id");
CREATE INDEX "tasks_message_id_idx" ON "tasks"("message_id");
CREATE INDEX "tasks_conversation_id_idx" ON "tasks"("conversation_id");
CREATE INDEX "tasks_subject_id_idx" ON "tasks"("subject_id");
CREATE INDEX "actions_message_id_idx" ON "actions"("message_id");
CREATE INDEX "actions_subject_id_idx" ON "actions"("subject_id");
CREATE INDEX "actions_task_id_idx" ON "actions"("task_id");
CREATE INDEX "event_logs_message_id_idx" ON "event_logs"("message_id");
CREATE INDEX "event_logs_subject_id_idx" ON "event_logs"("subject_id");
CREATE INDEX "event_logs_task_id_idx" ON "event_logs"("task_id");
CREATE INDEX "event_logs_action_id_idx" ON "event_logs"("action_id");
CREATE INDEX "knowledge_documents_origin_subject_id_idx" ON "knowledge_documents"("origin_subject_id");
CREATE INDEX "relvo_questions_subject_id_idx" ON "relvo_questions"("subject_id");
CREATE INDEX "relvo_questions_origin_subject_id_idx" ON "relvo_questions"("origin_subject_id");
