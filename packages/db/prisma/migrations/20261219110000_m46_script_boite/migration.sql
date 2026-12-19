-- M46.5 — la boîte à lire se confie par le parcours « Relier une boîte e-mail »,
-- plus par une étape du script de prise en main. Les deux étapes encore
-- ouvertes — « la première boîte », « une autre boîte ? » — n'ont plus d'écran
-- où répondre : elles sont écartées, comme celles du métier et des dossiers
-- (M46.4). Rien d'autre ne bouge ; ce qui a été répondu reste dans l'historique.

UPDATE "relvo_questions"
SET "status" = 'dismissed',
    "answered_at" = CURRENT_TIMESTAMP
WHERE "status" = 'open'
  AND "origin_step" IN (
    'prise-en-main/premiere-boite',
    'prise-en-main/autre-boite'
  );
