-- M46 — CE QUE RELVO A COMPRIS EN LISANT. À la fin de la lecture d'une boîte,
-- Relvo relit ce qu'il a trouvé et propose d'ajuster l'activité qu'elle sert :
-- des dossiers à ajouter ou à retirer, des mots à ajouter ou à retirer à son
-- métier. Sa proposition se garde sur la ligne de la lecture, une fois.
--
-- Additif : une colonne, nulle partout — aucune lecture passée n'en porte.

ALTER TABLE "channel_catchups" ADD COLUMN "analyse" JSONB;
