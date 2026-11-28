CREATE TABLE "random_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"class_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"xp" integer NOT NULL,
	"hp" integer NOT NULL,
	"coins" integer NOT NULL,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "random_events_xp_check" CHECK ("xp" >= 0)
);
--> statement-breakpoint
CREATE INDEX "random_events_class_id_index" ON "random_events" ("class_id");--> statement-breakpoint
ALTER TABLE "random_events" ADD CONSTRAINT "random_events_class_id_classes_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE CASCADE;