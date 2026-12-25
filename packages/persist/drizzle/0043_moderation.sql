CREATE TABLE "player_mutes" (
	"player_id" uuid PRIMARY KEY NOT NULL,
	"until" timestamp with time zone NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"by_id" uuid,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "player_reports" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"reporter_id" uuid NOT NULL,
	"target_id" uuid NOT NULL,
	"kind" varchar(16) NOT NULL,
	"note" varchar(200) DEFAULT '' NOT NULL,
	"context" jsonb NOT NULL,
	"status" varchar(8) DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"handled_by" uuid,
	"handled_at" timestamp with time zone,
	CONSTRAINT "player_reports_not_self_ck" CHECK ("player_reports"."reporter_id" <> "player_reports"."target_id")
);
--> statement-breakpoint
ALTER TABLE "player_mutes" ADD CONSTRAINT "player_mutes_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_mutes" ADD CONSTRAINT "player_mutes_by_id_players_id_fk" FOREIGN KEY ("by_id") REFERENCES "public"."players"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_reports" ADD CONSTRAINT "player_reports_reporter_id_players_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_reports" ADD CONSTRAINT "player_reports_target_id_players_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_reports" ADD CONSTRAINT "player_reports_handled_by_players_id_fk" FOREIGN KEY ("handled_by") REFERENCES "public"."players"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "player_reports_status_idx" ON "player_reports" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "player_reports_target_idx" ON "player_reports" USING btree ("target_id");--> statement-breakpoint
CREATE UNIQUE INDEX "player_reports_open_uq" ON "player_reports" USING btree ("reporter_id","target_id") WHERE "player_reports"."status" = 'open';--> statement-breakpoint
CREATE INDEX "fire_guests_visitor_idx" ON "fire_guests" USING btree ("visitor_id");