-- 2026-12-11: the coat variants (dawn, dusk, verdant, ember) left the game; shiny is the one rare look. Every creature
-- reads as 'normal' (persist creatureMap), so the columns go, and the Dex research counter of the retired task with them.
UPDATE "dex_entries" SET "counters" = "counters" - 'variant';--> statement-breakpoint
ALTER TABLE "eggs" DROP COLUMN "variant_key";--> statement-breakpoint
ALTER TABLE "creature_instances" DROP COLUMN "variant_key";--> statement-breakpoint
ALTER TABLE "dex_entries" DROP COLUMN "variants";--> statement-breakpoint
ALTER TABLE "listings" DROP COLUMN "variant_key";--> statement-breakpoint
ALTER TABLE "nemeses" DROP COLUMN "variant_key";
