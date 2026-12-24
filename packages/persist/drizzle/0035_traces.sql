CREATE TABLE "fire_guests" (
	"owner_id" uuid NOT NULL,
	"visitor_id" uuid NOT NULL,
	"name" varchar(20) NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fire_guests_owner_id_visitor_id_pk" PRIMARY KEY("owner_id","visitor_id")
);
--> statement-breakpoint
CREATE TABLE "flowers" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"owner_id" uuid NOT NULL,
	"name" varchar(20) NOT NULL,
	"zone_id" varchar(32) NOT NULL,
	"x" real NOT NULL,
	"z" real NOT NULL,
	"species_id" varchar(32) NOT NULL,
	"level" smallint NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ghost_battles" ADD COLUMN "kind" varchar(8) DEFAULT 'fight' NOT NULL;--> statement-breakpoint
ALTER TABLE "ghosts" ADD COLUMN "x" real;--> statement-breakpoint
ALTER TABLE "ghosts" ADD COLUMN "z" real;--> statement-breakpoint
ALTER TABLE "fire_guests" ADD CONSTRAINT "fire_guests_owner_id_players_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fire_guests" ADD CONSTRAINT "fire_guests_visitor_id_players_id_fk" FOREIGN KEY ("visitor_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flowers" ADD CONSTRAINT "flowers_owner_id_players_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "flowers_zone_idx" ON "flowers" USING btree ("zone_id","at");