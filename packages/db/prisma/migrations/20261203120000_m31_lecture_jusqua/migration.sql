-- M31.10 — le branchement de la lecture, posé ÉTEINT : aucun compte n'est
-- basculé, rien n'écrit cette colonne.
--
-- Sur la conversation : JUSQU'OÙ LA LECTURE A LU (`lecture_until`) — la date
--   de création du dernier message que la lecture en cinq questions a lu. Sur
--   la messagerie, les messages arrivés après sont ceux de la prochaine
--   lecture : une salve se lit une fois.

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "lecture_until" TIMESTAMP(3);
