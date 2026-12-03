-- M32.7 — le brouillon d'une réponse peut naître d'une tâche que nul sujet ne
-- porte : l'action qui le garde n'exige plus de sujet. Ne fait qu'assouplir.
ALTER TABLE "actions" ALTER COLUMN "subject_id" DROP NOT NULL;
