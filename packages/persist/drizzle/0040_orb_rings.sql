CREATE TABLE "orb_rings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"code" varchar(8) NOT NULL,
	"species_id" varchar(40) NOT NULL,
	"worn" boolean DEFAULT false NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "orb_rings" ADD CONSTRAINT "orb_rings_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "orb_rings_player_idx" ON "orb_rings" USING btree ("player_id","at");--> statement-breakpoint
CREATE INDEX "orb_rings_at_idx" ON "orb_rings" USING btree ("at");--> statement-breakpoint
CREATE UNIQUE INDEX "orb_rings_worn_idx" ON "orb_rings" USING btree ("player_id") WHERE worn;