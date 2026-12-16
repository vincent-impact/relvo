-- M34.6 — LE REPÈRE D'UN GROUPE EST CELUI DE LA LECTURE, et lui seul.
--
-- Un groupe se lit depuis `lecture_until`. Un groupe que la lecture n'a pas
-- encore lu reprend ici le repère que l'ancienne chaîne lui avait laissé — sa
-- dernière lecture du jour (`group_read_until`), sinon la date de son avis
-- (`triaged_at`) : sa prochaine lecture part de là, pas du début du fil.
--
-- Rien n'est retiré ici. `group_read_until` part dans une migration à part,
-- APRÈS cette version : tant que l'ancienne sert, son client nomme la colonne.

UPDATE "conversations"
SET "lecture_until" = COALESCE("group_read_until", "triaged_at")
WHERE "type" = 'whatsapp_group'
  AND "lecture_until" IS NULL
  AND COALESCE("group_read_until", "triaged_at") IS NOT NULL;
