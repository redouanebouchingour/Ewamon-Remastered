CREATE TABLE "dreamrift_members" (
	"run_id" uuid NOT NULL,
	"player_id" uuid NOT NULL,
	"name" varchar(40) NOT NULL,
	"seat" smallint NOT NULL,
	"day_key" varchar(10) NOT NULL,
	CONSTRAINT "dreamrift_members_pk" PRIMARY KEY("run_id","player_id")
);
--> statement-breakpoint
CREATE TABLE "dreamrift_rewards" (
	"player_id" uuid NOT NULL,
	"day_key" varchar(10) NOT NULL,
	"depth" smallint NOT NULL,
	"run_id" uuid NOT NULL,
	"granted_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dreamrift_rewards_pk" PRIMARY KEY("player_id","day_key","depth"),
	CONSTRAINT "dreamrift_rewards_depth_ck" CHECK ("dreamrift_rewards"."depth" between 1 and 4)
);
--> statement-breakpoint
CREATE TABLE "dreamrift_runs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"day_key" varchar(10) NOT NULL,
	"leader_id" uuid,
	"crew_size" smallint NOT NULL,
	"depth" smallint NOT NULL,
	"cleared" boolean DEFAULT false NOT NULL,
	"time_ms" integer NOT NULL,
	"reason" varchar(12) NOT NULL,
	"ended_at" timestamp with time zone NOT NULL,
	CONSTRAINT "dreamrift_runs_depth_ck" CHECK ("dreamrift_runs"."depth" between 0 and 4),
	CONSTRAINT "dreamrift_runs_crew_ck" CHECK ("dreamrift_runs"."crew_size" between 1 and 4),
	CONSTRAINT "dreamrift_runs_time_ck" CHECK ("dreamrift_runs"."time_ms" >= 0)
);
--> statement-breakpoint
ALTER TABLE "dreamrift_members" ADD CONSTRAINT "dreamrift_members_run_id_dreamrift_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."dreamrift_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dreamrift_members" ADD CONSTRAINT "dreamrift_members_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dreamrift_rewards" ADD CONSTRAINT "dreamrift_rewards_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dreamrift_runs" ADD CONSTRAINT "dreamrift_runs_leader_id_players_id_fk" FOREIGN KEY ("leader_id") REFERENCES "public"."players"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dreamrift_members_player_idx" ON "dreamrift_members" USING btree ("player_id","day_key");--> statement-breakpoint
CREATE INDEX "dreamrift_runs_day_idx" ON "dreamrift_runs" USING btree ("day_key","depth","time_ms");