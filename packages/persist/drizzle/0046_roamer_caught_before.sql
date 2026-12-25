-- Whoever caught a season's roamer before everybody had a trail of their own (0038) has the catch only in "season_legends"
-- (one row a season: once caught it was gone for all). Without a trail that says so they would get a second one.
-- Every season, not only the running one: a past trail is never read, and this does not depend on the day it runs.
INSERT INTO "roamer_trails" ("player_id", "season", "caught_at", "at")
SELECT "player_id", "season", "caught_at", "caught_at" FROM "season_legends" WHERE "player_id" IS NOT NULL
ON CONFLICT ("player_id", "season") DO UPDATE SET "caught_at" = EXCLUDED."caught_at" WHERE "roamer_trails"."caught_at" IS NULL;
