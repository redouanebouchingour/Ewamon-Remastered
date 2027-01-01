-- Wonder Guard is no longer in the game (2027-01-01, content `.design/additions/retired.js`): it was too strong. Every save
-- that names it gets the ability its species keeps: creatures, eggs, nemeses, and the snapshots in camps and ghosts. Only
-- these four species ever had it. Battle history and shared replays are left as they were (as in 0049): a replay
-- re-simulates the battle that was fought.
UPDATE "creature_instances" SET "ability" = CASE "species_id" WHEN 'voidraith' THEN 'Levitate' WHEN 'yasprime' THEN 'Competitive' ELSE 'Regenerator' END WHERE "ability" = 'Wonder Guard';
--> statement-breakpoint
UPDATE "eggs" SET "ability" = CASE "species_id" WHEN 'voidraith' THEN 'Levitate' WHEN 'yasprime' THEN 'Competitive' ELSE 'Regenerator' END WHERE "ability" = 'Wonder Guard';
--> statement-breakpoint
UPDATE "nemeses" SET "ability" = CASE "species_id" WHEN 'voidraith' THEN 'Levitate' WHEN 'yasprime' THEN 'Competitive' ELSE 'Regenerator' END WHERE "ability" = 'Wonder Guard';
--> statement-breakpoint
UPDATE "camps" SET "guard" = (
  SELECT jsonb_agg(CASE WHEN c->>'ability' = 'Wonder Guard' THEN jsonb_set(c, '{ability}', CASE c->>'speciesId' WHEN 'voidraith' THEN '"Levitate"'::jsonb WHEN 'yasprime' THEN '"Competitive"'::jsonb ELSE '"Regenerator"'::jsonb END) ELSE c END ORDER BY n)
  FROM jsonb_array_elements("guard") WITH ORDINALITY AS t(c, n)
) WHERE "guard" @> '[{"ability":"Wonder Guard"}]'::jsonb;
--> statement-breakpoint
UPDATE "ghosts" SET "party" = (
  SELECT jsonb_agg(CASE WHEN c->>'ability' = 'Wonder Guard' THEN jsonb_set(c, '{ability}', CASE c->>'speciesId' WHEN 'voidraith' THEN '"Levitate"'::jsonb WHEN 'yasprime' THEN '"Competitive"'::jsonb ELSE '"Regenerator"'::jsonb END) ELSE c END ORDER BY n)
  FROM jsonb_array_elements("party") WITH ORDINALITY AS t(c, n)
) WHERE "party" @> '[{"ability":"Wonder Guard"}]'::jsonb;
