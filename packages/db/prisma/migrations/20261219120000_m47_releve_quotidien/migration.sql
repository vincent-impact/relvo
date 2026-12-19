-- M47.1 — LE RELEVÉ QUOTIDIEN : ce que le Bilan compte, par compte et par jour
-- de Paris. Des nombres seuls. Le nettoyage efface tâches, sujets et messages
-- au bout de trente jours ; le relevé reste, et c'est lui qui laisse lire six
-- semaines d'élan et « depuis toujours ».
--
-- Additif. Les quatre compteurs des tâches et des sujets sont tenus par la
-- base (déclencheurs) : une quinzaine de gestes créent, cochent, rouvrent,
-- retirent, fusionnent — aucun ne peut oublier le relevé. Les trois compteurs
-- de Relvo (lu, lu sans tâche, réponse préparée) sont notés par son geste.

CREATE TABLE "daily_tallies" (
  "account_id" UUID NOT NULL,
  "day" DATE NOT NULL,
  "tasks_arrived" INTEGER NOT NULL DEFAULT 0,
  "tasks_done" INTEGER NOT NULL DEFAULT 0,
  "subjects_opened" INTEGER NOT NULL DEFAULT 0,
  "subjects_finished" INTEGER NOT NULL DEFAULT 0,
  "messages_read" INTEGER NOT NULL DEFAULT 0,
  "messages_quiet" INTEGER NOT NULL DEFAULT 0,
  "replies_prepared" INTEGER NOT NULL DEFAULT 0,
  "late_at_week_end" INTEGER,

  CONSTRAINT "daily_tallies_pkey" PRIMARY KEY ("account_id", "day")
);

ALTER TABLE "daily_tallies" ADD CONSTRAINT "daily_tallies_account_id_fkey"
  FOREIGN KEY ("account_id") REFERENCES "accounts"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Le jour de Paris d'un instant stocké en UTC (`temps.ts` côté application).
CREATE FUNCTION relvo_jour_paris(instant TIMESTAMP) RETURNS DATE AS $$
  SELECT (instant AT TIME ZONE 'UTC' AT TIME ZONE 'Europe/Paris')::date;
$$ LANGUAGE sql STABLE;

-- Ajoute ou retire UN à un compteur du jour. Ajouter crée la ligne au besoin ;
-- retirer ne crée jamais rien et ne descend pas sous zéro — c'est aussi ce qui
-- laisse un compte s'effacer : pendant la cascade, on ne touche qu'à ce qui
-- existe encore.
CREATE FUNCTION daily_tallies_noter(compte UUID, instant TIMESTAMP, colonne TEXT, delta INTEGER)
RETURNS void AS $$
DECLARE
  jour DATE := relvo_jour_paris(instant);
BEGIN
  IF instant IS NULL OR delta = 0 THEN
    RETURN;
  END IF;
  IF delta > 0 THEN
    EXECUTE format(
      'INSERT INTO daily_tallies (account_id, day, %1$I) VALUES ($1, $2, $3)
       ON CONFLICT (account_id, day) DO UPDATE SET %1$I = daily_tallies.%1$I + $3',
      colonne
    ) USING compte, jour, delta;
  ELSE
    EXECUTE format(
      'UPDATE daily_tallies SET %1$I = GREATEST(0, %1$I + $3)
       WHERE account_id = $1 AND day = $2',
      colonne
    ) USING compte, jour, delta;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Une tâche ARRIVE le jour où elle naît, tant qu'elle n'est pas retirée ; elle
-- est FAITE le jour où on la coche, tant qu'elle le reste. Une tâche faite qui
-- s'efface — avec son sujet, trente jours après — reste faite, et arrivée.
CREATE FUNCTION tasks_releve() RETURNS trigger AS $$
DECLARE
  avant_arrivee BOOLEAN := false;
  apres_arrivee BOOLEAN := false;
  avant_faite TIMESTAMP := NULL;
  apres_faite TIMESTAMP := NULL;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status = 'open' THEN
      PERFORM daily_tallies_noter(OLD.account_id, OLD.created_at, 'tasks_arrived', -1);
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    avant_arrivee := OLD.status <> 'deleted';
    IF OLD.status = 'done' THEN avant_faite := OLD.completed_at; END IF;
  END IF;
  apres_arrivee := NEW.status <> 'deleted';
  IF NEW.status = 'done' THEN apres_faite := NEW.completed_at; END IF;

  IF avant_arrivee AND NOT apres_arrivee THEN
    PERFORM daily_tallies_noter(NEW.account_id, NEW.created_at, 'tasks_arrived', -1);
  ELSIF apres_arrivee AND NOT avant_arrivee THEN
    PERFORM daily_tallies_noter(NEW.account_id, NEW.created_at, 'tasks_arrived', 1);
  END IF;

  IF avant_faite IS DISTINCT FROM apres_faite THEN
    PERFORM daily_tallies_noter(NEW.account_id, avant_faite, 'tasks_done', -1);
    PERFORM daily_tallies_noter(NEW.account_id, apres_faite, 'tasks_done', 1);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "tasks_releve"
  AFTER INSERT OR DELETE OR UPDATE OF "status", "completed_at" ON "tasks"
  FOR EACH ROW EXECUTE FUNCTION tasks_releve();

