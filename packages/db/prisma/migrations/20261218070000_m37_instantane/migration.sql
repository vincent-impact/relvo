-- M37.1 — L'INSTANTANÉ de l'organisation d'un compte, pris avant son passage
-- aux activités : l'arbre de ses dossiers, leurs instructions, ses boîtes, le
-- rattachement de chaque sujet et de chaque contact. Gardé, relisible : il
-- suffit à rejouer le rangement. La ligne garde aussi les ajustements décidés
-- pour ce compte, et le bilan du passage une fois appliqué.

CREATE TABLE "organisation_snapshots" (
  "id" UUID NOT NULL,
  "account_id" UUID NOT NULL,
  "data" JSONB NOT NULL,
  "adjustments" JSONB,
  "outcome" JSONB,
  "taken_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "applied_at" TIMESTAMP(3),

  CONSTRAINT "organisation_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "organisation_snapshots_account_id_taken_at_idx"
  ON "organisation_snapshots"("account_id", "taken_at");

ALTER TABLE "organisation_snapshots" ADD CONSTRAINT "organisation_snapshots_account_id_fkey"
  FOREIGN KEY ("account_id") REFERENCES "accounts"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
