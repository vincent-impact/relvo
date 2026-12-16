-- M34.6 — les deux bornes de l'écoute, que plus rien ne lit ni n'écrit.
--
-- `subject_conversations.anchor_message_id` et `closing_message_id` disaient
-- où un sujet commençait et cessait d'écouter une conversation. L'appartenance
-- vit sur le message (`messages.subject_id`) ; un sujet est en cours sur une
-- conversation tant qu'il est ouvert. La ligne reste, comme inventaire.
--
-- ⚠️ ORDRE DE DÉPLOIEMENT : cette migration part APRÈS la version qui a retiré
-- ces champs du schéma Prisma. Tant que l'ancienne version sert, son client
-- nomme encore ces colonnes dans chaque lecture d'une ligne de liaison ; les
-- retirer sous elle la casserait le temps du build.

ALTER TABLE "subject_conversations" DROP CONSTRAINT "subject_conversations_anchor_message_id_fkey";

ALTER TABLE "subject_conversations" DROP CONSTRAINT "subject_conversations_closing_message_id_fkey";

ALTER TABLE "subject_conversations" DROP COLUMN "anchor_message_id",
DROP COLUMN "closing_message_id";
