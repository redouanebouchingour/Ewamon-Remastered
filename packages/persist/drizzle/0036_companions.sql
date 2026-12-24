CREATE TABLE "companion_memories" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"creature_id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"kind" varchar(16) NOT NULL,
	"ref" varchar(64) DEFAULT '' NOT NULL,
	"detail" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "companions" (
	"creature_id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"walked_m" integer DEFAULT 0 NOT NULL,
	"wins" integer DEFAULT 0 NOT NULL,
	"camps" integer DEFAULT 0 NOT NULL,
	"mends" integer DEFAULT 0 NOT NULL,
	"camped_at" timestamp with time zone,
	"whole" boolean DEFAULT false NOT NULL,
	"since" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "companions_pk" PRIMARY KEY("creature_id","owner_id"),
	CONSTRAINT "companions_counts_ck" CHECK ("companions"."walked_m" >= 0 and "companions"."wins" >= 0 and "companions"."camps" >= 0 and "companions"."mends" >= 0)
);
--> statement-breakpoint
ALTER TABLE "companion_memories" ADD CONSTRAINT "companion_memories_creature_id_creature_instances_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creature_instances"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "companion_memories" ADD CONSTRAINT "companion_memories_owner_id_players_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "companions" ADD CONSTRAINT "companions_creature_id_creature_instances_id_fk" FOREIGN KEY ("creature_id") REFERENCES "public"."creature_instances"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "companions" ADD CONSTRAINT "companions_owner_id_players_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "companion_memories_uq" ON "companion_memories" USING btree ("creature_id","owner_id","kind","ref");--> statement-breakpoint
CREATE INDEX "companions_owner_idx" ON "companions" USING btree ("owner_id");