-- Un sujet est OUVERT le jour où il s'ouvre, tant qu'il n'est pas à la
-- corbeille ; TERMINÉ le jour où on le termine, tant qu'il le reste. Un sujet
-- en cours qui disparaît — absorbé par une fusion — n'est pas arrivé ; un
-- sujet terminé qui s'efface reste terminé.
CREATE FUNCTION subjects_releve() RETURNS trigger AS $$
DECLARE
  avant_ouvert BOOLEAN := false;
  apres_ouvert BOOLEAN := false;
  avant_termine TIMESTAMP := NULL;
  apres_termine TIMESTAMP := NULL;
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status = 'open' THEN
      PERFORM daily_tallies_noter(OLD.account_id, OLD.opened_at, 'subjects_opened', -1);
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    avant_ouvert := OLD.status <> 'closed';
    IF OLD.status = 'validated' THEN
      avant_termine := COALESCE(OLD.resolved_at, OLD.closed_at);
    END IF;
  END IF;
  apres_ouvert := NEW.status <> 'closed';
  IF NEW.status = 'validated' THEN
    apres_termine := COALESCE(NEW.resolved_at, NEW.closed_at);
  END IF;

  IF avant_ouvert AND NOT apres_ouvert THEN
    PERFORM daily_tallies_noter(NEW.account_id, NEW.opened_at, 'subjects_opened', -1);
  ELSIF apres_ouvert AND NOT avant_ouvert THEN
    PERFORM daily_tallies_noter(NEW.account_id, NEW.opened_at, 'subjects_opened', 1);
  END IF;

  IF avant_termine IS DISTINCT FROM apres_termine THEN
    PERFORM daily_tallies_noter(NEW.account_id, avant_termine, 'subjects_finished', -1);
    PERFORM daily_tallies_noter(NEW.account_id, apres_termine, 'subjects_finished', 1);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "subjects_releve"
  AFTER INSERT OR DELETE OR UPDATE OF "status", "resolved_at", "closed_at" ON "subjects"
  FOR EACH ROW EXECUTE FUNCTION subjects_releve();

-- ── LA REPRISE : le relevé repart de ce que la base tient encore ──
-- Les tâches et les sujets, par les mêmes règles que les déclencheurs.

INSERT INTO "daily_tallies" ("account_id", "day", "tasks_arrived")
SELECT "account_id", relvo_jour_paris("created_at"), count(*)
FROM "tasks" WHERE "status" <> 'deleted'
GROUP BY 1, 2
ON CONFLICT ("account_id", "day") DO UPDATE SET "tasks_arrived" = EXCLUDED."tasks_arrived";

INSERT INTO "daily_tallies" ("account_id", "day", "tasks_done")
SELECT "account_id", relvo_jour_paris("completed_at"), count(*)
FROM "tasks" WHERE "status" = 'done' AND "completed_at" IS NOT NULL
GROUP BY 1, 2
ON CONFLICT ("account_id", "day") DO UPDATE SET "tasks_done" = EXCLUDED."tasks_done";

INSERT INTO "daily_tallies" ("account_id", "day", "subjects_opened")
SELECT "account_id", relvo_jour_paris("opened_at"), count(*)
FROM "subjects" WHERE "status" <> 'closed'
GROUP BY 1, 2
ON CONFLICT ("account_id", "day") DO UPDATE SET "subjects_opened" = EXCLUDED."subjects_opened";

INSERT INTO "daily_tallies" ("account_id", "day", "subjects_finished")
SELECT "account_id", relvo_jour_paris(COALESCE("resolved_at", "closed_at")), count(*)
FROM "subjects"
WHERE "status" = 'validated' AND COALESCE("resolved_at", "closed_at") IS NOT NULL
GROUP BY 1, 2
ON CONFLICT ("account_id", "day") DO UPDATE SET "subjects_finished" = EXCLUDED."subjects_finished";

-- Ce que Relvo a lu, d'après le journal de ses lectures : les messages de
-- chaque lecture — ceux qu'on a écrits soi-même écartés tant que le message
-- existe encore —, et parmi eux ceux qui n'ont donné aucune tâche.
WITH lectures AS (
  SELECT
    e."account_id",
    relvo_jour_paris(e."created_at") AS jour,
    (
      SELECT count(*)
      FROM jsonb_array_elements_text(e."metadata" -> 'messageIds') AS lu(id)
      LEFT JOIN "messages" m ON m."id"::text = lu.id
      WHERE m."id" IS NULL OR m."direction" = 'incoming'
    )::int AS lus,
    CASE
      WHEN jsonb_typeof(e."metadata" -> 'taskIds') = 'array'
        THEN jsonb_array_length(e."metadata" -> 'taskIds')
      ELSE 0
    END AS taches
  FROM "event_logs" e
  WHERE e."event_type" = 'lecture_appliquee'
    AND jsonb_typeof(e."metadata" -> 'messageIds') = 'array'
)
INSERT INTO "daily_tallies" ("account_id", "day", "messages_read", "messages_quiet")
SELECT "account_id", jour, sum(lus), sum(GREATEST(0, lus - taches))
FROM lectures
GROUP BY 1, 2
ON CONFLICT ("account_id", "day") DO UPDATE SET
  "messages_read" = EXCLUDED."messages_read",
  "messages_quiet" = EXCLUDED."messages_quiet";

INSERT INTO "daily_tallies" ("account_id", "day", "replies_prepared")
SELECT "account_id", relvo_jour_paris("created_at"), count(*)
FROM "event_logs" WHERE "event_type" = 'action_draft_prepared'
GROUP BY 1, 2
ON CONFLICT ("account_id", "day") DO UPDATE SET "replies_prepared" = EXCLUDED."replies_prepared";
