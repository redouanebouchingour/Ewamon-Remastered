CREATE TABLE "tower_runs" (
	"player_id" uuid PRIMARY KEY NOT NULL,
	"run_id" uuid NOT NULL,
	"zone_id" varchar(32) NOT NULL,
	"picks" jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tower_runs" ADD CONSTRAINT "tower_runs_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tower_runs_updated_idx" ON "tower_runs" USING btree ("updated_at");