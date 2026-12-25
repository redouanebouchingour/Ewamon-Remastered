CREATE TABLE "greetings" (
	"player_id" uuid NOT NULL,
	"other_id" uuid NOT NULL,
	"zone_id" varchar(32) NOT NULL,
	"times" integer DEFAULT 1 NOT NULL,
	"met_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "greetings_player_id_other_id_pk" PRIMARY KEY("player_id","other_id")
);
--> statement-breakpoint
CREATE TABLE "guild_paid" (
	"player_id" uuid NOT NULL,
	"week" integer NOT NULL,
	"stage" smallint NOT NULL,
	CONSTRAINT "guild_paid_player_id_week_stage_pk" PRIMARY KEY("player_id","week","stage")
);
--> statement-breakpoint
CREATE TABLE "guild_work" (
	"guild_id" uuid NOT NULL,
	"week" integer NOT NULL,
	"player_id" uuid NOT NULL,
	"points" integer DEFAULT 0 NOT NULL,
	"day" integer NOT NULL,
	"day_points" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "guild_work_guild_id_week_player_id_pk" PRIMARY KEY("guild_id","week","player_id")
);
--> statement-breakpoint
ALTER TABLE "greetings" ADD CONSTRAINT "greetings_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "greetings" ADD CONSTRAINT "greetings_other_id_players_id_fk" FOREIGN KEY ("other_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guild_paid" ADD CONSTRAINT "guild_paid_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guild_work" ADD CONSTRAINT "guild_work_guild_id_guilds_id_fk" FOREIGN KEY ("guild_id") REFERENCES "public"."guilds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guild_work" ADD CONSTRAINT "guild_work_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "greetings_recent_idx" ON "greetings" USING btree ("player_id","last_at");