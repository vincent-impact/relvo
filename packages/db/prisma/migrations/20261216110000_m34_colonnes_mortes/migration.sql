-- M34.6 — deux colonnes que plus rien ne lit ni n'écrit.
--
-- `conversations.group_read_until` : le repère de l'ancienne lecture du jour
-- des groupes. Celui de la lecture (`lecture_until`) l'a repris — migration
-- `20261216090000_m34_repere_des_groupes`.
-- `messages.folder_id` : le dossier posé sur un message à la réception. Le
-- dossier se pose sur le sujet, à son ouverture.
--
-- ⚠️ ORDRE DE DÉPLOIEMENT : cette migration part APRÈS la version qui a retiré
-- ces champs du schéma Prisma. Tant que l'ancienne version sert, son client
-- nomme encore ces colonnes dans chaque lecture d'une conversation ou d'un
-- message ; les retirer sous elle la casserait le temps du build.

ALTER TABLE "messages" DROP CONSTRAINT "messages_folder_id_fkey";

ALTER TABLE "conversations" DROP COLUMN "group_read_until";

ALTER TABLE "messages" DROP COLUMN "folder_id";
