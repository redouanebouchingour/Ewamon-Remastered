-- Bankai Sever is no longer in the game (2027-01-01, content `.design/additions/retired.js`): Bankaiser was drawn anew and
-- its signature move is Getsuga, with the same type, power, accuracy and PP. Every save that names the old move gets the
-- new one in the same slot with the PP it had left: creatures, the snapshots in camps and ghosts, eggs and nemeses.
-- Battle history and shared replays are left as they were (as in 0029): a replay re-simulates the battle that was fought.
UPDATE "creature_instances" SET "moves" = replace("moves"::text, '"Bankai Sever"', '"Getsuga"')::jsonb WHERE "moves"::text LIKE '%"Bankai Sever"%';
--> statement-breakpoint
UPDATE "camps" SET "guard" = replace("guard"::text, '"Bankai Sever"', '"Getsuga"')::jsonb WHERE "guard"::text LIKE '%"Bankai Sever"%';
--> statement-breakpoint
UPDATE "ghosts" SET "party" = replace("party"::text, '"Bankai Sever"', '"Getsuga"')::jsonb WHERE "party"::text LIKE '%"Bankai Sever"%';
--> statement-breakpoint
UPDATE "eggs" SET "moves" = replace("moves"::text, '"Bankai Sever"', '"Getsuga"')::jsonb WHERE "moves"::text LIKE '%"Bankai Sever"%';
--> statement-breakpoint
UPDATE "nemeses" SET "move" = 'Getsuga' WHERE "move" = 'Bankai Sever';
