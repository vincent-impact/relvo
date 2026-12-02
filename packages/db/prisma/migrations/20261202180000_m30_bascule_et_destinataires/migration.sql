-- M30.1 et M30.2 — l'identité « une conversation par personne », posée ÉTEINTE.
-- Tout s'ajoute, rien ne change de comportement : aucun compte n'est basculé.
--
-- Sur le compte : LA BASCULE (`bascule_at`). Nulle pour tous à la migration —
--   chaque compte garde l'ancienne identité de ses conversations e-mail (objet +
--   ensemble exact des destinataires). Posée, ses e-mails se rangent par
--   personne ou par fil. Elle allume ensemble l'identité et la lecture (M31) :
--   une identité par personne lue par l'ancien pipeline ferait entrer tous les
--   e-mails d'une personne dans le sujet qui écoute sa conversation.
--
-- Sur le message : À QUI IL EST PARTI (`recipients_raw`), pour l'e-mail. Dans un
--   fil à plusieurs, une réponse à une seule personne reste dans le fil : sans
--   cette colonne, rien ne dirait plus à qui elle est partie. Vide pour les
--   messages déjà là — leur conversation d'aujourd'hui porte l'ensemble exact
--   de leurs destinataires, la reprise (M30.7) le lit là.

-- AlterTable
ALTER TABLE "accounts" ADD COLUMN     "bascule_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "messages" ADD COLUMN     "recipients_raw" TEXT[] DEFAULT ARRAY[]::TEXT[];
