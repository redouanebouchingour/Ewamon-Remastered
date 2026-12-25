CREATE TABLE "home_walks" (
	"player_id" uuid NOT NULL,
	"day" date NOT NULL,
	"light" varchar(16) NOT NULL,
	"door" varchar(16) NOT NULL,
	"front" boolean DEFAULT false NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "home_walks_player_id_day_pk" PRIMARY KEY("player_id","day")
);
--> statement-breakpoint
ALTER TABLE "home_walks" ADD CONSTRAINT "home_walks_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "home_walks_door_idx" ON "home_walks" USING btree ("door","at");