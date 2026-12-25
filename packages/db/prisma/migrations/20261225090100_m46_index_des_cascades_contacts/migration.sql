-- LES INDEX DES CASCADES, suite (PITFALLS #96) : ce qui pointe un contact —
-- supprimer une activité efface les siens en nombre. Additif.

-- CreateIndex
CREATE INDEX "messages_sender_contact_id_idx" ON "messages"("sender_contact_id");
CREATE INDEX "messages_recipient_contact_id_idx" ON "messages"("recipient_contact_id");
CREATE INDEX "event_logs_contact_id_idx" ON "event_logs"("contact_id");
CREATE INDEX "conversations_contact_id_idx" ON "conversations"("contact_id");
CREATE INDEX "relvo_questions_contact_id_idx" ON "relvo_questions"("contact_id");
