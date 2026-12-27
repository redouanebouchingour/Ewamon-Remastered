CREATE TABLE "client_errors" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"fingerprint" varchar(64) NOT NULL,
	"kind" varchar(16) NOT NULL,
	"message" varchar(300) NOT NULL,
	"stack" text NOT NULL,
	"build" varchar(64) NOT NULL,
	"page" varchar(64) NOT NULL,
	"browser" varchar(40) NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	"first_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feedback" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"player_id" uuid NOT NULL,
	"kind" varchar(16) NOT NULL,
	"text" varchar(1000) NOT NULL,
	"context" jsonb NOT NULL,
	"status" varchar(8) DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trade_history" DROP CONSTRAINT "trade_history_partner_id_players_id_fk";
--> statement-breakpoint
ALTER TABLE "trade_history" ALTER COLUMN "partner_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "client_errors_fingerprint_uq" ON "client_errors" USING btree ("fingerprint");--> statement-breakpoint
CREATE INDEX "client_errors_last_idx" ON "client_errors" USING btree ("last_at");--> statement-breakpoint
CREATE INDEX "feedback_status_idx" ON "feedback" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "feedback_player_idx" ON "feedback" USING btree ("player_id");--> statement-breakpoint
ALTER TABLE "trade_history" ADD CONSTRAINT "trade_history_partner_id_players_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."players"("id") ON DELETE set null ON UPDATE no action;