CREATE TABLE "den_legend_catches" (
	"player_id" uuid NOT NULL,
	"week" integer NOT NULL,
	"species" varchar(32) NOT NULL,
	"run_id" uuid NOT NULL,
	"caught_at" timestamp with time zone NOT NULL,
	CONSTRAINT "den_legend_catches_pk" PRIMARY KEY("player_id","week")
);
--> statement-breakpoint
CREATE TABLE "den_members" (
	"run_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"name" varchar(40) NOT NULL,
	"seat" smallint NOT NULL,
	"left" boolean DEFAULT false NOT NULL,
	CONSTRAINT "den_members_pk" PRIMARY KEY("run_id","player_id")
);
--> statement-breakpoint
CREATE TABLE "den_rewards" (
	"player_id" uuid NOT NULL,
	"day_key" varchar(10) NOT NULL,
	"depth" smallint NOT NULL,
	"run_id" uuid NOT NULL,
	"granted_at" timestamp with time zone NOT NULL,
	CONSTRAINT "den_rewards_pk" PRIMARY KEY("player_id","day_key","depth"),
	CONSTRAINT "den_rewards_depth_ck" CHECK ("den_rewards"."depth" between 1 and 4)
);
--> statement-breakpoint
CREATE TABLE "den_runs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"week" integer NOT NULL,
	"leader_id" uuid,
	"crew_size" smallint NOT NULL,
	"depth" smallint NOT NULL,
	"cleared" boolean DEFAULT false NOT NULL,
	"time_ms" integer NOT NULL,
	"reason" varchar(12) NOT NULL,
	"ended_at" timestamp with time zone NOT NULL,
	CONSTRAINT "den_runs_depth_ck" CHECK ("den_runs"."depth" between 0 and 4),
	CONSTRAINT "den_runs_crew_ck" CHECK ("den_runs"."crew_size" between 1 and 4),
	CONSTRAINT "den_runs_time_ck" CHECK ("den_runs"."time_ms" >= 0)
);
--> statement-breakpoint
ALTER TABLE "den_legend_catches" ADD CONSTRAINT "den_legend_catches_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "den_members" ADD CONSTRAINT "den_members_run_id_den_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."den_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "den_members" ADD CONSTRAINT "den_members_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "den_rewards" ADD CONSTRAINT "den_rewards_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "den_runs" ADD CONSTRAINT "den_runs_leader_id_players_id_fk" FOREIGN KEY ("leader_id") REFERENCES "public"."players"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "den_members_player_idx" ON "den_members" USING btree ("player_id");--> statement-breakpoint
CREATE INDEX "den_runs_week_idx" ON "den_runs" USING btree ("week","depth","time_ms");