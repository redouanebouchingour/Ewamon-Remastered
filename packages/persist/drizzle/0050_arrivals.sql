CREATE TABLE "arrival_totals" (
	"day" date NOT NULL,
	"source" varchar(16) NOT NULL,
	"visits" integer DEFAULT 0 NOT NULL,
	"signups" integer DEFAULT 0 NOT NULL,
	"battled" integer DEFAULT 0 NOT NULL,
	"next_day" integer DEFAULT 0 NOT NULL,
	"week_later" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "arrival_totals_day_source_pk" PRIMARY KEY("day","source")
);
--> statement-breakpoint
CREATE TABLE "player_arrivals" (
	"player_id" uuid PRIMARY KEY NOT NULL,
	"source" varchar(16) NOT NULL,
	"day" date NOT NULL,
	"battled" boolean DEFAULT false NOT NULL,
	"next_day" boolean DEFAULT false NOT NULL,
	"week_later" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "player_arrivals" ADD CONSTRAINT "player_arrivals_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "player_arrivals_day_idx" ON "player_arrivals" USING btree ("day");