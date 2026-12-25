CREATE TABLE "night_lines" (
	"player_id" uuid PRIMARY KEY NOT NULL,
	"path" varchar(160) NOT NULL,
	"dm" integer NOT NULL,
	"strung" integer DEFAULT 1 NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "night_lines" ADD CONSTRAINT "night_lines_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "night_lines_board_idx" ON "night_lines" USING btree ("dm","at");