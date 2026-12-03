-- M30.5 — une conversation déliée d'un sujet n'y revient plus d'elle-même :
-- elle retient les sujets dont le dirigeant l'a sortie. Ne fait qu'ajouter.
ALTER TABLE "conversations" ADD COLUMN "sujets_delies" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];
