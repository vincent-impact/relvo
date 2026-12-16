-- L'adresse où un e-mail demande qu'on lui réponde (`Reply-To`), et son nom.
--
-- Jusqu'ici l'expéditeur venait de `From` seul : répondre « à l'expéditeur »
-- d'un e-mail de liste de diffusion ou d'un formulaire de contact visait
-- l'adresse qui l'avait relayé, pas la personne. Les deux colonnes ne sont
-- remplies que quand `Reply-To` diffère de l'expéditeur — nulles partout
-- ailleurs, et pour tout ce qui est entré avant elles.

ALTER TABLE "messages" ADD COLUMN "reply_to_raw" TEXT;
ALTER TABLE "messages" ADD COLUMN "reply_to_name" TEXT;
