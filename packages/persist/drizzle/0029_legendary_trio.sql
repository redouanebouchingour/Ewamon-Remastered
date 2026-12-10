-- The legendary trio of Body, Mind and Soul (2026-12-10, content `.design/additions/retired.js`): Galaxion, Voltaura and
-- Glacinid are no longer in the game. Every save that still names one is remapped, so no read meets an unknown id:
--   galaxion -> necrion, voltaura -> vespera, glacinid -> titanox (each took the retired one's static slot).
-- A remapped creature keeps its id, level, exp, nickname, item and the rest, and takes the new species' one ability,
-- its moves at its level (content's learnset as of this migration; server `movesAtLevel`: the last four distinct moves
-- learnable at or below the level), so its retired signature (Cosmic Pyre, Sparking Grace, Aurora Requiem) is gone,
-- and the new species' full hp (core `calcMaxHp`: floor(base * level / 50) + level + 20).
-- The old static flags and the statics achievement's old objective rows are dropped: the new statics open on
-- `flag:holds_loosed` (story beat 29) for everyone. A season roamer record names the season's roamer under the new
-- order (content `roamerOf`: voltaura -> raikitsune, glacinid -> hyoryu). Battle history and shared replays are left
-- as they were: a replay re-simulates the battle, and a remapped battler would not replay it.
CREATE TABLE "ewa_trio_map" (
	"old" varchar(32) PRIMARY KEY NOT NULL,
	"new" varchar(32) NOT NULL,
	"ability" varchar(32) NOT NULL,
	"new_name" varchar(32) NOT NULL,
	"base_hp" integer NOT NULL,
	"roamer" varchar(32)
);
--> statement-breakpoint
INSERT INTO "ewa_trio_map" ("old", "new", "ability", "new_name", "base_hp", "roamer") VALUES
	('galaxion', 'necrion', 'Last Name', 'Necrion', 145, NULL),
	('voltaura', 'vespera', 'Halo Sight', 'Vespera', 120, 'raikitsune'),
	('glacinid', 'titanox', 'Unchained', 'Titanox', 150, 'hyoryu');
--> statement-breakpoint
CREATE TABLE "ewa_trio_learn" (
	"species" varchar(32) NOT NULL,
	"ord" integer NOT NULL,
	"move" varchar(48) NOT NULL,
	"level" integer NOT NULL,
	"pp" integer NOT NULL
);
--> statement-breakpoint
INSERT INTO "ewa_trio_learn" ("species", "ord", "move", "level", "pp") VALUES
	('titanox', 0, 'Mach Punch', 1, 30),
	('titanox', 1, 'Iron Fist', 1, 10),
	('titanox', 2, 'Knockout Blow', 1, 5),
	('titanox', 3, 'Prime Uppercut', 6, 5),
	('titanox', 4, 'Champion Punch', 12, 10),
	('titanox', 5, 'Eclipse Void', 18, 5),
	('titanox', 6, 'Bulk Up', 27, 20),
	('titanox', 7, 'Starfall', 33, 10),
	('titanox', 8, 'Close Combat', 39, 5),
	('titanox', 9, 'Chainbreaker', 39, 5),
	('vespera', 0, 'Comet Tap', 1, 30),
	('vespera', 1, 'Brain Pulse', 1, 10),
	('vespera', 2, 'Extrasensory', 1, 20),
	('vespera', 3, 'Mind Crush', 6, 10),
	('vespera', 4, 'Shadow Ball', 12, 15),
	('vespera', 5, 'Eclipse Void', 18, 5),
	('vespera', 6, 'Calm Mind', 27, 20),
	('vespera', 7, 'Starfall', 33, 10),
	('vespera', 8, 'Future Sight', 39, 10),
	('vespera', 9, 'Fourfold Halo', 39, 5),
	('necrion', 0, 'Hex', 1, 10),
	('necrion', 1, 'Ghost Mist', 1, 20),
	('necrion', 2, 'Phantom Strike', 1, 10),
	('necrion', 3, 'Shadow Ball', 6, 15),
	('necrion', 4, 'Ghost Flame', 12, 15),
	('necrion', 5, 'Starfall', 18, 10),
	('necrion', 6, 'Shadow Sneak', 27, 30),
	('necrion', 7, 'Eclipse Void', 33, 5),
	('necrion', 8, 'Poltergeist', 39, 5),
	('necrion', 9, 'Soulchain', 39, 5);
--> statement-breakpoint
CREATE FUNCTION "ewa_trio_moves"("sp" text, "lvl" integer) RETURNS jsonb LANGUAGE sql STABLE AS $$
	SELECT jsonb_agg(jsonb_build_object('id', m."move", 'pp', m."pp", 'ppMax', m."pp") ORDER BY m."last")
	FROM (
		SELECT "move", "pp", max("ord") AS "last" FROM "ewa_trio_learn" WHERE "species" = "sp" AND "level" <= "lvl"
		GROUP BY "move", "pp" ORDER BY "last" DESC LIMIT 4
	) m
$$;
--> statement-breakpoint
-- one creature snapshot (a camp guard, a ghost's party): remapped as a creature row is
CREATE FUNCTION "ewa_trio_creature"("c" jsonb) RETURNS jsonb LANGUAGE sql STABLE AS $$
	SELECT COALESCE(
		(SELECT "c" || jsonb_build_object('speciesId', t."new", 'ability', t."ability", 'moves', "ewa_trio_moves"(t."new", ("c"->>'level')::integer),
			'hp', (t."base_hp" * ("c"->>'level')::integer) / 50 + ("c"->>'level')::integer + 20)
		 FROM "ewa_trio_map" t WHERE t."old" = "c"->>'speciesId'),
		"c")
$$;
--> statement-breakpoint
-- an array of objects with a `speciesId` (rival teams, journal facts, egg parents, trade summaries): the id only
CREATE FUNCTION "ewa_trio_ids"("arr" jsonb) RETURNS jsonb LANGUAGE sql STABLE AS $$
	SELECT COALESCE(jsonb_agg(CASE WHEN t."new" IS NULL THEN e ELSE e || jsonb_build_object('speciesId', t."new") END ORDER BY i), '[]'::jsonb)
	FROM jsonb_array_elements("arr") WITH ORDINALITY AS a(e, i) LEFT JOIN "ewa_trio_map" t ON t."old" = e->>'speciesId'
$$;
--> statement-breakpoint
UPDATE "creature_instances" c SET "species_id" = t."new", "ability" = t."ability", "moves" = "ewa_trio_moves"(t."new", c."level"),
	"hp" = (t."base_hp" * c."level") / 50 + c."level" + 20
FROM "ewa_trio_map" t WHERE c."species_id" = t."old";
--> statement-breakpoint
UPDATE "camps" SET "guard" = (SELECT jsonb_agg("ewa_trio_creature"(e) ORDER BY i) FROM jsonb_array_elements("guard") WITH ORDINALITY AS a(e, i))
WHERE EXISTS (SELECT 1 FROM jsonb_array_elements("guard") e JOIN "ewa_trio_map" t ON t."old" = e->>'speciesId');
--> statement-breakpoint
UPDATE "camps" SET "trophies" = (
	SELECT jsonb_agg(CASE WHEN t."new" IS NULL THEN e ELSE e || jsonb_build_object('id', 'legend:' || t."new", 'label', t."new_name" || ' caught') END ORDER BY i)
	FROM jsonb_array_elements("trophies") WITH ORDINALITY AS a(e, i) LEFT JOIN "ewa_trio_map" t ON e->>'id' = 'legend:' || t."old")
WHERE EXISTS (SELECT 1 FROM jsonb_array_elements("trophies") e JOIN "ewa_trio_map" t ON e->>'id' = 'legend:' || t."old");
--> statement-breakpoint
UPDATE "ghosts" SET "party" = (SELECT jsonb_agg("ewa_trio_creature"(e) ORDER BY i) FROM jsonb_array_elements("party") WITH ORDINALITY AS a(e, i))
WHERE EXISTS (SELECT 1 FROM jsonb_array_elements("party") e JOIN "ewa_trio_map" t ON t."old" = e->>'speciesId');
--> statement-breakpoint
UPDATE "listings" l SET "species_id" = t."new" FROM "ewa_trio_map" t WHERE l."species_id" = t."old";
--> statement-breakpoint
UPDATE "bounties" b SET "species_id" = t."new" FROM "ewa_trio_map" t WHERE b."species_id" = t."old";
--> statement-breakpoint
UPDATE "nemeses" n SET "species_id" = t."new", "ability" = t."ability" FROM "ewa_trio_map" t WHERE n."species_id" = t."old";
--> statement-breakpoint
UPDATE "nemeses" n SET "memory" = n."memory" || jsonb_build_object('foeSpecies', t."new") FROM "ewa_trio_map" t WHERE n."memory"->>'foeSpecies' = t."old";
--> statement-breakpoint
DELETE FROM "dex_entries" d USING "ewa_trio_map" t
WHERE d."species_id" = t."old" AND EXISTS (SELECT 1 FROM "dex_entries" x WHERE x."player_id" = d."player_id" AND x."species_id" = t."new");
--> statement-breakpoint
UPDATE "dex_entries" d SET "species_id" = t."new" FROM "ewa_trio_map" t WHERE d."species_id" = t."old";
--> statement-breakpoint
UPDATE "rivals" SET "last_team" = "ewa_trio_ids"("last_team") WHERE "last_team"::text ~ '"(galaxion|voltaura|glacinid)"';
--> statement-breakpoint
UPDATE "journal_entries" SET "facts" = "ewa_trio_ids"("facts") WHERE "facts"::text ~ '"(galaxion|voltaura|glacinid)"';
--> statement-breakpoint
UPDATE "eggs" SET "parents" = "ewa_trio_ids"("parents") WHERE "parents"::text ~ '"(galaxion|voltaura|glacinid)"';
--> statement-breakpoint
UPDATE "trade_history" SET "sent" = "ewa_trio_ids"("sent"), "received" = "ewa_trio_ids"("received")
WHERE "sent"::text ~ '"(galaxion|voltaura|glacinid)"' OR "received"::text ~ '"(galaxion|voltaura|glacinid)"';
--> statement-breakpoint
UPDATE "season_legends" s SET "species" = t."roamer" FROM "ewa_trio_map" t WHERE s."species" = t."old" AND t."roamer" IS NOT NULL;
--> statement-breakpoint
DELETE FROM "story_flags" WHERE "flag" IN ('leg_galaxion', 'leg_voltaura', 'leg_glacinid');
--> statement-breakpoint
DELETE FROM "quest_progress" WHERE "objective_id" IN ('leg_galaxion', 'leg_voltaura', 'leg_glacinid');
--> statement-breakpoint
DROP FUNCTION "ewa_trio_ids"(jsonb);
--> statement-breakpoint
DROP FUNCTION "ewa_trio_creature"(jsonb);
--> statement-breakpoint
DROP FUNCTION "ewa_trio_moves"(text, integer);
--> statement-breakpoint
DROP TABLE "ewa_trio_learn";
--> statement-breakpoint
DROP TABLE "ewa_trio_map";
