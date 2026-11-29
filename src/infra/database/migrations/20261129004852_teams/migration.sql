CREATE TABLE "teams" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"class_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "enrollments" ADD COLUMN "team_id" uuid;--> statement-breakpoint
CREATE INDEX "enrollments_team_id_index" ON "enrollments" ("team_id");--> statement-breakpoint
CREATE INDEX "teams_class_id_index" ON "teams" ("class_id");--> statement-breakpoint
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_team_id_teams_id_fkey" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "teams" ADD CONSTRAINT "teams_class_id_classes_id_fkey" FOREIGN KEY ("class_id") REFERENCES "classes"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "ledger_entries" DROP CONSTRAINT "ledger_entries_parent_entry_id_ledger_entries_id_fkey", ADD CONSTRAINT "ledger_entries_parent_entry_id_ledger_entries_id_fkey" FOREIGN KEY ("parent_entry_id") REFERENCES "ledger_entries"("id") ON DELETE SET NULL;