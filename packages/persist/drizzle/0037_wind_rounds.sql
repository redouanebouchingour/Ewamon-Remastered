CREATE TABLE "round_bests" (
	"player_id" uuid NOT NULL,
	"round" varchar(24) NOT NULL,
	"best_ms" integer NOT NULL,
	"flown" integer DEFAULT 1 NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "round_bests_player_id_round_pk" PRIMARY KEY("player_id","round")
);
--> statement-breakpoint
ALTER TABLE "round_bests" ADD CONSTRAINT "round_bests_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "round_bests_board_idx" ON "round_bests" USING btree ("round","best_ms","at");