-- ALLÈGEMENT — les étiquettes de sujet sont retirées.
--
-- Le registre (`labels`) n'a jamais été écrit par rien : la liste donnée au
-- modèle était vide, toute étiquette qu'il proposait était écartée, et la
-- colonne `subjects.labels` est restée vide partout. Le dossier est la seule
-- façon de classer un sujet.
--
-- ⚠️ ORDRE DE DÉPLOIEMENT : cette migration part APRÈS la version dont le
-- schéma Prisma ne nomme plus ni la table ni la colonne — le client de la
-- version qui sert nomme `subjects.labels` dans chaque lecture d'un sujet.

ALTER TABLE "subjects" DROP COLUMN "labels";

DROP TABLE "labels";

DROP TYPE "LabelOrigin";
DROP TYPE "LabelStatus";
