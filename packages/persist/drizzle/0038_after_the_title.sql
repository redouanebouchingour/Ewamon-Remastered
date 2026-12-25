CREATE TABLE "daycare_stays" (
	"creature_id" uuid PRIMARY KEY NOT NULL,
	"left_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roamer_trails" (
	"player_id" uuid NOT NULL,
	"season" integer NOT NULL,
	"leg" integer DEFAULT 0 NOT NULL,
	"found" smallint DEFAULT 0 NOT NULL,
	"hp_pct" smallint DEFAULT 100 NOT NULL,
	"caught_at" timestamp with time zone,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "roamer_trails_player_id_season_pk" PRIMARY KEY("player_id","season")
);
--> statement-breakpoint
CREATE TABLE "tower_weeks" (
	"player_id" uuid NOT NULL,
	"week" integer NOT NULL,
	"best" integer DEFAULT 0 NOT NULL,
	"floors" smallint DEFAULT 0 NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tower_weeks_player_id_week_pk" PRIMARY KEY("player_id","week")
);
--> statement-breakpoint
ALTER TABLE "daycare_stays" ADD CONSTRAINT "daycare_stays_creature_id_creature_instances_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creature_instances"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roamer_trails" ADD CONSTRAINT "roamer_trails_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tower_weeks" ADD CONSTRAINT "tower_weeks_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tower_weeks_board_idx" ON "tower_weeks" USING btree ("week","best","at");